import {
  Agent,
  Dispatcher,
  ProxyAgent,
  setGlobalDispatcher,
} from "undici";

export const GLOBAL_DISPATCHER_SYMBOL = Symbol.for(
  "undici.globalDispatcher.1",
);

export const DEFAULT_NO_PROXY_ENTRIES = [
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
  "0.0.0.0",
  "*.localhost",
  "*.local",
  "*.internal",
  "*.ts.net",
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "169.254.0.0/16",
  "100.64.0.0/10",
] as const;

const PROXY_ENV_KEYS = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "ALL_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "all_proxy",
  "no_proxy",
] as const;

type ProxyEnvKey = (typeof PROXY_ENV_KEYS)[number];

/**
 * Splits a comma- or whitespace-separated NO_PROXY / bypassDomains string
 * into normalized, deduplicated entries without newlines or empty items.
 */
export function parseBypassDomains(raw: string | undefined | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\s,]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/**
 * Builds a deduplicated NO_PROXY string from defaults and optional extra entries.
 */
export function buildNoProxyValue(
  extraNoProxy?: readonly string[] | string,
): string {
  const extra =
    typeof extraNoProxy === "string"
      ? parseBypassDomains(extraNoProxy)
      : (extraNoProxy ?? []).flatMap((entry) => parseBypassDomains(entry));
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const entry of [...DEFAULT_NO_PROXY_ENTRIES, ...extra]) {
    const key = entry.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }
  return merged.join(",");
}

function parseIpv4Octets(host: string): [number, number, number, number] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) return null;
    octets.push(num);
  }
  return [octets[0]!, octets[1]!, octets[2]!, octets[3]!];
}

function isPrivateOrLocalIpv4(host: string): boolean {
  const octets = parseIpv4Octets(host);
  if (!octets) return false;
  const [a, b] = octets;

  // 0.0.0.0/8 ("this" network, includes 0.0.0.0)
  if (a === 0) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 10.0.0.0/8 (RFC1918)
  if (a === 10) return true;
  // 172.16.0.0/12 (RFC1918)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 (RFC1918)
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 (link-local)
  if (a === 169 && b === 254) return true;
  // 100.64.0.0/10 (CGNAT / Tailscale)
  if (a === 100 && b >= 64 && b <= 127) return true;

  return false;
}

function parseIpv6Groups(rawHost: string): number[] | null {
  let host = rawHost.toLowerCase();
  const zoneIdx = host.indexOf("%");
  if (zoneIdx !== -1) {
    host = host.slice(0, zoneIdx);
  }
  if (!host.includes(":")) return null;

  const doubleColonParts = host.split("::");
  if (doubleColonParts.length > 2) return null;

  const parseSegmentList = (segment: string): number[] | null => {
    if (!segment) return [];
    const tokens = segment.split(":");
    const groups: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (token.includes(".")) {
        // Embedded IPv4 only valid at the very end
        if (i !== tokens.length - 1) return null;
        const ipv4 = parseIpv4Octets(token);
        if (!ipv4) return null;
        groups.push(((ipv4[0] << 8) | ipv4[1]) & 0xffff);
        groups.push(((ipv4[2] << 8) | ipv4[3]) & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        groups.push(Number.parseInt(token, 16));
      }
    }
    return groups;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegmentList(doubleColonParts[0]!);
    return groups && groups.length === 8 ? groups : null;
  }

  const head = parseSegmentList(doubleColonParts[0]!);
  const tail = parseSegmentList(doubleColonParts[1]!);
  if (!head || !tail) return null;
  const missing = 8 - (head.length + tail.length);
  if (missing < 1) return null;

  return [...head, ...Array<number>(missing).fill(0), ...tail];
}

