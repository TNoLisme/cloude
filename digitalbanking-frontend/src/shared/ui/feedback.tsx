import { useEffect, useState } from "react";

export function FieldFeedback({
  id,
  error,
  hint,
}: {
  id: string;
  error?: string;
  hint?: string;
}) {
  return (
    <p
      id={id}
      className="field-feedback"
      data-error={!!error}
      role={error ? "alert" : undefined}
    >
      {error || hint}
    </p>
  );
}

/** The visible seconds are deliberately outside the live status region. */
export function CooldownNotice({ seconds }: { seconds: number }) {
  const waiting = seconds > 0;
  const [hasWaited, setHasWaited] = useState(false);
  useEffect(() => {
    if (waiting) setHasWaited(true);
  }, [waiting]);
  return (
    <>
      <p role="status" className="small">
        {waiting
          ? "Vui lòng chờ trước khi thử lại."
          : hasWaited
            ? "Bạn có thể thử lại."
            : ""}
      </p>
      {waiting && <p aria-live="off">Có thể thử lại sau {seconds} giây.</p>}
    </>
  );
}
