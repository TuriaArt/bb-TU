import { describe, expect, it } from "vitest";
import { resolvePipOpenPathFromLocation } from "./pip-surface";

describe("pip-surface helpers", () => {
  it("resolves thread paths and ignores non-thread or protocol-relative paths", () => {
    expect(
      resolvePipOpenPathFromLocation("/projects/proj_1/threads/thr_abc"),
    ).toBe("/projects/proj_1/threads/thr_abc");
    expect(resolvePipOpenPathFromLocation("/threads/thr_abc")).toBe(
      "/threads/thr_abc",
    );
    expect(resolvePipOpenPathFromLocation("/")).toBeUndefined();
    expect(resolvePipOpenPathFromLocation("/settings")).toBeUndefined();
    expect(
      resolvePipOpenPathFromLocation("//evil.example/threads/thr_abc"),
    ).toBeUndefined();
  });
});
