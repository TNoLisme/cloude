import { ApiError, createApiClient, type ApiResponse } from "../api/client";
import {
  authSchema,
  challengeSchema,
  loginSchema,
  otpSchema,
  type AuthResponse,
  type ChallengeResponse,
  type LoginRequest,
  type OtpVerifyRequest,
} from "./contracts";
import {
  v1AuthSchema,
  v1ChallengeSchema,
  type V1ChallengeResponse,
} from "./v1-contracts";
import type { SessionSync } from "./session-sync";
import { assertCredential, deviceHint, nativeAvailable } from "./webauthn";
import { browserSessionCoordinator } from "./session-coordination";

export type SessionChallenge = ChallengeResponse | V1ChallengeResponse;

type State = {
  phase:
    | "idle"
    | "loading"
    | "anonymous"
    | "authenticated"
    | "challenge"
    | "error";
  auth: AuthResponse | null;
  challenge: SessionChallenge | null;
};
const blank = (phase: State["phase"]): State => ({
  phase,
  auth: null,
  challenge: null,
});

/** Memory session primitives; the preview host owns query/router integration. */
type SessionConfig = {
  baseUrl: string;
  onSessionCleared: () => void;
  sync?: SessionSync;
  fetch?: typeof fetch;
};

function createSession(config: SessionConfig, version: "v1" | "v2") {
  const url = new URL(config.baseUrl, "http://relative-base.invalid");
  const expectedBase = `/api/${version}`;
  if (
    url.pathname.replace(/\/$/, "") !== expectedBase ||
    url.search ||
    url.hash
  )
    throw new TypeError(
      `Session controller requires the explicit ${expectedBase} base`,
    );
  const sessionSchema = version === "v1" ? v1AuthSchema : authSchema;
  const loginChallengeSchema =
    version === "v1" ? v1ChallengeSchema : challengeSchema;
  const coordinate = version === "v1" ? browserSessionCoordinator() : undefined;
  const withLifecycle = <T>(action: () => Promise<T>): Promise<T> =>
    coordinate ? coordinate(action) : action();
  let state: State = blank("idle");
  let generation = 0;
  let disposed = false;
  let nativeAbort: AbortController | undefined;
  let publicAuthCsrf: string | undefined;
  const listeners = new Set<() => void>();
  const emit = (next: State) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const client = createApiClient({
    baseUrl: config.baseUrl,
    fetch: config.fetch,
    getCsrfToken: () => state.auth?.session.csrfToken,
    onSessionExpired: () => {
      if (state.phase !== "anonymous") clear("anonymous", true);
    },
  });
  function clear(phase: State["phase"], broadcast = false) {
    generation++;
    nativeAbort?.abort();
    client.invalidate();
    state = blank(phase);
    publicAuthCsrf = undefined;
    config.onSessionCleared();
    if (broadcast) config.sync?.publish();
    emit(state);
  }
  const unsubscribe = config.sync?.subscribe(() => clear("anonymous"));
  function begin(broadcast = false) {
    if (disposed) throw new Error("Session controller has been disposed");
    clear("loading", broadcast);
    return generation;
  }
  const assertCurrent = (started: number) => {
    if (disposed || started !== generation)
      throw new DOMException("Session context changed", "AbortError");
  };
  function lifecycleRequest(
    started: number,
    path: string,
    options: Parameters<typeof client.request>[1] = {},
  ) {
    return withLifecycle(async () => {
      assertCurrent(started);
      const response = await client.request(path, options);
      assertCurrent(started);
      return response;
    });
  }
  function accept(response: ApiResponse<unknown>) {
    if (response.status !== 200)
      throw new ApiError("INVALID_RESPONSE", response);
    const parsed = sessionSchema.safeParse(response.data);
    if (!parsed.success) throw new ApiError("INVALID_RESPONSE", response);
    emit({ phase: "authenticated", auth: parsed.data, challenge: null });
    publicAuthCsrf = undefined;
    return parsed.data;
  }
  async function bootstrap() {
    const started = begin();
    try {
      const response = await lifecycleRequest(started, "/auth/session");
      assertCurrent(started);
      return accept(response);
    } catch (error) {
      if (error instanceof ApiError && error.code === "AUTH_SESSION_EXPIRED") {
        if (generation === started + 1 && state.phase === "anonymous")
          return null;
        assertCurrent(started);
      }
      if (started === generation) emit(blank("error"));
      throw error;
    }
  }
  async function login(input: LoginRequest) {
    const body = loginSchema.parse({
      ...input,
      username: input.username.toLowerCase(),
    });
    // A public login may still carry a valid ambient cookie. Preserve the known
    // CSRF value for that request even though local user data is cleared first.
    const csrfToken = state.auth?.session.csrfToken;
    const started = begin(true);
    publicAuthCsrf = csrfToken;
    try {
      const response = await lifecycleRequest(started, "/auth/login", {
        method: "POST",
        csrf: "optional",
        csrfToken,
        body,
      });
      assertCurrent(started);
      if (response.status === 202) {
        const parsed = loginChallengeSchema.safeParse(response.data);
        if (!parsed.success) throw new ApiError("INVALID_RESPONSE", response);
        emit({ phase: "challenge", auth: null, challenge: parsed.data });
        return { kind: "challenge" as const, data: parsed.data };
      }
      const data = accept(response);
      config.sync?.publish();
      return { kind: "authenticated" as const, data };
    } catch (error) {
      if (started === generation) {
        publicAuthCsrf = undefined;
        emit(blank("error"));
      }
      throw error;
    }
  }
  async function verifyOtp(input: OtpVerifyRequest) {
    const body = otpSchema.parse(input);
    if (
      !state.challenge ||
      state.challenge.challenge.challengeId !== body.challengeId
    )
      throw new Error("A matching login challenge is required");
    const started = generation;
    const response = await lifecycleRequest(started, "/auth/otp/verify", {
      method: "POST",
      csrf: "optional",
      csrfToken: publicAuthCsrf,
      body,
    });
    assertCurrent(started);
    const data = accept(response);
    config.sync?.publish();
    return data;
  }
  async function loginWithDevice(username: string) {
    const ref = deviceHint();
    if (
      version !== "v1" ||
      !nativeAvailable() ||
      !ref ||
      !/^[a-zA-Z0-9._@-]{1,64}$/.test(username)
    )
      throw new Error("WEBAUTHN_UNAVAILABLE");
    const csrfToken = state.auth?.session.csrfToken;
    const started = begin(true);
    publicAuthCsrf = csrfToken;
    const abort = new AbortController();
    nativeAbort = abort;
    try {
      const options = {
        method: "POST" as const,
        csrf: "optional" as const,
        csrfToken,
        signal: abort.signal,
      };
      const begun = await lifecycleRequest(started, "/auth/fido/verify", {
        ...options,
        body: { username: username.toLowerCase(), deviceRef: ref },
      });
      assertCurrent(started);
      if (begun.status !== 202) throw new ApiError("INVALID_RESPONSE", begun);
      const proof = await assertCredential(begun.data, abort.signal);
      assertCurrent(started);
      const response = await lifecycleRequest(started, "/auth/fido/verify", {
        ...options,
        body: { username: username.toLowerCase(), deviceRef: ref, ...proof },
      });
      assertCurrent(started);
      const data = accept(response);
      config.sync?.publish();
      return data;
    } catch (error) {
      if (started === generation) {
        publicAuthCsrf = undefined;
        emit(blank("error"));
      }
      throw error;
    } finally {
      abort.abort();
      if (nativeAbort === abort) nativeAbort = undefined;
    }
  }
  async function resendChallenge() {
    if (!state.challenge) throw new Error("A login challenge is required");
    const challengeId = state.challenge.challenge.challengeId;
    const started = generation;
    const response = await client.request(
      `/auth/challenges/${challengeId}/resend`,
      {
        method: "POST",
        csrf: "optional",
        csrfToken: publicAuthCsrf,
      },
    );
    assertCurrent(started);
    const parsed = loginChallengeSchema.safeParse(response.data);
    if (response.status !== 202 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    emit({ phase: "challenge", auth: null, challenge: parsed.data });
    return parsed.data;
  }
  async function performLogout() {
    if (disposed) throw new Error("Session controller has been disposed");
    const token = state.auth?.session.csrfToken;
    const actor = state.auth?.user;
    // A peer must finish an already-running GET/CSRF rotation before we refresh
    // and revoke. Broadcasting here would abort that request prematurely.
    clear("anonymous", version !== "v1");
    const started = generation;
    try {
      return await withLifecycle(async () => {
        assertCurrent(started);
        let csrfToken = token;
        if (version === "v1") {
          if (!actor)
            throw new Error("An authenticated logout context is required");
          const refreshed = await client.request("/auth/session");
          assertCurrent(started);
          const parsed = sessionSchema.safeParse(refreshed.data);
          if (refreshed.status !== 200 || !parsed.success)
            throw new ApiError("INVALID_RESPONSE", refreshed);
          if (
            parsed.data.user.userId !== actor.userId ||
            parsed.data.user.userType !== actor.userType
          )
            throw new DOMException(
              "Server session actor changed",
              "InvalidStateError",
            );
          // Never restore authentication/cache just to obtain a fresh token.
          csrfToken = parsed.data.session.csrfToken;
        }
        const response = await client.request("/auth/logout", {
          method: "POST",
          csrfToken,
        });
        assertCurrent(started);
        if (response.status !== 204)
          throw new ApiError("INVALID_RESPONSE", response);
        config.sync?.publish();
        return { serverConfirmed: true as const };
      });
    } catch (error) {
      // No stale completion can clear a later user's session.
      assertCurrent(started);
      if (version === "v1") config.sync?.publish();
      return { serverConfirmed: false as const, error };
    }
  }
  let pendingLogout: ReturnType<typeof performLogout> | undefined;
  let pendingLogoutGeneration = -1;
  function logout() {
    if (version !== "v1") return performLogout();
    if (!pendingLogout || pendingLogoutGeneration !== generation) {
      const pending = performLogout().finally(() => {
        if (pendingLogout === pending) pendingLogout = undefined;
      });
      pendingLogout = pending;
      pendingLogoutGeneration = generation;
    }
    return pendingLogout;
  }
  return {
    client,
    login,
    loginWithDevice,
    verifyOtp,
    resendChallenge,
    restartLogin: () => {
      if (!disposed) clear("anonymous");
    },
    bootstrap,
    logout,
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe?.();
      clear("anonymous");
      client.dispose();
      config.sync?.close();
      listeners.clear();
    },
  };
}

/** BE v1.1.0 session: DB_SESSION/Path=/ is managed by the browser and BE. */
export function createV1Session(config: SessionConfig) {
  return createSession(config, "v1");
}

/** FE/mock v2 remains a separate draft contract and explicit preview. */
export function createV2Session(config: SessionConfig) {
  return createSession(config, "v2");
}
