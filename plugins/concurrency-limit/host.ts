import { experimental_execHostFileCallback as execFile } from "@get-bb/plugin-sdk/process";
import { availableParallelism } from "node:os";
import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host";
import { concurrencyLimitHostContract } from "./contract.js";
import {
  parseMacosBattery,
  parseMacosLowPowerMode,
  parseMacosThermal,
  type HostPowerState,
} from "./power.js";

const PMSET_TIMEOUT_MS = 1500;
function runPmset(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("pmset", args, { timeout: PMSET_TIMEOUT_MS }, (error, stdout) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(stdout);
    });
  });
}

async function readHostPowerState(): Promise<HostPowerState> {
  if (process.platform !== "darwin") {
    return {
      onBattery: false,
      batteryPercent: null,
      lowPowerMode: false,
      thermalState: "nominal",
      cpuSpeedLimit: null,
    };
  }

  const [battResult, pmsetResult, thermResult] = await Promise.allSettled([
    runPmset(["-g", "batt"]),
    runPmset(["-g"]),
    runPmset(["-g", "therm"]),
  ]);

  const battery =
    battResult.status === "fulfilled"
      ? parseMacosBattery(battResult.value)
      : { onBattery: false, batteryPercent: null };
  const lowPowerMode =
    pmsetResult.status === "fulfilled"
      ? parseMacosLowPowerMode(pmsetResult.value)
      : false;
  const thermal =
    thermResult.status === "fulfilled"
      ? parseMacosThermal(thermResult.value)
      : { thermalState: "unknown" as const, cpuSpeedLimit: null };

  return {
    onBattery: battery.onBattery,
    batteryPercent: battery.batteryPercent,
    lowPowerMode,
    thermalState: thermal.thermalState,
    cpuSpeedLimit: thermal.cpuSpeedLimit,
  };
}

const POWER_CACHE_TTL_MS = 20_000;

let cachedPower: { state: HostPowerState; fetchedAt: number } | null = null;

async function getCachedPowerState(): Promise<HostPowerState> {
  const now = Date.now();
  if (
    cachedPower !== null &&
    now - cachedPower.fetchedAt < POWER_CACHE_TTL_MS
  ) {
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
