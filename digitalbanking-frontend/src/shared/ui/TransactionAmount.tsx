import { formatMoney } from "../lib/money";
import styles from "./TransactionAmount.module.css";

/** Direction is supplied by the API, relative to the current customer/account. */
export function TransactionAmount({
  amount,
  direction,
  className = "",
}: {
  amount: string;
  direction?: string;
  className?: string;
}) {
  const flow =
    direction === "CREDIT" ? "in" : direction === "DEBIT" ? "out" : "neutral";
  return (
    <span className={`${styles.amount} ${className}`} data-flow={flow}>
      {flow === "in" ? "+" : flow === "out" ? "−" : ""}
      {formatMoney(amount)}
    </span>
  );
}
