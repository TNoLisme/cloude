import { expect, it, vi } from "vitest";
import {
  createTransferRecoveryGate,
  RecoveryBlocked,
  RecoveryUnavailable,
  TRANSFER_REVIEW_FLAG,
  type Exclusive,
} from "./transfer-recovery";
const ref = "TXN20261128ABCDEFGH";
function setup(storage = new Map<string, string>()) {
  const port = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
  let busy = false;
  const exclusive: Exclusive = async (operation) => {
    if (busy) throw new RecoveryBlocked();
    busy = true;
    try {
      return await operation();
    } finally {
      busy = false;
    }
  };
  const create = () =>
    createTransferRecoveryGate({ storage: () => port, exclusive });
  return { storage, port, create, gate: create() };
}
it("persists only a warning before sending, keeps it on unknown, and blocks a fresh attempt after reload", async () => {
  const { storage, gate, create } = setup();
  await expect(
    gate.runSubmission(async () => {
      expect([...storage.entries()]).toEqual([[TRANSFER_REVIEW_FLAG, "1"]]);
      throw new Error("Unknown");
    }),
  ).rejects.toThrow("Unknown");
  const next = create();
  expect(next.read()).toBe("review-required");
  expect(next.currentReference()).toBeUndefined();
  const submit = vi.fn();
  await expect(next.runSubmission(submit)).rejects.toBeInstanceOf(
    RecoveryBlocked,
  );
  expect(submit).not.toHaveBeenCalled();
});
it("does not send on storage failure, silent write failure, or missing cross-tab lock", async () => {
  const operation = vi.fn();
  const broken = createTransferRecoveryGate({
    storage: () => {
      throw Error("blocked");
    },
    exclusive: async (run) => run(),
  });
  expect(broken.read()).toBe("unavailable");
  await expect(broken.runSubmission(operation)).rejects.toBeInstanceOf(
    RecoveryUnavailable,
  );
  const { port } = setup();
  const silent = createTransferRecoveryGate({
    storage: () => ({ ...port, setItem: () => undefined }),
    exclusive: async (run) => run(),
  });
  await expect(silent.runSubmission(operation)).rejects.toBeInstanceOf(
    RecoveryUnavailable,
  );
  const lock = createTransferRecoveryGate({
    storage: () => port,
    exclusive: async () => {
      throw new RecoveryUnavailable();
    },
  });
  await expect(lock.runSubmission(operation)).rejects.toBeInstanceOf(
    RecoveryUnavailable,
  );
  expect(operation).not.toHaveBeenCalled();
});
it("serializes tabs and acknowledgement while a submission is still running", async () => {
  const { gate, create } = setup();
  const other = create();
  let release!: () => void;
  const task = gate.runSubmission(async () => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
  });
  await expect(other.acknowledgeReconciledOutcome()).rejects.toBeInstanceOf(
    RecoveryBlocked,
  );
  await expect(other.runSubmission(vi.fn())).rejects.toBeInstanceOf(
    RecoveryBlocked,
  );
  release();
  await task;
  expect(gate.read()).toBe("review-required");
});
it("clears automatically only for the authoritative terminal reference of the live attempt", async () => {
  const { gate, create } = setup();
  await gate.runSubmission(async (attempt) => {
    attempt.observeReference(ref);
  });
  gate.confirmKnownOutcome({ reference: ref, status: "PENDING" });
  gate.confirmKnownOutcome({
    reference: "TXN20261128ZZZZZZZZ",
    status: "COMPLETED",
  });
  expect(gate.read()).toBe("review-required");
  const reloaded = create();
  reloaded.confirmKnownOutcome({ reference: ref, status: "COMPLETED" });
  expect(reloaded.read()).toBe("review-required");
  gate.confirmKnownOutcome({ reference: ref, status: "FAILED" });
  expect(gate.read()).toBe("clear");
});
it("session invalidation discards reference and rejects late bindings without erasing the warning", async () => {
  const { gate } = setup();
  let observe!: (reference: string) => void;
  await gate.runSubmission(async (attempt) => {
    observe = attempt.observeReference;
    attempt.observeReference(ref);
  });
  gate.detachSession();
  observe(ref);
  expect(gate.currentReference()).toBeUndefined();
  expect(gate.read()).toBe("review-required");
  gate.confirmKnownOutcome({ reference: ref, status: "COMPLETED" });
  expect(gate.read()).toBe("review-required");
  await gate.acknowledgeReconciledOutcome();
  expect(gate.read()).toBe("clear");
});
it("does not replace the reference of an existing attempt", async () => {
  const { gate } = setup();
  await gate.runSubmission(async (attempt) => {
    attempt.observeReference(ref);
    expect(() => attempt.observeReference("TXN20261128ZZZZZZZZ")).toThrow(
      "Attempt reference changed",
    );
  });
});

it("retains the warning if clearing storage silently fails after a known terminal result", async () => {
  const { port } = setup();
  const gate = createTransferRecoveryGate({
    storage: () => ({ ...port, removeItem: () => undefined }),
    exclusive: async (operation) => operation(),
  });
  await gate.runSubmission(async (attempt) => {
    attempt.observeReference(ref);
  });
  expect(() =>
    gate.confirmKnownOutcome({ reference: ref, status: "COMPLETED" }),
  ).toThrow(RecoveryUnavailable);
  expect(gate.read()).toBe("review-required");
});
