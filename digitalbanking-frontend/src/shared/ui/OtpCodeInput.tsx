import { forwardRef, useState, type InputHTMLAttributes } from "react";
import styles from "./OtpChallenge.module.css";

// One real input preserves paste, autofill, selection and screen-reader behavior.
export const OtpCodeInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & {
    value: string;
    variant?: "otp" | "pin";
  }
>(function OtpCodeInput(
  { value, variant = "otp", onChange, onSelect, ...props },
  ref,
) {
  const [caret, setCaret] = useState(0);
  const isPin = variant === "pin";
  const count = !isPin && value.length > 6 ? 8 : 6;
  const display = isPin ? "•".repeat(value.length) : value;
  const active = Math.min(caret, value.length, count - 1);
  return (
    <div className={styles.code}>
      <input
        {...props}
        ref={ref}
        value={value}
        className={styles.codeInput}
        type={isPin ? "password" : "text"}
        autoComplete={isPin ? "off" : "one-time-code"}
        inputMode="numeric"
        maxLength={isPin ? 6 : 8}
        onChange={(event) => {
          if (isPin && !/^[0-9]{0,6}$/.test(event.currentTarget.value)) return;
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
            {display[index] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
});
