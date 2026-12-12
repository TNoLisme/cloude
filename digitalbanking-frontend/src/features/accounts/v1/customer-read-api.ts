import { z } from "zod";
import {
  ApiError,
  createApiClient,
  type ApiClient,
} from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { isMoney } from "../../../shared/lib/money";

const id = z.string().refine(isApiId);
const instant = z.iso.datetime({ offset: true });
const account = z.object({
  accountId: id,
  accountNumberMasked: z.string().regex(/^\*{4} \*{4} [0-9]{4}$/),
  accountNumberLast4: z.string().regex(/^[0-9]{4}$/),
  currency: z.literal("VND"),
  status: z.enum(["ACTIVE", "LOCKED", "CLOSED"]),
  availableBalance: z.string().refine(isMoney),
  ledgerBalance: z.string().refine(isMoney),
  asOf: instant,
});
const profile = z.object({
  customerId: id,
  userId: id,
  fullName: z.string(),
  phone: z.string().nullable().optional(),
  phoneMasked: z.string().nullable().optional(),
  emailMasked: z.string().nullable().optional(),
  status: z.string(),
  createdAt: instant,
  updatedAt: instant,
});
const detail = account.extend({
  owner: z.object({ customerId: id, status: z.string() }),
  createdAt: instant,
  updatedAt: instant,
});
// Accept absent fields during a staged rollout, while retaining masked staff schemas.
const ownerAccount = account.extend({
  accountNumber: z
    .string()
    .regex(/^[0-9]{6,20}$/)
    .optional(),
});
const ownerAccounts = z.object({ items: z.array(ownerAccount), asOf: instant });
const ownerDetail = detail.extend({
  accountNumber: z
    .string()
    .regex(/^[0-9]{6,20}$/)
    .optional(),
});

export function readAccountDetail(
  client: ApiClient,
  accountId: string,
  signal?: AbortSignal,
) {
  if (!isApiId(accountId)) throw new TypeError("Invalid account ID");
  return client
    .request(`/accounts/${accountId}`, { signal })
    .then((response) => {
      const parsed = ownerDetail.safeParse(response.data);
      if (
        response.status !== 200 ||
        !parsed.success ||
        parsed.data.accountId !== accountId
      )
        throw new ApiError("INVALID_RESPONSE", response);
      return parsed.data;
    });
}

// Read-only v1 contract adapter. The auth host owns session and cache lifetime.
export function createV1CustomerReadApi(config: {
  baseUrl: string;
  fetch?: typeof fetch;
  onSessionExpired?: () => void;
}) {
  const url = new URL(config.baseUrl, "http://relative-base.invalid");
  if (url.pathname.replace(/\/$/, "") !== "/api/v1" || url.search || url.hash)
    throw new TypeError("Customer reader requires the explicit /api/v1 base");
  const client = createApiClient(config);
  async function read<T>(
    path: string,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
  ) {
    const response = await client.request(path, { signal });
    const parsed = schema.safeParse(response.data);
    if (response.status !== 200 || !parsed.success)
      throw new ApiError("INVALID_RESPONSE", response);
    return parsed.data;
  }
  return {
    client,
    profile: (signal?: AbortSignal) => read("/customers/me", profile, signal),
    accounts: (signal?: AbortSignal) =>
      read("/accounts", ownerAccounts, signal),
    detail: (accountId: string, signal?: AbortSignal) =>
      readAccountDetail(client, accountId, signal),
    invalidate: client.invalidate,
    dispose: client.dispose,
  };
}

export type V1CustomerProfile = z.infer<typeof profile>;
export type V1AccountSummary = z.infer<typeof ownerAccount>;
export type V1AccountDetail = z.infer<typeof ownerDetail>;

export const v1AccountDetailSchema = detail;
