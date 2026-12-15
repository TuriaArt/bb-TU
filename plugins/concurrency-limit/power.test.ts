import { describe, expect, it } from "vitest";
import {
  applyPowerAwareLimit,
  parseMacosBattery,
  parseMacosLowPowerMode,
  parseMacosThermal,
  type HostPowerState,
} from "./power.js";

describe("macOS power parsers", () => {
  it("parses battery power and percentage", () => {
    expect(
      parseMacosBattery(
        "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=123)\t42%; discharging; 2:10 remaining",
      ),
    ).toEqual({ onBattery: true, batteryPercent: 42 });

    expect(
      parseMacosBattery(
        "Now drawing from 'AC Power'\n -InternalBattery-0 (id=123)\t100%; charged; 0:00 remaining",
      ),
    ).toEqual({ onBattery: false, batteryPercent: 100 });

    expect(parseMacosBattery("Now drawing from 'AC Power'")).toEqual({
      onBattery: false,
      batteryPercent: null,
    });
  });

  it("parses lowpowermode flag", () => {
    expect(parseMacosLowPowerMode(" lowpowermode         1\n")).toBe(true);
    expect(parseMacosLowPowerMode(" lowpowermode         0\n")).toBe(false);
    expect(parseMacosLowPowerMode("")).toBe(false);
  });

  it("parses thermal CPU_Speed_Limit", () => {
    expect(
      parseMacosThermal(
        "Note: No thermal warning level has been recorded\nCPU_Speed_Limit = 100\n",
      ),
    ).toEqual({ thermalState: "nominal", cpuSpeedLimit: 100 });

    expect(
      parseMacosThermal("CPU_Scheduler_Limit = 100\nCPU_Speed_Limit = 70\n"),
    ).toEqual({ thermalState: "throttled", cpuSpeedLimit: 70 });

    expect(parseMacosThermal("No thermal data")).toEqual({
      thermalState: "unknown",
      cpuSpeedLimit: null,
    });
  });
});

describe("applyPowerAwareLimit", () => {
  const nominal: HostPowerState = {
    onBattery: false,
    batteryPercent: 100,
    lowPowerMode: false,
    thermalState: "nominal",
    cpuSpeedLimit: 100,
  };

  it("returns automaticLimit unchanged when disabled, power is null, or limit <= 1", () => {
    expect(
      applyPowerAwareLimit(8, { ...nominal, onBattery: true }, false),
    ).toEqual({ limit: 8, reason: null });
    expect(applyPowerAwareLimit(8, null, true)).toEqual({
      limit: 8,
      reason: null,
    });
    expect(
      applyPowerAwareLimit(1, { ...nominal, thermalState: "throttled" }, true),
    ).toEqual({ limit: 1, reason: null });
  });

  it("throttles on thermal throttling with highest priority", () => {
    expect(
      applyPowerAwareLimit(
        16,
        {
          ...nominal,
          onBattery: true,
          batteryPercent: 10,
          lowPowerMode: true,
          thermalState: "throttled",
          cpuSpeedLimit: 60,
        },
        true,
      ),
    ).toEqual({ limit: 2, reason: "перегрев / троттлинг CPU" });
  });

  it("scales down in low power mode", () => {
    expect(
      applyPowerAwareLimit(
        8,
        { ...nominal, lowPowerMode: true, onBattery: true, batteryPercent: 15 },
        true,
      ),
    ).toEqual({ limit: 2, reason: "режим энергосбережения" });
  });

  it("caps to 1 on critical battery (<= 20%)", () => {
    expect(
      applyPowerAwareLimit(
        8,
        { ...nominal, onBattery: true, batteryPercent: 20 },
        true,
      ),
    ).toEqual({ limit: 1, reason: "низкий заряд батареи" });
  });

  it("scales down to half (capped at 4) on battery > 20%", () => {
    expect(
      applyPowerAwareLimit(
        12,
        { ...nominal, onBattery: true, batteryPercent: 75 },
        true,
      ),
    ).toEqual({ limit: 4, reason: "работа от батареи" });
    expect(
      applyPowerAwareLimit(
        4,
        { ...nominal, onBattery: true, batteryPercent: 75 },
        true,
      ),
    ).toEqual({ limit: 2, reason: "работа от батареи" });
  });

  it("keeps automaticLimit when on AC power and nominal", () => {
    expect(applyPowerAwareLimit(8, nominal, true)).toEqual({
      limit: 8,
      reason: null,
    });
  });
});
