export type CoordinateSession = <T>(action: () => Promise<T>) => Promise<T>;

/** Same-origin lifecycle ordering only. No credentials or metadata cross tabs. */
export function browserSessionCoordinator(): CoordinateSession | undefined {
  if (typeof navigator === "undefined" || !navigator.locks?.request) return;
  return (action) =>
    navigator.locks.request(
      "digitalbanking-session-v1",
      { mode: "exclusive" },
      action,
    );
}
