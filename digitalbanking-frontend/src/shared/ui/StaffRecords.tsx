import { Button } from "antd";
import { approvalStatuses, requestNames } from "../lib/staff-labels";
import { date } from "../../components/shared";

export function StatusLabel({
  code,
  children,
}: {
  code: string;
  children: string;
}) {
  return (
    <span className="staff-state" data-state={code}>
      {children}
    </span>
  );
}

export function ApprovalRowContent({
  item,
  userId,
}: {
  item: {
    approvalId: string;
    requestType: keyof typeof requestNames;
    status: keyof typeof approvalStatuses;
    createdAt: string;
    maker: { userId: string; displayName: string };
  };
  userId: string;
}) {
  return (
    <>
      <span className="staff-record-main">
        <strong>
          #{item.approvalId} · {requestNames[item.requestType]}
        </strong>
        <small>
          {item.maker.userId === userId
            ? "Bạn tạo"
            : "Người tạo · " + item.maker.displayName}{" "}
          · {date(item.createdAt)}
        </small>
      </span>
      <StatusLabel code={item.status}>
        {approvalStatuses[item.status]}
      </StatusLabel>
    </>
  );
}

export function StaffPager({
  page,
  last,
  onChange,
}: {
  page: number;
  last: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <div className="staff-pagination">
      <span>Trang {page + 1}</span>
      <Button disabled={!page} onClick={() => onChange(page - 1)}>
        Trước
      </Button>
      <Button disabled={last} onClick={() => onChange(page + 1)}>
        Sau
      </Button>
    </div>
  );
}
