export const TRANSFER_REVIEW_FLAG = "db.transfer-review-required.v1";
export type RecoveryState = "clear" | "review-required" | "unavailable";
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type Exclusive = <T>(operation: () => Promise<T>) => Promise<T>;

export class RecoveryBlocked extends Error {
  constructor() {
    super("Cần đối chiếu kết quả trước khi tạo yêu cầu mới.");
  }
}
export class RecoveryUnavailable extends Error {
  constructor() {
    super(
      "Không thể bảo đảm lưu trạng thái kiểm tra. Vui lòng giữ trang và thử lại.",
    );
  }
}

/** Only a generic warning survives reload. Identity, reference, key and payload never enter storage. */
export function createTransferRecoveryGate(config: {
  storage: () => StoragePort;
  exclusive: Exclusive;
  subscribeExternal?: (listener: () => void) => () => void;
}) {
  const listeners = new Set<() => void>();
  let liveReference: string | undefined;
  let generation = 0;
  const emit = () => {
    for (const listener of listeners) listener();
  };
  function read(): RecoveryState {
    try {
      return config.storage().getItem(TRANSFER_REVIEW_FLAG) === null
        ? "clear"
        : "review-required";
    } catch {
      return "unavailable";
    }
  }
  function setFlag() {
    try {
      const storage = config.storage();
      storage.setItem(TRANSFER_REVIEW_FLAG, "1");
      if (storage.getItem(TRANSFER_REVIEW_FLAG) !== "1")
        throw new RecoveryUnavailable();
    } catch {
      throw new RecoveryUnavailable();
    }
    emit();
  }
  function clearFlag() {
    try {
      const storage = config.storage();
      storage.removeItem(TRANSFER_REVIEW_FLAG);
      if (storage.getItem(TRANSFER_REVIEW_FLAG) !== null)
        throw new RecoveryUnavailable();
    } catch {
      throw new RecoveryUnavailable();
    }
    liveReference = undefined;
    generation++;
    emit();
  }
  return {
    read,
    subscribe(listener: () => void) {
      listeners.add(listener);
      const unsubscribe = config.subscribeExternal?.(() => {
        liveReference = undefined;
        generation++;
        listener();
      });
      return () => {
        listeners.delete(listener);
        unsubscribe?.();
      };
    },
    currentReference: () => liveReference,
    detachSession() {
      generation++;
      liveReference = undefined;
      emit();
    },
    /** GAP-08 must wrap its logical mutation/step-up callback here before any network write. */
    async runSubmission<T>(
      operation: (attempt: {
        observeReference(reference: string): void;
        confirmNoCreation(): void;
      }) => Promise<T>,
    ): Promise<T> {
      return config.exclusive(async () => {
        if (read() === "unavailable") throw new RecoveryUnavailable();
        if (read() !== "clear") throw new RecoveryBlocked();
        liveReference = undefined;
        const attemptGeneration = ++generation;
        setFlag();
        return operation({
          confirmNoCreation() {
            // Only call for an authoritative pre-T1 rejection/cancel, never after an ambiguous send.
            if (generation === attemptGeneration && !liveReference) clearFlag();
          },
          observeReference(reference) {
            if (generation !== attemptGeneration) return;
            if (read() !== "review-required") return;
            if (!/^TXN[0-9]{8}[A-Z0-9]{8,20}$/.test(reference))
              throw new TypeError("Invalid transfer reference");
            if (liveReference && liveReference !== reference)
              throw new TypeError("Attempt reference changed");
            liveReference = reference;
            emit();
          },
        });
      });
    },
    /** Caller must supply a validated authoritative GET/receipt. Never bind arbitrary user input. */
    confirmKnownOutcome(value: { reference: string; status: string }) {
      if (
        read() === "review-required" &&
        liveReference &&
        value.reference === liveReference &&
        (value.status === "COMPLETED" || value.status === "FAILED")
      )
        clearFlag();
    },
    /** User declaration after history/operations reconciliation; never a financial/server confirmation. */
    async acknowledgeReconciledOutcome() {
      return config.exclusive(async () => {
        if (read() === "unavailable") throw new RecoveryUnavailable();
        clearFlag();
      });
    },
  };
}
export type TransferRecoveryGate = ReturnType<
  typeof createTransferRecoveryGate
>;
const browserExclusive: Exclusive = async (operation) => {
  if (typeof navigator === "undefined" || !navigator.locks)
    throw new RecoveryUnavailable();
  return navigator.locks.request(
    "db-transfer-recovery-v1",
    { mode: "exclusive", ifAvailable: true },
    async (lock) => {
      if (!lock) throw new RecoveryBlocked();
      return operation();
    },
  );
};
export const transferRecovery = createTransferRecoveryGate({
  storage: () => window.localStorage,
  exclusive: browserExclusive,
  subscribeExternal(listener) {
    const changed = (event: StorageEvent) => {
      if (event.key === TRANSFER_REVIEW_FLAG || event.key === null) listener();
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  },
});
