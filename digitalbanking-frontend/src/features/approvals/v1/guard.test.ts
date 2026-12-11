// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { browserApprovalGuard, approvalGuardKey } from "./guard";
afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});
it("blocks concurrent tabs, keeps only a marker across reload, and requires acknowledgement", async () => {
  let held = false;
  vi.stubGlobal("navigator", {
    locks: {
      request: async (
        _: string,
        _o: unknown,
        action: (lock: unknown) => Promise<void>,
      ) => {
        if (held) return action(null);
        held = true;
        try {
          return await action({ name: "lock" });
        } finally {
          held = false;
        }
      },
    },
  });
  const a = browserApprovalGuard(),
    b = browserApprovalGuard();
  await a.claim();
  expect(localStorage.getItem(approvalGuardKey)).toBe("pending");
  expect(localStorage.length).toBe(1);
  await expect(b.claim()).rejects.toThrow();
  await expect(b.acknowledge()).rejects.toThrow();
  a.dispose();
  await Promise.resolve();
  await Promise.resolve();
  await expect(b.claim()).rejects.toThrow();
  await b.acknowledge();
  expect(localStorage.getItem(approvalGuardKey)).toBeNull();
  await b.claim();
  await b.clear();
  expect(localStorage.length).toBe(0);
  b.dispose();
});
it("fails closed when Web Locks or storage are unavailable", async () => {
  vi.stubGlobal("navigator", {});
  await expect(browserApprovalGuard().claim()).rejects.toThrow();
  vi.stubGlobal("navigator", {
    locks: {
      request: async (
        _: string,
        _o: unknown,
        action: (lock: unknown) => Promise<void>,
      ) => action({}),
    },
  });
  const denied = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw new Error("denied");
    });
  await expect(browserApprovalGuard().claim()).rejects.toThrow();
  denied.mockRestore();
});
