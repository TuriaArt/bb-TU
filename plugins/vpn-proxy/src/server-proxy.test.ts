import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dispatcher } from "undici";
import {
  buildNoProxyValue,
  GLOBAL_DISPATCHER_SYMBOL,
  parseBypassDomains,
  ServerProxyController,
  shouldBypassProxy,
  SplitTunnelingDispatcher,
} from "./server-proxy.js";

describe("shouldBypassProxy", () => {
  it("bypasses loopback addresses and hostnames", () => {
    expect(shouldBypassProxy("http://localhost:3000")).toBe(true);
    expect(shouldBypassProxy("https://sub.localhost:8443/path")).toBe(true);
    expect(shouldBypassProxy("http://127.0.0.1:10819")).toBe(true);
    expect(shouldBypassProxy("http://127.10.20.30/health")).toBe(true);
    expect(shouldBypassProxy("http://[::1]:8080")).toBe(true);
    expect(shouldBypassProxy("::1")).toBe(true);
    expect(shouldBypassProxy("[::1]")).toBe(true);
    expect(shouldBypassProxy("http://0.0.0.0:3000")).toBe(true);
  });

  it("bypasses mDNS and internal domains", () => {
    expect(shouldBypassProxy("http://macbook.local:8080")).toBe(true);
    expect(shouldBypassProxy("https://auth.internal/token")).toBe(true);
  });

  it("bypasses RFC1918 private IPv4 ranges and link-local IPv4", () => {
    expect(shouldBypassProxy("http://10.0.0.1")).toBe(true);
    expect(shouldBypassProxy("http://10.255.255.254:8080")).toBe(true);
    expect(shouldBypassProxy("http://172.16.0.1")).toBe(true);
    expect(shouldBypassProxy("http://172.31.255.254")).toBe(true);
    expect(shouldBypassProxy("http://172.15.255.254")).toBe(false);
    expect(shouldBypassProxy("http://172.32.0.1")).toBe(false);
    expect(shouldBypassProxy("http://192.168.0.1")).toBe(true);
    expect(shouldBypassProxy("http://192.168.1.42:3000")).toBe(true);
    expect(shouldBypassProxy("http://169.254.169.254/latest/meta-data")).toBe(
      true,
    );
  });

  it("bypasses Tailscale CGNAT 100.64.0.0/10 and *.ts.net", () => {
    expect(shouldBypassProxy("http://100.64.0.1")).toBe(true);
    expect(shouldBypassProxy("http://100.100.100.100")).toBe(true);
    expect(shouldBypassProxy("http://100.127.255.254")).toBe(true);
    expect(shouldBypassProxy("http://100.63.255.254")).toBe(false);
    expect(shouldBypassProxy("http://100.128.0.1")).toBe(false);
    expect(shouldBypassProxy("https://devbox.tail1234.ts.net/api")).toBe(true);
  });

  it("bypasses private, link-local, and IPv4-mapped private IPv6", () => {
    expect(shouldBypassProxy("http://[fc00::1]:8080")).toBe(true);
    expect(shouldBypassProxy("http://[fd12:3456:789a::1]")).toBe(true);
    expect(shouldBypassProxy("http://[fe80::1]")).toBe(true);
    expect(shouldBypassProxy("fe80::1%en0")).toBe(true);
    expect(shouldBypassProxy("http://[::ffff:127.0.0.1]:8080")).toBe(true);
    expect(shouldBypassProxy("http://[::ffff:10.0.0.5]")).toBe(true);
    expect(shouldBypassProxy("http://[::ffff:192.168.1.10]")).toBe(true);
    expect(shouldBypassProxy("http://[::ffff:8.8.8.8]")).toBe(false);
  });

  it("routes external APIs and registries through proxy", () => {
    expect(shouldBypassProxy("https://api.groq.com/openai/v1/audio")).toBe(
      false,
    );
    expect(shouldBypassProxy("https://api.openai.com/v1/responses")).toBe(
      false,
    );
    expect(shouldBypassProxy("https://api.anthropic.com/v1/messages")).toBe(
      false,
    );
    expect(
      shouldBypassProxy("https://generativelanguage.googleapis.com"),
    ).toBe(false);
    expect(shouldBypassProxy("https://skills.sh/api/search")).toBe(false);
    expect(shouldBypassProxy("https://raw.githubusercontent.com/org/repo")).toBe(
      false,
    );
    expect(shouldBypassProxy("https://8.8.8.8")).toBe(false);
  });

  it("supports custom extraNoProxy rules", () => {
    const rules = [
      "exact.example.com",
      ".corp.example.org",
      "*.dev.example.net",
      "staged.example.io:8443",
    ];

    expect(shouldBypassProxy("https://exact.example.com/v1", rules)).toBe(true);
    expect(shouldBypassProxy("https://sub.exact.example.com/v1", rules)).toBe(
      false,
    );
    expect(shouldBypassProxy("https://api.corp.example.org", rules)).toBe(true);
    expect(shouldBypassProxy("https://corp.example.org", rules)).toBe(true);
    expect(shouldBypassProxy("https://svc.dev.example.net", rules)).toBe(true);
    expect(shouldBypassProxy("https://staged.example.io:8443", rules)).toBe(
      true,
    );
    expect(shouldBypassProxy("https://staged.example.io:443", rules)).toBe(
      false,
    );
    expect(shouldBypassProxy("https://anything.com", ["*"])).toBe(true);
  });
});

