import { config } from "zod";

// Avoid even Zod's caught eval probe under the deployed CSP.
config({ jitless: true });

const nonce = document.querySelector<HTMLMetaElement>(
  'meta[name="csp-nonce"]',
)?.content;

// The ingress replaces this placeholder for each HTML response. Dev mode has
// no nonce policy; never use the literal build placeholder as a trusted nonce.
export const styleCsp =
  nonce && nonce !== "__CSP_NONCE__" ? { nonce } : undefined;