function isPrivateOrLocalIpv6(host: string): boolean {
  const groups = parseIpv6Groups(host);
  if (!groups) return false;

  const allZeroPrefix =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0;

  // :: (unspecified) or ::1 (loopback)
  if (
    allZeroPrefix &&
    groups[5] === 0 &&
    groups[6] === 0 &&
    (groups[7] === 0 || groups[7] === 1)
  ) {
    return true;
  }

  // IPv4-mapped IPv6 ::ffff:0:0/96
  if (allZeroPrefix && groups[5] === 0xffff) {
    const a = (groups[6]! >> 8) & 0xff;
    const b = groups[6]! & 0xff;
    const c = (groups[7]! >> 8) & 0xff;
    const d = groups[7]! & 0xff;
    return isPrivateOrLocalIpv4(`${a}.${b}.${c}.${d}`);
  }

  // fc00::/7 (Unique Local Addresses: fc00..fdff)
  if ((groups[0]! & 0xfe00) === 0xfc00) {
    return true;
  }

  // fe80::/10 (Link-local: fe80..febf)
  if ((groups[0]! & 0xffc0) === 0xfe80) {
    return true;
  }

  return false;
}

interface ParsedOrigin {
  hostname: string;
  port: string;
}

function extractHostAndPort(originOrUrl: string | URL): ParsedOrigin | null {
  let url: URL;
  if (originOrUrl instanceof URL) {
    url = originOrUrl;
  } else {
    let trimmed = originOrUrl.trim();
    if (!trimmed) return null;
    // Strip IPv6 zone ID (e.g. fe80::1%en0 or [fe80::1%en0]:8080) before URL parsing
    trimmed = trimmed.replace(/%[a-zA-Z0-9._-]+(?=$|\]|\/)/, "");
    try {
      if (/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(trimmed)) {
        url = new URL(trimmed);
      } else if (
        trimmed.includes(":") &&
        !trimmed.startsWith("[") &&
        trimmed.indexOf(":") !== trimmed.lastIndexOf(":")
      ) {
        // Bare IPv6 address without brackets (e.g. "::1", "fe80::1")
        url = new URL(`http://[${trimmed}]`);
      } else {
        url = new URL(`http://${trimmed}`);
      }
    } catch {
      return null;
    }
  }

  let hostname = url.hostname.toLowerCase();
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    hostname = hostname.slice(1, -1);
  }
  if (hostname.endsWith(".")) {
    hostname = hostname.slice(0, -1);
  }
  if (!hostname) return null;

  let port = url.port;
  if (!port) {
    if (url.protocol === "https:" || url.protocol === "wss:") {
      port = "443";
    } else if (url.protocol === "http:" || url.protocol === "ws:") {
      port = "80";
    }
  }

  return { hostname, port };
}

function matchNoProxyRule(
  target: ParsedOrigin,
  rawRule: string,
): boolean {
  const rule = rawRule.trim().toLowerCase();
  if (!rule) return false;
  if (rule === "*") return true;

  let ruleHost = rule;
  let rulePort = "";

  if (ruleHost.startsWith("[")) {
    const closeBracket = ruleHost.indexOf("]");
    if (closeBracket !== -1) {
      const maybePort = ruleHost.slice(closeBracket + 1);
      ruleHost = ruleHost.slice(1, closeBracket);
      if (maybePort.startsWith(":")) {
        rulePort = maybePort.slice(1);
      }
    }
  } else {
    const firstColon = ruleHost.indexOf(":");
    const lastColon = ruleHost.lastIndexOf(":");
    if (firstColon !== -1 && firstColon === lastColon) {
      rulePort = ruleHost.slice(lastColon + 1);
      ruleHost = ruleHost.slice(0, lastColon);
    }
  }

  if (ruleHost.endsWith(".")) {
    ruleHost = ruleHost.slice(0, -1);
  }
  if (!ruleHost) return false;

  if (rulePort && rulePort !== target.port) {
    return false;
  }

  if (ruleHost.startsWith("*.")) {
    const suffix = ruleHost.slice(2);
    if (!suffix) return false;
    return (
      target.hostname === suffix || target.hostname.endsWith(`.${suffix}`)
    );
  }

  if (ruleHost.startsWith(".")) {
    const suffix = ruleHost.slice(1);
    if (!suffix) return false;
    return (
      target.hostname === suffix || target.hostname.endsWith(`.${suffix}`)
    );
  }

  return target.hostname === ruleHost;
}

/**
 * Returns true if requests to the given origin or URL should bypass the proxy
 * (strict split-tunneling for loopback, local/mDNS domains, RFC1918, link-local,
 * Tailscale/CGNAT, private/link-local IPv6, and user-configured NO_PROXY rules).
 */
