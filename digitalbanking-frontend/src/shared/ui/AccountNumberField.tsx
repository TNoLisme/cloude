import type { ReactNode } from "react";
import { AccountVisibilityButton } from "./AccountVisibilityButton";
import styles from "./AccountNumberField.module.css";

export function AccountNumberField({
  children,
  visible,
  onChange,
  subject,
  canReveal,
}: {
  children: ReactNode;
  visible: boolean;
  onChange: (value: boolean) => void;
  subject?: string;
  canReveal: boolean;
}) {
  return (
    <div className={styles.row}>
      {children}
      {canReveal && (
        <AccountVisibilityButton
          visible={visible}
          onChange={onChange}
          subject={subject}
        />
      )}
    </div>
  );
}
