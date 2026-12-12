import { roleNames } from "../../../shared/lib/staff-labels";
import { Alert, Button, Select, Space } from "antd";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ApiError, type ApiClient } from "../../../shared/api/client";
import { isApiId } from "../../../shared/lib/id";
import { roleCodes } from "./model";

const staffPageSchema = z.object({
  items: z
    .array(
      z.object({
        userId: z.string().refine(isApiId),
        roleCodes: z.array(z.enum(roleCodes)),
        privilegeCodes: z.array(z.literal("CHECKER")),
      }),
    )
    .max(50),
  hasMore: z.boolean(),
  nextAfter: z.string().refine(isApiId).nullable(),
});

export function useStaffDirectory(
  client: ApiClient,
  actorId: string,
  after: string,
  enabled: boolean,
) {
  const directory = useQuery({
    queryKey: ["p2", actorId, "role-targets", after],
    queryFn: async ({ signal }) => {
      const response = await client.request("/admin/users", {
        signal,
        query: new URLSearchParams({ after, size: "20" }),
      });
      const parsed = staffPageSchema.safeParse(response.data);
      if (response.status !== 200 || !parsed.success)
        throw new ApiError("INVALID_RESPONSE", response);
      return parsed.data;
    },
    enabled,
    retry: false,
    gcTime: 0,
  });
  const rows = directory.isError ? [] : (directory.data?.items ?? []);
  const options = rows
    .filter(
      (row) => row.userId !== actorId && !row.roleCodes.includes("CUSTOMER"),
    )
    .map((row) => ({
      value: row.userId,
      label: `#${row.userId} · ${row.roleCodes.map((code) => roleNames[code]).join(", ")}`,
    }));
  return { directory, options };
}

export function StaffTargetPicker({
  directory,
  options,
  cursors,
  move,
  value,
  onChange,
  disabled,
}: ReturnType<typeof useStaffDirectory> & {
  cursors: string[];
  move: (page: string[]) => void;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const next = directory.data?.hasMore ? directory.data.nextAfter : null;
  const changePage = (page: string[]) => {
    onChange("");
    move(page);
  };
  return (
    <Space direction="vertical">
      <label htmlFor="role-target">Nhân viên đích</label>
      <Select
        id="role-target"
        aria-label="Nhân viên đích"
        virtual={false}
        value={
          options.some((option) => option.value === value) ? value : undefined
        }
        placeholder="Chọn nhân viên"
        disabled={disabled || directory.isError}
        loading={directory.isFetching}
        options={options}
        onChange={onChange}
      />
      {directory.isError ? (
        <Alert
          type="warning"
          message="Không thể đọc danh sách nhân viên theo quyền của phiên này."
          action={
            <Button
              onClick={() => {
                onChange("");
                void directory.refetch();
              }}
            >
              Tải lại
            </Button>
          }
        />
      ) : (
        <Space>
          <Button
            disabled={disabled || directory.isFetching || cursors.length < 2}
            onClick={() => changePage(cursors.slice(0, -1))}
          >
            Trang trước
          </Button>
          <Button
            disabled={
              disabled ||
              directory.isFetching ||
              !next ||
              cursors.includes(next)
            }
            onClick={() => next && changePage([...cursors, next])}
          >
            Trang sau
          </Button>
        </Space>
      )}
    </Space>
  );
}
