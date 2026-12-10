import { z } from "zod";
const hintKey = "db.trusted-credential.v1";
export const deviceRefSchema = z.string().uuid();
export function deviceHint() {
  try {
    const value = localStorage.getItem(hintKey);
    return deviceRefSchema.safeParse(value).success ? value : null;
  } catch {
    return null;
  }
}
export function rememberDevice(ref: string) {
  try {
    localStorage.setItem(hintKey, deviceRefSchema.parse(ref));
  } catch {
    /* Public hint is optional. */
  }
}
export function forgetDevice(ref: string) {
  if (deviceHint() === ref) {
    try {
      localStorage.removeItem(hintKey);
    } catch {
      /* Optional browser storage. */
    }
  }
}
export function nativeAvailable() {
  return typeof PublicKeyCredential !== "undefined" && !!navigator.credentials;
}
const binary = z
  .string()
  .min(1)
  .max(32768)
  .regex(/^[A-Za-z0-9_-]+$/);
function decode(value: string): ArrayBuffer {
  const raw = atob(binary.parse(value).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
}
function encode(value: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(value)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}
const descriptor = z.object({ type: z.literal("public-key"), id: binary });
const creation = z.object({
  publicKey: z.object({
    challenge: binary,
    rp: z.object({ id: z.string().min(1), name: z.string().min(1) }),
    user: z.object({
      id: binary,
      name: z.string().min(1),
      displayName: z.string().min(1),
    }),
    pubKeyCredParams: z
      .array(z.object({ type: z.literal("public-key"), alg: z.number().int() }))
      .min(1),
    excludeCredentials: z.array(descriptor).optional(),
    timeout: z.number().positive().max(120000).optional(),
    authenticatorSelection: z
      .object({
        userVerification: z.literal("required"),
        residentKey: z
          .enum(["preferred", "required", "discouraged"])
          .optional(),
      })
      .passthrough(),
    attestation: z.literal("none").optional(),
  }),
});
export async function createCredential(
  optionsJson: string,
  signal: AbortSignal,
) {
  const { publicKey: o } = creation.parse(JSON.parse(optionsJson));
  const credential = await navigator.credentials.create({
    signal,
    publicKey: {
      ...o,
      challenge: decode(o.challenge),
      user: { ...o.user, id: decode(o.user.id) },
      excludeCredentials: o.excludeCredentials?.map((c) => ({
        ...c,
        id: decode(c.id),
      })),
    },
  });
  if (
    !(credential instanceof PublicKeyCredential) ||
    !(credential.response instanceof AuthenticatorAttestationResponse)
  )
    throw new Error("WEBAUTHN_CANCELLED");
  return JSON.stringify({
    id: credential.id,
    rawId: encode(credential.rawId),
    type: credential.type,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: encode(credential.response.clientDataJSON),
      attestationObject: encode(credential.response.attestationObject),
    },
  });
}
export const assertionChallengeSchema = z.object({
  challenge: z.object({
    challengeId: z.string().uuid(),
    fidoRequestOptions: z.object({
      challenge: binary,
      rpId: z.string().min(1),
      allowCredentials: z.array(descriptor).min(1),
      timeout: z.number().positive().max(120000),
      userVerification: z.literal("required"),
    }),
  }),
});
export async function assertCredential(
  challenge: unknown,
  signal: AbortSignal,
) {
  const c = assertionChallengeSchema.parse(challenge).challenge;
  const o = c.fidoRequestOptions;
  const credential = await navigator.credentials.get({
    signal,
    publicKey: {
      ...o,
      challenge: decode(o.challenge),
      allowCredentials: o.allowCredentials.map((d) => ({
        ...d,
        id: decode(d.id),
      })),
    },
  });
  if (
    !(credential instanceof PublicKeyCredential) ||
    !(credential.response instanceof AuthenticatorAssertionResponse)
  )
    throw new Error("WEBAUTHN_CANCELLED");
  const response = credential.response;
  return {
    challengeId: c.challengeId,
    fido: {
      credentialId: credential.id,
      clientDataJSON: encode(response.clientDataJSON),
      authenticatorData: encode(response.authenticatorData),
      signature: encode(response.signature),
      ...(response.userHandle
        ? { userHandle: encode(response.userHandle) }
        : {}),
    },
  };
}
