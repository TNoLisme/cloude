import "../../../test/setup-dom";
import { expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { createApiClient } from "../../../shared/api/client";
import { M5TransferPage } from "./M5TransferPage";

vi.mock("antd", () => ({
  Alert: ({
    message,
    description,
  }: {
    message: string;
    description?: React.ReactNode;
  }) => (
    <div>
      {message}
      {description}
    </div>
  ),
  Button: ({
    children,
    "aria-label": label,
    onClick,
    disabled,
  }: React.PropsWithChildren<{
    "aria-label"?: string;
    onClick?: () => void;
    disabled?: boolean;
  }>) => (
    <button aria-label={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Descriptions: ({
    items,
  }: {
    items: { key: string; children: React.ReactNode }[];
  }) => (
    <div>
      {items.map((item) => (
        <div key={item.key}>{item.children}</div>
      ))}
    </div>
  ),
  Form: {
    Item: ({
      children,
      label,
      htmlFor,
    }: React.PropsWithChildren<{ label: string; htmlFor: string }>) => (
      <div>
        <label htmlFor={htmlFor}>{label}</label>
        {children}
      </div>
    ),
  },
  Input: Object.assign(
    (props: React.InputHTMLAttributes<HTMLInputElement>) => (
      <input {...props} />
    ),
    {
      TextArea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
        <textarea {...props} />
      ),
    },
  ),
  Select: ({
    id,
    value,
    onChange,
    options,
    disabled,
  }: {
    id?: string;
    value?: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
    disabled?: boolean;
  }) => (
    <select
      id={id}
      value={value ?? ""}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Chọn</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("../../../components/shared", () => ({
  date: (value: string) => value,
  Heading: ({ title }: { title: string }) => <h1>{title}</h1>,
  Panel: ({ title, children }: React.PropsWithChildren<{ title: string }>) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  ),
}));
vi.mock("./RecipientResolvePanel", () => ({
  RecipientResolvePanel: () => null,
}));

export async function openTransferReview(
  fetcher: typeof fetch,
  checkNumbers = false,
) {
  const reader = {
    client: createApiClient({ baseUrl: "/api/v1", fetch: fetcher }),
    accounts: async () => ({
      items: ["3001", "3002", "3003"].map((accountId) => ({
        accountId,
        status: "ACTIVE",
        currency: "VND",
        availableBalance: "999999.00",
        accountNumberMasked: accountId,
        accountNumber: "00000000" + accountId,
      })),
    }),
    invalidate: vi.fn(),
  };
  const limits = {
    get: async () => ({
      effectivePerTransactionLimit: "999999.00",
      effectiveRemainingDaily: "999999.00",
    }),
    invalidate: vi.fn(),
  };
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <M5TransferPage
          reader={reader as never}
          limits={limits as never}
          csrfToken="fixture"
          userId="user"
        />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(
      screen
        .getByLabelText("Tài khoản nguồn")
        .querySelector('option[value="3001"]'),
    ).toBeTruthy(),
  );
  fireEvent.change(screen.getByLabelText("Tài khoản nguồn"), {
    target: { value: "3001" },
  });
  fireEvent.change(screen.getByLabelText("Hình thức chuyển"), {
    target: { value: "own" },
  });
  fireEvent.change(screen.getByLabelText("Tài khoản nhận"), {
    target: { value: "3002" },
  });
  if (checkNumbers) {
    expect(document.body.textContent).not.toContain("00000000300");
    fireEvent.click(screen.getByLabelText("Hiện số tài khoản nguồn"));
    expect(screen.getByLabelText("Tài khoản nguồn").textContent).toContain(
      "000000003001",
    );
    expect(screen.getByLabelText("Tài khoản nhận").textContent).not.toContain(
      "000000003002",
    );
    fireEvent.click(screen.getByLabelText("Hiện số tài khoản nhận"));
    expect(screen.getByLabelText("Tài khoản nhận").textContent).toContain(
      "000000003002",
    );
  }
  fireEvent.change(screen.getByLabelText("Số tiền (VND)"), {
    target: { value: "6000" },
  });
  await waitFor(() =>
    expect((screen.getByText("Tiếp tục") as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByText("Tiếp tục"));
}
