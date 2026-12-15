import { getAppSettings } from "@bb/db";
import type { HostDaemonContributedEnvEntry } from "@bb/host-daemon-contract";
import { providerProxyUrlSchema } from "@bb/domain";
import type { AppDeps } from "../../types.js";

export const DEFAULT_PROVIDER_NO_PROXY = "localhost,127.0.0.1,::1,[::1]";

/**
 * Builds outbound proxy environment entries for a provider CLI process while
 * keeping loopback addresses direct via NO_PROXY.
 */
export function buildProviderProxyEnvEntries(
  proxyUrl: string,
): HostDaemonContributedEnvEntry[] {
  const parsed = providerProxyUrlSchema.safeParse(proxyUrl);
  if (!parsed.success) return [];
  const normalizedUrl = parsed.data;
  const source = { core: "provider-proxy" as const };
  const reason = "Configured provider proxy";
  return [
    { name: "HTTP_PROXY", value: normalizedUrl, source, reason, recordValue: false },
    { name: "HTTPS_PROXY", value: normalizedUrl, source, reason, recordValue: false },
    { name: "ALL_PROXY", value: normalizedUrl, source, reason, recordValue: false },
    { name: "NO_PROXY", value: DEFAULT_PROVIDER_NO_PROXY, source, reason, recordValue: false },
  ];
}

/**
 * Resolves the configured proxy environment entries for a given provider ID.
 */
export function resolveConfiguredProviderProxyEnv(
  db: AppDeps["db"],
  providerId: string,
): HostDaemonContributedEnvEntry[] {
  const proxyUrl = getAppSettings(db).providerProxyUrls[providerId];
  if (!proxyUrl) return [];
  return buildProviderProxyEnvEntries(proxyUrl);
}
