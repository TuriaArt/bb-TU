import { join } from "node:path";
import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  buildNoProxyValue,
  parseBypassDomains,
  ServerProxyController,
} from "./src/server-proxy.js";
import {
  fetchSubscription,
  type ParsedProxyNode,
  type SubscriptionUserInfo,
} from "./src/subscription.js";
import { XrayManager } from "./src/xray-manager.js";

const STORAGE_KEY = "vpn_proxy_state";
const DEFAULT_HTTP_PORT = 10819;
const DEFAULT_SOCKS_PORT = 10818;

const userInfoSchema = z
  .object({
    upload: z.number(),
    download: z.number(),
    total: z.number(),
    expire: z.number().nullable(),
  })
  .strict();

const publicNodeSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    protocol: z.enum(["vless", "trojan", "vmess", "shadowsocks"]),
    host: z.string(),
    port: z.number(),
    security: z.string(),
    network: z.string(),
  })
  .strict();

const vpnStateOutputSchema = z
  .object({
    enabled: z.boolean(),
    running: z.boolean(),
    installing: z.boolean(),
    xrayInstalled: z.boolean(),
    subscriptionInput: z.string(),
    profileTitle: z.string().nullable(),
    userinfo: userInfoSchema.nullable(),
    nodes: z.array(publicNodeSchema),
    selectedNodeId: z.string().nullable(),
    httpPort: z.number(),
    socksPort: z.number(),
    routeServerTraffic: z.boolean(),
    bypassDomains: z.string(),
    serverProxyActive: z.boolean(),
    lastError: z.string().nullable(),
  })
  .strict();

const testOutputSchema = z
  .object({
    ok: z.boolean(),
    ip: z.string().nullable(),
    location: z.string().nullable(),
    latencyMs: z.number(),
    error: z.string().nullable(),
  })
  .strict();

export const vpnProxyRpcContract = defineRpcContract({
  getState: {
    input: z.null(),
    output: vpnStateOutputSchema,
  },
  importSubscription: {
    input: z.object({ input: z.string().min(1) }).strict(),
    output: vpnStateOutputSchema,
  },
  refreshSubscription: {
    input: z.null(),
    output: vpnStateOutputSchema,
  },
  selectNode: {
    input: z.object({ nodeId: z.string().min(1) }).strict(),
    output: vpnStateOutputSchema,
  },
  connect: {
    input: z.null(),
    output: vpnStateOutputSchema,
  },
  disconnect: {
    input: z.null(),
    output: vpnStateOutputSchema,
  },
  testConnection: {
    input: z.null(),
    output: testOutputSchema,
  },
  clearSubscription: {
    input: z.null(),
    output: vpnStateOutputSchema,
  },
  updateRouting: {
    input: z
      .object({
        routeServerTraffic: z.boolean().optional(),
        bypassDomains: z.string().max(2000).optional(),
      })
      .strict(),
    output: vpnStateOutputSchema,
  },
});

interface PersistedVpnState {
  enabled: boolean;
  subscriptionInput: string;
  profileTitle: string | null;
  userinfo: SubscriptionUserInfo | null;
  nodes: ParsedProxyNode[];
  selectedNodeId: string | null;
  httpPort: number;
  socksPort: number;
  routeServerTraffic: boolean;
  bypassDomains: string;
}

const DEFAULT_PERSISTED_STATE: PersistedVpnState = {
  enabled: false,
  subscriptionInput: "",
  profileTitle: null,
  userinfo: null,
  nodes: [],
  selectedNodeId: null,
  httpPort: DEFAULT_HTTP_PORT,
  socksPort: DEFAULT_SOCKS_PORT,
  routeServerTraffic: true,
  bypassDomains: "",
};

function sanitizeNodeForUi(node: ParsedProxyNode) {
  return {
    id: node.id,
    name: node.name,
    protocol: node.protocol,
    host: node.host,
    port: node.port,
    security: node.security,
    network: node.network,
  };
}

