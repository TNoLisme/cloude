import { forwardRef, useState, type InputHTMLAttributes } from "react";
import styles from "./OtpChallenge.module.css";

// One real input preserves paste, autofill, selection and screen-reader behavior.
export const OtpCodeInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { value: string }
>(function OtpCodeInput({ value, onChange, onSelect, ...props }, ref) {
  const [caret, setCaret] = useState(0);
  const count = value.length > 6 ? 8 : 6;
  const active = Math.min(caret, value.length, count - 1);
  return (
    <div className={styles.code}>
      <input
        {...props}
        ref={ref}
        value={value}
        className={styles.codeInput}
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={8}
        onChange={(event) => {
          onChange?.(event);
          setCaret(
            event.currentTarget.selectionStart ??
              event.currentTarget.value.length,
          );
        }}
        onSelect={(event) => {
          onSelect?.(event);
          setCaret(event.currentTarget.selectionStart ?? 0);
        }}
      />
      <div className={styles.slots} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <span
            key={index}
            className={styles.slot}
            data-active={index === active}
          >
            {value[index] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
});
