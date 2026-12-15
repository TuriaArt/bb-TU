import { availableParallelism } from "node:os";
import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host";
import { concurrencyLimitHostContract } from "./contract.js";
import { readHostPowerState, type HostPowerState } from "./power.js";

const POWER_CACHE_TTL_MS = 20_000;

let cachedPower: { state: HostPowerState; fetchedAt: number } | null = null;

async function getCachedPowerState(): Promise<HostPowerState> {
  const now = Date.now();
  if (cachedPower !== null && now - cachedPower.fetchedAt < POWER_CACHE_TTL_MS) {
    return cachedPower.state;
  }
  const state = await readHostPowerState();
  cachedPower = { state, fetchedAt: Date.now() };
  return state;
}

export default experimental_defineHostEntry({
  contract: concurrencyLimitHostContract,
  handlers: {
    async getCapacity() {
      const powerState = await getCachedPowerState();
      return {
        availableParallelism: availableParallelism(),
        powerState,
      };
    },
  },
});
