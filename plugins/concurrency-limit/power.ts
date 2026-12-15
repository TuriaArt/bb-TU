import { z } from "zod";

export const hostPowerStateSchema = z
  .object({
    onBattery: z.boolean(),
    batteryPercent: z.number().min(0).max(100).nullable(),
    lowPowerMode: z.boolean(),
    thermalState: z.enum(["nominal", "throttled", "unknown"]),
    cpuSpeedLimit: z.number().nullable(),
  })
  .strict();

export type HostPowerState = z.infer<typeof hostPowerStateSchema>;

export function parseMacosBattery(pmsetBattOutput: string): {
  onBattery: boolean;
  batteryPercent: number | null;
} {
  const onBattery = pmsetBattOutput.includes("Battery Power");
  const match = /(\d+)%/.exec(pmsetBattOutput);
  const batteryPercent = match
    ? Math.min(100, Math.max(0, Number(match[1])))
    : null;
  return { onBattery, batteryPercent };
}

export function parseMacosLowPowerMode(pmsetOutput: string): boolean {
  return /\blowpowermode\s+1\b/i.test(pmsetOutput);
}

export function parseMacosThermal(pmsetThermOutput: string): {
  thermalState: "nominal" | "throttled" | "unknown";
  cpuSpeedLimit: number | null;
} {
  const match = /CPU_Speed_Limit\s*=\s*(\d+)/.exec(pmsetThermOutput);
  if (!match) {
    return { thermalState: "unknown", cpuSpeedLimit: null };
  }
  const cpuSpeedLimit = Number(match[1]);
  return {
    thermalState: cpuSpeedLimit < 100 ? "throttled" : "nominal",
    cpuSpeedLimit,
  };
}

export function applyPowerAwareLimit(
  automaticLimit: number,
  power: HostPowerState | null,
  enabled: boolean,
): { limit: number; reason: string | null } {
  if (!enabled || power === null || automaticLimit <= 1) {
    return { limit: automaticLimit, reason: null };
  }
  if (power.thermalState === "throttled") {
    return {
      limit: Math.max(1, Math.min(2, Math.floor(automaticLimit * 0.25))),
      reason: "перегрев / троттлинг CPU",
    };
  }
  if (power.lowPowerMode) {
    return {
      limit: Math.max(1, Math.min(2, Math.floor(automaticLimit * 0.25))),
      reason: "режим энергосбережения",
    };
  }
  if (
    power.onBattery &&
    power.batteryPercent !== null &&
    power.batteryPercent <= 20
  ) {
    return {
      limit: 1,
      reason: "низкий заряд батареи",
    };
  }
  if (power.onBattery) {
    return {
      limit: Math.max(1, Math.min(4, Math.floor(automaticLimit * 0.5))),
      reason: "работа от батареи",
    };
  }
  return { limit: automaticLimit, reason: null };
}