export function shouldBypassProxy(
  originOrUrl: string | URL,
  extraNoProxy?: readonly string[],
): boolean {
  const parsed = extractHostAndPort(originOrUrl);
  if (!parsed) return false;

  const { hostname } = parsed;

  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return true;
  }
  if (
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".ts.net")
  ) {
    return true;
  }

  if (isPrivateOrLocalIpv4(hostname)) {
    return true;
  }
  if (isPrivateOrLocalIpv6(hostname)) {
    return true;
  }

  if (extraNoProxy && extraNoProxy.length > 0) {
    for (const rawEntry of extraNoProxy) {
      for (const rule of parseBypassDomains(rawEntry)) {
        if (matchNoProxyRule(parsed, rule)) {
          return true;
        }
      }
    }
  }

  return false;
}

export class SplitTunnelingDispatcher extends Dispatcher {
  constructor(
    private readonly directDispatcher: Dispatcher,
    private readonly proxyDispatcher: Dispatcher,
    private readonly noProxyEntries: readonly string[],
  ) {
    super();
  }

  override dispatch(
    options: Dispatcher.DispatchOptions,
    handler: Dispatcher.DispatchHandler,
  ): boolean {
    if (
      options.origin !== undefined &&
      shouldBypassProxy(options.origin, this.noProxyEntries)
    ) {
      return this.directDispatcher.dispatch(options, handler);
    }
    return this.proxyDispatcher.dispatch(options, handler);
  }

  override close(): Promise<void>;
  override close(callback: () => void): void;
  override close(callback?: () => void): Promise<void> | void {
    if (callback) {
      this.proxyDispatcher.close(callback);
      return;
    }
    return this.proxyDispatcher.close();
  }

  override destroy(): Promise<void>;
  override destroy(err: Error | null): Promise<void>;
  override destroy(callback: () => void): void;
  override destroy(err: Error | null, callback: () => void): void;
  override destroy(
    errOrCallback?: Error | null | (() => void),
    callback?: () => void,
  ): Promise<void> | void {
    if (typeof errOrCallback === "function") {
      this.proxyDispatcher.destroy(errOrCallback);
      return;
    }
    if (callback) {
      this.proxyDispatcher.destroy(errOrCallback ?? null, callback);
      return;
    }
    return this.proxyDispatcher.destroy(errOrCallback ?? null);
  }
}

export interface ServerProxyEnableOptions {
  proxyUrl: string;
  noProxyEntries?: readonly string[];
}

export interface ServerProxyStatus {
  active: boolean;
  proxyUrl: string | null;
  noProxy: string;
}

export interface ServerProxyControllerDeps {
  env?: NodeJS.ProcessEnv;
  globalObject?: Record<symbol, unknown>;
  createDirectDispatcher?: () => Dispatcher;
  createProxyDispatcher?: (proxyUrl: string) => Dispatcher;
  setUndiciGlobalDispatcher?: (dispatcher: Dispatcher) => void;
}

export class ServerProxyController {
  private readonly env: NodeJS.ProcessEnv;
  private readonly globalObject: Record<symbol, unknown>;
  private readonly createDirectDispatcher: () => Dispatcher;
  private readonly createProxyDispatcher: (proxyUrl: string) => Dispatcher;
  private readonly setUndiciGlobalDispatcher: (dispatcher: Dispatcher) => void;

  private active = false;
  private currentProxyUrl: string | null = null;
  private currentNoProxyEntries: string[] = [];
  private currentProxyDispatcher: Dispatcher | null = null;
  private ownedDirectDispatcher: Dispatcher | null = null;

  private hasSnapshot = false;
  private originalSymbolDispatcher: Dispatcher | undefined;
  private originalEnv = new Map<ProxyEnvKey, string | undefined>();

  constructor(deps: ServerProxyControllerDeps = {}) {
    this.env = deps.env ?? process.env;
    this.globalObject =
      deps.globalObject ?? (globalThis as unknown as Record<symbol, unknown>);
    this.createDirectDispatcher =
      deps.createDirectDispatcher ?? (() => new Agent());
    this.createProxyDispatcher =
      deps.createProxyDispatcher ??
      ((proxyUrl) => new ProxyAgent({ uri: proxyUrl }));
    this.setUndiciGlobalDispatcher =
      deps.setUndiciGlobalDispatcher ?? setGlobalDispatcher;
  }