describe("parseBypassDomains & buildNoProxyValue", () => {
  it("normalizes and deduplicates bypass entries", () => {
    expect(
      parseBypassDomains("  corp.internal,\n  my-mcp.local  corp.internal , "),
    ).toEqual(["corp.internal", "my-mcp.local"]);

    const noProxy = buildNoProxyValue(["localhost", "corp.example.com"]);
    const parts = noProxy.split(",");
    expect(parts.filter((p) => p === "localhost")).toHaveLength(1);
    expect(parts).toContain("*.ts.net");
    expect(parts).toContain("corp.example.com");
  });
});

describe("ServerProxyController lifecycle", () => {
  it("restores original env vars and global dispatcher on disable()", async () => {
    const fakeEnv: NodeJS.ProcessEnv = {
      HTTP_PROXY: "http://existing:3128",
      NO_PROXY: "existing.local",
    };
    const originalDispatcher = new Dispatcher();
    const fakeGlobal: Record<symbol, unknown> = {
      [GLOBAL_DISPATCHER_SYMBOL]: originalDispatcher,
    };

    const closeSpies: Array<ReturnType<typeof vi.fn>> = [];
    const setGlobalSpy = vi.fn();

    const controller = new ServerProxyController({
      env: fakeEnv,
      globalObject: fakeGlobal,
      createProxyDispatcher: () => {
        const close = vi.fn().mockResolvedValue(undefined);
        closeSpies.push(close);
        return {
          dispatch: vi.fn().mockReturnValue(true),
          close,
          destroy: vi.fn().mockResolvedValue(undefined),
        } as unknown as Dispatcher;
      },
      setUndiciGlobalDispatcher: setGlobalSpy,
    });

    await controller.enable({
      proxyUrl: "http://127.0.0.1:10819",
      noProxyEntries: ["custom.internal"],
    });

    expect(controller.getStatus()).toMatchObject({
      active: true,
      proxyUrl: "http://127.0.0.1:10819",
    });
    expect(controller.getStatus().noProxy).toContain("custom.internal");
    expect(fakeEnv.HTTP_PROXY).toBe("http://127.0.0.1:10819");
    expect(fakeEnv.HTTPS_PROXY).toBe("http://127.0.0.1:10819");
    expect(fakeEnv.ALL_PROXY).toBe("http://127.0.0.1:10819");
    expect(fakeEnv.NO_PROXY).toContain("custom.internal");
    expect(fakeGlobal[GLOBAL_DISPATCHER_SYMBOL]).toBeInstanceOf(
      SplitTunnelingDispatcher,
    );
    expect(setGlobalSpy).toHaveBeenCalledTimes(1);

    // Switching proxyUrl closes previous proxy dispatcher without losing original snapshot
    await controller.enable({
      proxyUrl: "http://127.0.0.1:10829",
      noProxyEntries: [],
    });
    expect(closeSpies[0]).toHaveBeenCalledTimes(1);
    expect(fakeEnv.HTTP_PROXY).toBe("http://127.0.0.1:10829");

    await controller.disable();

    expect(controller.getStatus().active).toBe(false);
    expect(controller.getStatus().proxyUrl).toBeNull();
    expect(closeSpies[1]).toHaveBeenCalledTimes(1);
    expect(fakeGlobal[GLOBAL_DISPATCHER_SYMBOL]).toBe(originalDispatcher);
    expect(fakeEnv.HTTP_PROXY).toBe("http://existing:3128");
    expect(fakeEnv.NO_PROXY).toBe("existing.local");
    expect(fakeEnv.HTTPS_PROXY).toBeUndefined();
    expect(fakeEnv.ALL_PROXY).toBeUndefined();
  });

  it("removes global dispatcher symbol on disable() when none existed before", async () => {
    const fakeEnv: NodeJS.ProcessEnv = {};
    const fakeGlobal: Record<symbol, unknown> = {};

    const controller = new ServerProxyController({
      env: fakeEnv,
      globalObject: fakeGlobal,
      createDirectDispatcher: () =>
        ({
          dispatch: vi.fn().mockReturnValue(true),
          close: vi.fn().mockResolvedValue(undefined),
          destroy: vi.fn().mockResolvedValue(undefined),
        }) as unknown as Dispatcher,
      createProxyDispatcher: () =>
        ({
          dispatch: vi.fn().mockReturnValue(true),
          close: vi.fn().mockResolvedValue(undefined),
          destroy: vi.fn().mockResolvedValue(undefined),
        }) as unknown as Dispatcher,
      setUndiciGlobalDispatcher: vi.fn(),
    });

    await controller.enable({ proxyUrl: "http://127.0.0.1:10819" });
    expect(fakeGlobal[GLOBAL_DISPATCHER_SYMBOL]).toBeDefined();

    await controller.dispose();
    expect(fakeGlobal[GLOBAL_DISPATCHER_SYMBOL]).toBeUndefined();
    expect(fakeEnv.HTTP_PROXY).toBeUndefined();
  });
});

