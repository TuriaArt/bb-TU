import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { hostPowerStateSchema } from "./power.js";

export const concurrencyLimitHostContract = defineRpcContract({
  getCapacity: {
    input: z.null(),
    output: z
      .object({
        availableParallelism: z.number().int().positive(),
        powerState: hostPowerStateSchema.optional(),
      })
      .strict(),
  },
});
