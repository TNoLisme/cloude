import { expect, it, vi } from "vitest";
import { createApiClient } from "../../../shared/api/client";
import { exportAudit } from "./audit-export";

const input = {
  reference: "TXN538482496MK35UJPYC5V",
  format: "JSONL" as const,
  maxRows: 17,
  signal: new AbortController().signal,
};

it("exports correlation, actor, action and UTC window without pagination", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response("", {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": 'attachment; filename="audit-fixture.jsonl"',
      },
    }),
  );
  const filters = {
    correlationId: "fixture-correlation",
    actorUserId: "123",
    action: "TRANSFER_COMPLETED",
    from: "2026-12-04T00:00:00.000Z",
    to: "2026-12-05T00:00:00.000Z",
  };
  await exportAudit(createApiClient({ baseUrl: "/api/v1", fetch: fetcher }), {
    ...input,
    filters,
  });
  const url = new URL(
    String(fetcher.mock.calls[0][0]),
    "http://example.invalid",
  );
  expect(Object.fromEntries(url.searchParams)).toEqual({
    format: input.format,
    maxRows: String(input.maxRows),
    reference: input.reference,
    ...filters,
  });
});

it("reads an authorized attachment as binary with the applied filters and no pagination", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
    new Response('{"auditId":"42"}\n', {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="audit-20261129-010101.jsonl"',
      },
    }),
  );
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  const { blob, filename } = await exportAudit(client, input);
  expect(filename).toBe("audit-20261129-010101.jsonl");
  expect(await blob.text()).toBe('{"auditId":"42"}\n');
  const [url, request] = fetcher.mock.calls[0];
  expect(url).toBe(
    `/api/v1/audit/export?format=JSONL&maxRows=17&reference=${input.reference}`,
  );
  expect(request).toMatchObject({
    credentials: "include",
    cache: "no-store",
    method: "GET",
  });
});

it.each([
  ["text/html", 'attachment; filename="audit-fixture.jsonl"'],
  ["application/x-ndjson", 'inline; filename="audit-fixture.jsonl"'],
  ["application/x-ndjson", 'attachment; filename="../audit-fixture.jsonl"'],
  ["application/x-ndjson", 'attachment; filename="audit-fixture.csv"'],
])(
  "rejects unsafe export metadata (%s, %s)",
  async (contentType, disposition) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response("fixture", {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": disposition,
        },
      }),
    );
    const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
    await expect(exportAudit(client, input)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  },
);

it("cancels a streaming export after the session is invalidated", async () => {
  const fetcher = vi.fn<typeof fetch>(async (_url, options) => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        options?.signal?.addEventListener(
          "abort",
          () => controller.error(new DOMException("Cancelled", "AbortError")),
          { once: true },
        );
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": 'attachment; filename="audit-fixture.jsonl"',
      },
    });
  });
  const client = createApiClient({ baseUrl: "/api/v1", fetch: fetcher });
  const pending = exportAudit(client, input);
  await Promise.resolve();
  client.invalidate();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});
