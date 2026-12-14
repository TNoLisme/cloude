type Account = { accountNumberMasked: string; accountNumber?: string };
// An older response may contain only the server mask. Never reconstruct it.
export function ownerNumber(
  account: Account,
  visible: boolean,
  ordinal?: number,
) {
  if (visible) return account.accountNumber ?? account.accountNumberMasked;
  return ordinal ? "TK " + ordinal + " · •••• •••• ••••" : "•••• •••• ••••";
}