  private captureSnapshot(): void {
    if (this.hasSnapshot) return;
    this.originalSymbolDispatcher = this.globalObject[
      GLOBAL_DISPATCHER_SYMBOL
    ] as Dispatcher | undefined;
    this.originalEnv.clear();
    for (const key of PROXY_ENV_KEYS) {
      this.originalEnv.set(key, this.env[key]);
    }
    this.hasSnapshot = true;
  }

  private async closeDispatcherSafely(dispatcher: Dispatcher | null): Promise<void> {
    if (!dispatcher) return;
    try {
      await dispatcher.close();
    } catch {
      try {
        await dispatcher.destroy();
      } catch {
        // Best-effort cleanup
      }
    }
  }

  async enable(options: ServerProxyEnableOptions): Promise<void> {
    this.captureSnapshot();

    const previousProxyDispatcher = this.currentProxyDispatcher;
    let directDispatcher = this.originalSymbolDispatcher;
    if (!directDispatcher) {
      if (!this.ownedDirectDispatcher) {
        this.ownedDirectDispatcher = this.createDirectDispatcher();
      }
      directDispatcher = this.ownedDirectDispatcher;
    }

    const noProxyEntries = (options.noProxyEntries ?? []).flatMap((entry) =>
      parseBypassDomains(entry),
    );
    const nextProxyDispatcher = this.createProxyDispatcher(options.proxyUrl);
    const splitDispatcher = new SplitTunnelingDispatcher(
      directDispatcher,
      nextProxyDispatcher,
      noProxyEntries,
    );

    this.globalObject[GLOBAL_DISPATCHER_SYMBOL] = splitDispatcher;
    this.setUndiciGlobalDispatcher(splitDispatcher);

    const effectiveNoProxy = buildNoProxyValue(noProxyEntries);
    this.env.HTTP_PROXY = options.proxyUrl;
    this.env.HTTPS_PROXY = options.proxyUrl;
    this.env.ALL_PROXY = options.proxyUrl;
    this.env.NO_PROXY = effectiveNoProxy;
    this.env.http_proxy = options.proxyUrl;
    this.env.https_proxy = options.proxyUrl;
    this.env.all_proxy = options.proxyUrl;
    this.env.no_proxy = effectiveNoProxy;

    this.currentProxyDispatcher = nextProxyDispatcher;
    this.currentProxyUrl = options.proxyUrl;
    this.currentNoProxyEntries = noProxyEntries;
    this.active = true;

    if (
      previousProxyDispatcher &&
      previousProxyDispatcher !== nextProxyDispatcher
    ) {
      await this.closeDispatcherSafely(previousProxyDispatcher);
    }
  }

  async disable(): Promise<void> {
    const proxyDispatcherToClose = this.currentProxyDispatcher;
    const ownedDirectToClose = this.ownedDirectDispatcher;

    if (this.hasSnapshot) {
      if (this.originalSymbolDispatcher !== undefined) {
        this.globalObject[GLOBAL_DISPATCHER_SYMBOL] =
          this.originalSymbolDispatcher;
        this.setUndiciGlobalDispatcher(this.originalSymbolDispatcher);
      } else {
        delete this.globalObject[GLOBAL_DISPATCHER_SYMBOL];
      }

      for (const [key, value] of this.originalEnv.entries()) {
        if (value === undefined) {
          delete this.env[key];
        } else {
          this.env[key] = value;
        }
      }
    }

    this.active = false;
    this.currentProxyUrl = null;
    this.currentNoProxyEntries = [];
    this.currentProxyDispatcher = null;
    this.ownedDirectDispatcher = null;
    this.originalSymbolDispatcher = undefined;
    this.originalEnv.clear();
    this.hasSnapshot = false;

    await this.closeDispatcherSafely(proxyDispatcherToClose);
    await this.closeDispatcherSafely(ownedDirectToClose);
  }

  async dispose(): Promise<void> {
    await this.disable();
  }

  getStatus(): ServerProxyStatus {
    return {
      active: this.active,
      proxyUrl: this.currentProxyUrl,
      noProxy: buildNoProxyValue(this.currentNoProxyEntries),
    };
  }
}