export default async function vpnProxyPlugin(bb: BbPluginApi): Promise<void> {
  const baseDir = join(bb.server.experimental_dataDir, "plugins", "vpn-proxy");
  const xray = new XrayManager(baseDir);
  const serverProxy = new ServerProxyController();

  const stored = await bb.storage.kv.get<Partial<PersistedVpnState>>(
    STORAGE_KEY,
  );
  let state: PersistedVpnState = {
    ...DEFAULT_PERSISTED_STATE,
    ...(stored ?? {}),
    nodes: Array.isArray(stored?.nodes) ? stored.nodes : [],
    httpPort:
      typeof stored?.httpPort === "number" && stored.httpPort > 0
        ? stored.httpPort
        : DEFAULT_HTTP_PORT,
    socksPort:
      typeof stored?.socksPort === "number" && stored.socksPort > 0
        ? stored.socksPort
        : DEFAULT_SOCKS_PORT,
    routeServerTraffic:
      typeof stored?.routeServerTraffic === "boolean"
        ? stored.routeServerTraffic
        : true,
    bypassDomains:
      typeof stored?.bypassDomains === "string" ? stored.bypassDomains : "",
  };

  async function saveState(): Promise<void> {
    await bb.storage.kv.set(STORAGE_KEY, state);
  }

  function getSelectedNode(): ParsedProxyNode | null {
    if (state.nodes.length === 0) return null;
    if (state.selectedNodeId) {
      const found = state.nodes.find((n) => n.id === state.selectedNodeId);
      if (found) return found;
    }
    return state.nodes[0] ?? null;
  }

  async function buildStateView() {
    const status = await xray.getStatus();
    return {
      enabled: state.enabled,
      running: status.running,
      installing: status.installing,
      xrayInstalled: status.xrayInstalled,
      subscriptionInput: state.subscriptionInput,
      profileTitle: state.profileTitle,
      userinfo: state.userinfo,
      nodes: state.nodes.map(sanitizeNodeForUi),
      selectedNodeId: state.selectedNodeId,
      httpPort: state.httpPort,
      socksPort: state.socksPort,
      routeServerTraffic: state.routeServerTraffic,
      bypassDomains: state.bypassDomains,
      serverProxyActive: serverProxy.getStatus().active,
      lastError: status.lastError,
    };
  }

  let startingPromise: Promise<void> | null = null;
  let runGeneration = 0;

  async function syncServerProxy(xrayRunning: boolean): Promise<void> {
    if (xrayRunning && state.routeServerTraffic) {
      await serverProxy.enable({
        proxyUrl: `http://127.0.0.1:${state.httpPort}`,
        noProxyEntries: parseBypassDomains(state.bypassDomains),
      });
    } else {
      await serverProxy.disable();
    }
  }

  async function startSelectedNode(): Promise<void> {
    const node = getSelectedNode();
    if (!node) {
      throw new Error("No server selected. Import a subscription or key first.");
    }
    const gen = ++runGeneration;
    state.selectedNodeId = node.id;
    const run = xray.start(node, {
      httpPort: state.httpPort,
      socksPort: state.socksPort,
    });
    startingPromise = run;
    try {
      await run;
      if (gen !== runGeneration) {
        await xray.stop();
        await serverProxy.disable();
        return;
      }
      await syncServerProxy(true);
    } catch (error: unknown) {
      await serverProxy.disable();
      throw error;
    } finally {
      if (startingPromise === run) {
        startingPromise = null;
      }
    }
  }

  async function ensureRunningIfEnabled(): Promise<boolean> {
    if (!state.enabled || getSelectedNode() === null) return false;
    if (startingPromise !== null) {
      try {
        await startingPromise;
      } catch {
        return false;
      }
    }
    const status = await xray.getStatus();
    if (status.running) return true;
    try {
      await startSelectedNode();
      return (await xray.getStatus()).running;
    } catch (error: unknown) {
      bb.log.warn(
        `Failed to auto-start VPN Proxy: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  // Contribute local proxy env to all AI providers while enabled (auto-starting Xray if needed)
  bb.providers.experimental_contributeEnv("*", async () => {
    const ready = await ensureRunningIfEnabled();
    if (!ready) return [];
    const proxyUrl = `http://127.0.0.1:${state.httpPort}`;
    const reason = "Routed via built-in VPN Proxy plugin";
    return [
      { name: "HTTP_PROXY", value: proxyUrl, reason },
      { name: "HTTPS_PROXY", value: proxyUrl, reason },
      { name: "ALL_PROXY", value: proxyUrl, reason },
      { name: "NO_PROXY", value: buildNoProxyValue(state.bypassDomains), reason },
    ];
  });

  bb.rpc.register(vpnProxyRpcContract, {
    async getState() {
      return buildStateView();
    },

    async importSubscription({ input }) {
      const trimmed = input.trim();
      const parsed = await fetchSubscription(trimmed);
      state.subscriptionInput = trimmed;
      state.profileTitle = parsed.profileTitle;
      state.userinfo = parsed.userinfo;
      state.nodes = parsed.nodes;
      const stillExists =
        state.selectedNodeId !== null &&
        parsed.nodes.some((node) => node.id === state.selectedNodeId);
      if (!stillExists) {
        state.selectedNodeId = parsed.nodes[0]?.id ?? null;
      }
      await saveState();

      if (state.enabled && state.selectedNodeId) {
        await startSelectedNode();
      }
      return buildStateView();
    },

    async refreshSubscription() {
      if (!state.subscriptionInput) {
        throw new Error("No subscription URL saved to refresh.");
      }
      const parsed = await fetchSubscription(state.subscriptionInput);
      state.profileTitle = parsed.profileTitle;
      state.userinfo = parsed.userinfo;
      state.nodes = parsed.nodes;
      const stillExists =
        state.selectedNodeId !== null &&
        parsed.nodes.some((node) => node.id === state.selectedNodeId);
      if (!stillExists) {
        state.selectedNodeId = parsed.nodes[0]?.id ?? null;
      }
      await saveState();

      if (state.enabled && state.selectedNodeId) {
        await startSelectedNode();
      }
      return buildStateView();
    },

    async selectNode({ nodeId }) {
      const target = state.nodes.find((node) => node.id === nodeId);
      if (!target) {
        throw new Error("Selected server was not found in the subscription.");
      }
      state.selectedNodeId = target.id;
      await saveState();

      if (state.enabled) {
        await startSelectedNode();
      }
      return buildStateView();
    },

    async connect() {
      await startSelectedNode();
      state.enabled = true;
      await saveState();
      return buildStateView();
    },

    async disconnect() {
      runGeneration += 1;
      state.enabled = false;
      await serverProxy.disable();
      await xray.stop();
      await saveState();
      return buildStateView();
    },

    async testConnection() {
      const status = await xray.getStatus();
      if (!status.running) {
        return {
          ok: false,
          ip: null,
          location: null,
          latencyMs: 0,
          error: "VPN Proxy is not connected.",
        };
      }
      return xray.testProxy(state.httpPort);
    },

    async clearSubscription() {
      runGeneration += 1;
      state.enabled = false;
      await serverProxy.disable();
      await xray.stop();
      state = {
        ...DEFAULT_PERSISTED_STATE,
        httpPort: state.httpPort,
        socksPort: state.socksPort,
      };
      await saveState();
      return buildStateView();
    },

    async updateRouting({ routeServerTraffic, bypassDomains }) {
      if (typeof routeServerTraffic === "boolean") {
        state.routeServerTraffic = routeServerTraffic;
      }
      if (typeof bypassDomains === "string") {
        state.bypassDomains = parseBypassDomains(bypassDomains).join(", ");
      }
      await saveState();

      const status = await xray.getStatus();
      await syncServerProxy(status.running);
      return buildStateView();
    },
  });

  // Restore previous connection on startup if enabled
  if (state.enabled && getSelectedNode() !== null) {
    void startSelectedNode().catch((error: unknown) => {
      bb.log.warn(
        `Failed to auto-start VPN Proxy on plugin load: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  }

  bb.onDispose(async () => {
    await serverProxy.dispose();
    await xray.stop();
  });
}
