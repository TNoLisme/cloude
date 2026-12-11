import { afterEach, describe, expect, it, vi } from "vitest";
import { createV1Session } from "./session";
import { browserSessionCoordinator } from "./session-coordination";
import type { SessionSync } from "./session-sync";

const auth = {
  user: {
    userId: "1001",
    customerId: "2001",
    userType: "CUSTOMER",
    displayName: "Synthetic customer",
    roles: ["CUSTOMER"],
    privileges: [],
  },
  session: {
    idleExpiresAt: "2099-01-01T00:15:00Z",
    absoluteExpiresAt: "2099-01-01T08:00:00Z",
    csrfToken: "synthetic-csrf",
    deviceTrusted: false,
  },
  correlationId: "synthetic-correlation",
};
function problem(status: number, code: string) {
  return Response.json(
    {
      type: "about:blank",
      title: code,
      status,
      code,
      detail: "Synthetic test error",
      instance: "/auth/test",
      timestamp: "2026-12-03T00:00:00Z",
      retryable: false,
      correlationId: "synthetic-correlation",
    },
    { status },
  );
}
function fakeLocks() {
  let tail = Promise.resolve();
  const request = vi.fn(
    (_name: string, _options: unknown, action: () => Promise<unknown>) => {
      const result = tail.then(action);
      tail = result.then(
        () => {},
        () => {},
      );
      return result;
    },
  );
  vi.stubGlobal("navigator", { locks: { request } });
  return request;
}
function deferred() {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
function environment(useLocks = true) {
  if (useLocks) fakeLocks();
  else vi.stubGlobal("navigator", {});
  let active = true;
  let csrf = "initial";
  let userId = "1001";
  let refreshStatus = 200;
  let logoutStatus = 204;
  let pendingRead: ReturnType<typeof deferred> | undefined;
  const calls: { path: string; csrf: string | null }[] = [];
  const fetcher: typeof fetch = vi.fn(async (input, init) => {
    const path = String(input);
    calls.push({ path, csrf: new Headers(init?.headers).get("X-CSRF-Token") });
    if (path.endsWith("/auth/session")) {
      if (pendingRead) {
        const pending = pendingRead;
        pendingRead = undefined;
        await pending.ready;
      }
      if (!active || refreshStatus === 401)
        return problem(401, "AUTH_SESSION_EXPIRED");
      if (refreshStatus === 503) return problem(503, "SERVICE_UNAVAILABLE");
      if (refreshStatus === 500) throw new TypeError("Synthetic offline");
      if (refreshStatus === 202) return Response.json({ invalid: true });
      csrf = `rotated-${calls.length}`;
      return Response.json({
        ...auth,
        user: { ...auth.user, userId },
        session: { ...auth.session, csrfToken: csrf },
      });
    }
    if (path.endsWith("/auth/logout")) {
      if (!active) return problem(401, "AUTH_SESSION_EXPIRED");
      if (
        new Headers(init?.headers).get("X-CSRF-Token") !== csrf ||
        logoutStatus === 403
      )
        return problem(403, "AUTH_FORBIDDEN");
      if (logoutStatus === 503) return problem(503, "SERVICE_UNAVAILABLE");
      active = false;
      return new Response(null, { status: 204 });
    }
    throw new Error("Unexpected auth request");
  });
  const listeners = [new Set<() => void>(), new Set<() => void>()];
  const signals: string[] = [];
  const sync = (index: number): SessionSync => ({
    publish() {
      signals.push("invalidate");
      for (const listener of listeners[1 - index]) listener();
    },
    subscribe(listener) {
      listeners[index].add(listener);
      return () => {
        listeners[index].delete(listener);
      };
    },
    close() {
      listeners[index].clear();
    },
  });
  const cleared = [vi.fn(), vi.fn()];
  const tabs = [0, 1].map((index) =>
    createV1Session({
      baseUrl: "/api/v1",
      fetch: fetcher,
      sync: sync(index),
      onSessionCleared: cleared[index],
    }),
  );
  return {
    tabs,
    cleared,
    calls,
    signals,
    get active() {
      return active;
    },
    setUser(id: string) {
      userId = id;
    },
    failRefresh(status: number) {
      refreshStatus = status;
    },
    failLogout(status: number) {
      logoutStatus = status;
    },
    delayRead() {
      pendingRead = deferred();
      return pendingRead;
    },
    dispose() {
      tabs.forEach((tab) => tab.dispose());
    },
  };
}
afterEach(() => vi.unstubAllGlobals());

describe("v1 cross-tab logout with server-side CSRF rotation", () => {
  it("revokes the shared session from a stale tab and clears both tabs without sending tokens in signals", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      await env.tabs[1].bootstrap();
      expect(env.tabs[0].getSnapshot().auth?.session.csrfToken).not.toBe(
        env.tabs[1].getSnapshot().auth?.session.csrfToken,
      );
      const result = await env.tabs[0].logout();
      expect(result.serverConfirmed).toBe(true);
      expect(env.active).toBe(false);
      expect(env.tabs.every((tab) => tab.getSnapshot().auth === null)).toBe(
        true,
      );
      expect(env.signals.every((signal) => signal === "invalidate")).toBe(true);
      expect(env.calls.map((call) => call.path)).toEqual([
        "/api/v1/auth/session",
        "/api/v1/auth/session",
        "/api/v1/auth/session",
        "/api/v1/auth/logout",
      ]);
      expect(await env.tabs[1].bootstrap()).toBeNull();
    } finally {
      env.dispose();
    }
  });

  it("waits for a peer bootstrap before refreshing CSRF and sending logout", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      const pending = env.delayRead();
      const bootstrap = env.tabs[1].bootstrap();
      await vi.waitFor(() => expect(env.calls).toHaveLength(2));
      const logout = env.tabs[0].logout();
      expect(env.tabs[0].getSnapshot().auth).toBeNull();
      expect(env.calls).toHaveLength(2);
      pending.release();
      await bootstrap;
      expect((await logout).serverConfirmed).toBe(true);
      expect(env.active).toBe(false);
      expect(env.tabs[1].getSnapshot().auth).toBeNull();
    } finally {
      env.dispose();
    }
  });

  it("does not publish refreshed authentication or revoke another actor's session", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      const states: string[] = [];
      env.tabs[0].subscribe(() => states.push(env.tabs[0].getSnapshot().phase));
      env.setUser("9999");
      expect((await env.tabs[0].logout()).serverConfirmed).toBe(false);
      expect(env.calls.some((call) => call.path.endsWith("/auth/logout"))).toBe(
        false,
      );
      expect(states).not.toContain("authenticated");
      expect(env.active).toBe(true);
    } finally {
      env.dispose();
    }
  });

  it("invalidates a queued peer bootstrap before it can restore authentication after logout", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      await env.tabs[1].bootstrap();
      const pending = env.delayRead();
      const logout = env.tabs[0].logout();
      await vi.waitFor(() => expect(env.calls).toHaveLength(3));
      const bootstrap = env.tabs[1]
        .bootstrap()
        .catch((error: unknown) => error);
      pending.release();
      expect((await logout).serverConfirmed).toBe(true);
      expect(await bootstrap).toMatchObject({ name: "AbortError" });
      expect(env.calls).toHaveLength(4);
      expect(env.tabs[1].getSnapshot().auth).toBeNull();
    } finally {
      env.dispose();
    }
  });

  it("coalesces duplicate logout clicks into one refresh and one POST", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      const pending = env.delayRead();
      const first = env.tabs[0].logout();
      const second = env.tabs[0].logout();
      expect(first).toBe(second);
      await vi.waitFor(() => expect(env.calls).toHaveLength(2));
      pending.release();
      expect((await first).serverConfirmed).toBe(true);
      expect(
        env.calls.filter((call) => call.path.endsWith("/auth/logout")),
      ).toHaveLength(1);
    } finally {
      env.dispose();
    }
  });

  it("does not send a queued logout after the initiating controller is disposed", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      const pending = env.delayRead();
      const bootstrap = env.tabs[1].bootstrap();
      await vi.waitFor(() => expect(env.calls).toHaveLength(2));
      const logout = env.tabs[0].logout().catch((error: unknown) => error);
      env.tabs[0].dispose();
      pending.release();
      await bootstrap;
      expect(await logout).toMatchObject({ name: "AbortError" });
      expect(env.calls.some((call) => call.path.endsWith("/auth/logout"))).toBe(
        false,
      );
      expect(env.active).toBe(true);
    } finally {
      env.dispose();
    }
  });

  it("discards a delayed logout preflight after the local context changes", async () => {
    const env = environment();
    try {
      await env.tabs[0].bootstrap();
      const pending = env.delayRead();
      const logout = env.tabs[0].logout().catch((error: unknown) => error);
      await vi.waitFor(() => expect(env.calls).toHaveLength(2));
      env.tabs[0].restartLogin();
      pending.release();
      expect(await logout).toMatchObject({ name: "AbortError" });
      expect(env.calls.some((call) => call.path.endsWith("/auth/logout"))).toBe(
        false,
      );
      expect(env.tabs[0].getSnapshot().auth).toBeNull();
    } finally {
      env.dispose();
    }
  });

  it("does not reuse an old logout promise for a newer local session without Web Locks", async () => {
    const env = environment(false);
    try {
      await env.tabs[0].bootstrap();
      const pending = env.delayRead();
      const oldLogout = env.tabs[0].logout().catch((error: unknown) => error);
      await vi.waitFor(() => expect(env.calls).toHaveLength(2));
      await env.tabs[0].bootstrap();
      const freshLogout = env.tabs[0].logout();
      expect((await freshLogout).serverConfirmed).toBe(true);
      pending.release();
      expect(await oldLogout).toMatchObject({ name: "AbortError" });
      expect(
        env.calls.filter((call) => call.path.endsWith("/auth/logout")),
      ).toHaveLength(1);
      expect(env.tabs[0].getSnapshot().auth).toBeNull();
    } finally {
      env.dispose();
    }
  });

  it.each([401, 503, 500, 202])(
    "fails closed when logout preflight returns %s or invalid metadata",
    async (status) => {
      const env = environment();
      try {
        await env.tabs[0].bootstrap();
        env.failRefresh(status);
        expect((await env.tabs[0].logout()).serverConfirmed).toBe(false);
        expect(env.tabs[0].getSnapshot().auth).toBeNull();
        expect(
          env.calls.some((call) => call.path.endsWith("/auth/logout")),
        ).toBe(false);
      } finally {
        env.dispose();
      }
    },
  );

  it.each([403, 503])(
    "never reports revocation or automatically retries logout after HTTP %s",
    async (status) => {
      const env = environment();
      try {
        await env.tabs[0].bootstrap();
        env.failLogout(status);
        expect((await env.tabs[0].logout()).serverConfirmed).toBe(false);
        expect(env.active).toBe(true);
        expect(
          env.calls.filter((call) => call.path.endsWith("/auth/logout")),
        ).toHaveLength(1);
        expect(env.tabs[0].getSnapshot().auth).toBeNull();
      } finally {
        env.dispose();
      }
    },
  );

  it("uses an exclusive, credential-free browser lock and releases it after an error", async () => {
    const request = fakeLocks();
    const coordinate = browserSessionCoordinator()!;
    await expect(
      coordinate(async () => {
        throw new Error("synthetic failure");
      }),
    ).rejects.toThrow("synthetic failure");
    expect(await coordinate(async () => "done")).toBe("done");
    expect(
      request.mock.calls.map(([name, options]) => [name, options]),
    ).toEqual([
      ["digitalbanking-session-v1", { mode: "exclusive" }],
      ["digitalbanking-session-v1", { mode: "exclusive" }],
    ]);
  });
});
