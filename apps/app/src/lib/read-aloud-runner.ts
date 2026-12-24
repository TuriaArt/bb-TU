import { toast } from "sonner";
import { sdk } from "@/lib/sdk";
import reading from "./read-aloud";

export const GG_READ_ALOUD_EVENT = "gg:read-aloud";
export const GG_READ_ALOUD_STATE_EVENT = "gg:read-aloud-state";

export interface GgReadAloudEventDetail {
  key: string;
  text: string;
  rowId?: string;
}

export function useReadingKey(): string | undefined {
  return reading.useReading();
}

export function toggleSpeech(key: string, text: string, rowId = key): void {
  let prepared = false;
  void reading.toggleReading(
    key,
    text,
    async (chunk, signal) => {
      if (!prepared) {
        let state = await sdk.system.speechSetup(true, signal, true);
        const owner = state.owner;
        if (owner && !signal.aborted) {
          let checking = false;
          const timer = setInterval(async () => {
            if (checking) return;
            checking = true;
            try {
              const status = await sdk.system.speechSetup(false, signal);
              if (!signal.aborted && status.owner !== owner) reading.stop();
            } catch {
              if (!signal.aborted) reading.stop();
            } finally {
              checking = false;
            }
          }, 750);
          signal.addEventListener("abort", () => clearInterval(timer), {
            once: true,
          });
        }
        const id = "speech:" + key;
        const dismiss = () => {
          toast.dismiss(id);
        };
        signal.addEventListener("abort", dismiss, { once: true });
        try {
          while (state.busy) {
            toast.loading(state.stage, { id });
            await new Promise((resolve) => setTimeout(resolve, 1000));
            signal.throwIfAborted();
            state = await sdk.system.speechSetup(false, signal);
          }
          if (!state.ready) throw new Error(state.stage);
          prepared = true;
        } finally {
          signal.removeEventListener("abort", dismiss);
          if (!signal.aborted) dismiss();
        }
      }
      return sdk.system.synthesizeSpeech({ text: chunk, signal });
    },
    rowId,
  );
}

let bridgeInstalled = false;

export function ensureReadAloudEventBridge(): void {
  if (bridgeInstalled || typeof window === "undefined") return;
  bridgeInstalled = true;
  window.addEventListener(GG_READ_ALOUD_EVENT, (event) => {
    const detail = (event as CustomEvent<GgReadAloudEventDetail | undefined>)
      .detail;
    if (
      !detail ||
      typeof detail.key !== "string" ||
      typeof detail.text !== "string"
    ) {
      return;
    }
    toggleSpeech(
      detail.key,
      detail.text,
      typeof detail.rowId === "string" ? detail.rowId : detail.key,
    );
  });
}
