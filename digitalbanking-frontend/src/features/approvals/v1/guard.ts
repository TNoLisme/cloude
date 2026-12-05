export interface ApprovalGuard {
  claim(): Promise<void>;
  clear(): Promise<void>;
  acknowledge(): Promise<void>;
  dispose(): void;
}
export const approvalGuardKey = "digitalbanking-admin-reconcile-v1";
/** Only a constant marker crosses tabs/reload. Hold the lock through the intent. */
export function browserApprovalGuard(): ApprovalGuard {
  let release: (() => void) | undefined;
  let disposed = false,
    claiming = false;
  const lockName = "digitalbanking-admin-intent-v1";
  const supported = () => {
    if (typeof navigator === "undefined" || !navigator.locks?.request)
      throw new Error("Web Locks required");
  };
  return {
    async claim() {
      supported();
      if (disposed || claiming) throw new Error("Disposed or claiming");
      if (release) return;
      claiming = true;
      try {
        await new Promise<void>((resolve, reject) => {
          void navigator.locks
            .request(lockName, { ifAvailable: true }, async (lock) => {
              if (!lock || disposed || localStorage.getItem(approvalGuardKey))
                throw new Error("Reconcile or active tab required");
              localStorage.setItem(approvalGuardKey, "pending");
              await new Promise<void>((done) => {
                release = done;
                resolve();
              });
            })
            .catch(reject);
        });
      } finally {
        claiming = false;
      }
    },
    async clear() {
      if (!release) return;
      localStorage.removeItem(approvalGuardKey);
      release();
      release = undefined;
    },
    async acknowledge() {
      supported();
      if (release) {
        localStorage.removeItem(approvalGuardKey);
        release();
        release = undefined;
      } else
        await navigator.locks.request(
          lockName,
          { ifAvailable: true },
          (lock) => {
            if (!lock) throw new Error("Another tab active");
            localStorage.removeItem(approvalGuardKey);
          },
        );
    },
    dispose() {
      disposed = true;
      release?.();
      release = undefined;
    },
  };
}
