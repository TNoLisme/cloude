import type { components } from "../api/generated/openapi";

export type Money = components["schemas"]["Money"];

// digital-banking-v1.yaml: Money (NUMERIC(19,2), nonnegative).
const moneyPattern = /^(0|[1-9][0-9]{0,16})\.[0-9]{2}$/;
const maximumMinorUnits = 10n ** 19n - 1n;
const integerFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 0,
});

export function isMoney(value: unknown): value is Money {
  return typeof value === "string" && moneyPattern.exec(value)?.[0] === value;
}

export function moneyToMinorUnits(value: unknown): bigint {
  if (!isMoney(value)) throw new TypeError("Invalid Money format");
  const [whole, fraction] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction);
}

export function minorUnitsToMoney(value: bigint): Money {
  if (typeof value !== "bigint")
    throw new TypeError("Minor units must be bigint");
  if (value < 0n || value > maximumMinorUnits)
    throw new RangeError("Money exceeds contract precision");
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

export function formatMoney(value: Money): string {
  return formatMinorUnits(moneyToMinorUnits(value));
}

// Display an aggregate without limiting it to one API Money field's precision.
export function formatMinorUnits(minor: bigint): string {
  if (typeof minor !== "bigint" || minor < 0n)
    throw new TypeError("Invalid minor units");
  const integer = integerFormatter.format(minor / 100n);
  const fraction = String(minor % 100n).padStart(2, "0");
  return `${integer}${minor % 100n ? `,${fraction}` : ""} ₫`;
}

// UI accepts whole VND; requests retain the canonical decimal-string contract.
export function wholeVndToMoney(value: string): Money | undefined {
  if (!/^[0-9]+$/.test(value)) return undefined;
  const canonical = value.replace(/^0+(?=\d)/, "");
  const result = `${canonical}.00`;
  return isMoney(result) ? result : undefined;
}

export function moneyToWholeVndInput(value: string): string {
  return isMoney(value) && value.endsWith(".00") ? value.slice(0, -3) : value;
}