async function startHttpServer(
  handler: (req: IncomingMessage, res: ServerResponse) => void,
  onConnect?: (target: string, clientSocket: import("node:net").Socket) => void,
): Promise<{ port: number; close: () => Promise<void> }> {
  const server = createServer(handler);
  if (onConnect) {
    server.on("connect", (req, clientSocket) => {
      onConnect(req.url ?? "", clientSocket as import("node:net").Socket);
    });
  }
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address() as AddressInfo;
  return {
    port: address.port,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections?.();
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe("fetch() split-tunneling integration", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it("routes external URLs through ProxyAgent and local URLs directly", async () => {
    const directHits: string[] = [];
    const proxyHits: string[] = [];

    const directServer = await startHttpServer((req, res) => {
      directHits.push(req.url ?? "/");
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ via: "direct", url: req.url }));
    });
    cleanups.push(directServer.close);

    const proxyStub = await startHttpServer(
      (req, res) => {
        proxyHits.push(req.url ?? "/");
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ via: "proxy", url: req.url }));
      },
      (target, clientSocket) => {
        proxyHits.push(`CONNECT ${target}`);
        clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        clientSocket.once("data", () => {
          const body = JSON.stringify({ via: "proxy", target });
          clientSocket.end(
            `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
          );
        });
      },
    );
    cleanups.push(proxyStub.close);

    const controller = new ServerProxyController({ env: {} });
    cleanups.push(() => controller.dispose());

    await controller.enable({
      proxyUrl: `http://127.0.0.1:${proxyStub.port}`,
    });

    // 1. Localhost/127.0.0.1 must bypass the proxy and hit directServer
    const directRes = await fetch(
      `http://127.0.0.1:${directServer.port}/local-check`,
    );
    expect(directRes.status).toBe(200);
    expect(await directRes.json()).toEqual({
      via: "direct",
      url: "/local-check",
    });
    expect(directHits).toEqual(["/local-check"]);
    expect(proxyHits).toEqual([]);

    // 2. External hostname must go through ProxyAgent -> proxyStub
    const proxiedRes = await fetch("http://api.groq.com/openai/v1/models");
    expect(proxiedRes.status).toBe(200);
    expect(await proxiedRes.json()).toEqual({
      via: "proxy",
      target: "api.groq.com:80",
    });
    expect(proxyHits).toEqual(["CONNECT api.groq.com:80"]);
    expect(directHits).toEqual(["/local-check"]);

    // 3. After disable(), external requests no longer go through proxyStub
    await controller.disable();
  });
});
