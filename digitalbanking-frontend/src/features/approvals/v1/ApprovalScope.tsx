import { Button } from "antd";
import {
  FileTextOutlined,
  CheckSquareOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { decisionBlockReason, type Actor, type ApprovalRow } from "./model";
import styles from "./ApprovalScope.module.css";

export type Scope = "mine" | "review" | "all";

export function scopeFilters(scope: Scope, actor: Actor) {
  if (scope === "mine") return { makerId: actor.userId };
  if (scope === "review") return { status: "PENDING" as const };
  return {};
}

export function inScope(scope: Scope, actor: Actor, row: ApprovalRow) {
  if (scope === "mine") return row.maker.userId === actor.userId;
  if (scope === "review") return !decisionBlockReason(actor, row);
  return true;
}

export function ApprovalScope({
  actor,
  scope,
  onChange,
  disabled,
}: {
  actor: Actor;
  scope: Scope;
  onChange: (scope: Scope) => void;
  disabled?: boolean;
}) {
  const options = [
    {
      key: "mine",
      label: "Đề xuất của tôi",
      icon: <FileTextOutlined aria-hidden />,
    },
    {
      key: "review",
      label: "Yêu cầu có thể duyệt",
      icon: <CheckSquareOutlined aria-hidden />,
    },
    {
      key: "all",
      label: "Tất cả yêu cầu",
      icon: <UnorderedListOutlined aria-hidden />,
    },
  ] as const;
  return (
    <div className={styles.scope}>
      <div className={styles.options} role="group" aria-label="Phạm vi yêu cầu">
        {options.map(({ key, label, icon }) =>
          key === "review" && !actor.privileges.includes("CHECKER") ? null : (
            <Button
              key={key}
              aria-pressed={scope === key}
              type={scope === key ? "primary" : "default"}
              disabled={disabled}
              icon={icon}
              onClick={() => onChange(key)}
            >
              {label}
            </Button>
          ),
        )}
      </div>
      <p>
        {scope === "mine"
          ? "Theo dõi đề xuất bạn đã tạo. Người khác sẽ thực hiện phê duyệt."
          : scope === "review"
            ? "Các yêu cầu đang chờ người duyệt độc lập trên trang này. Mở chi tiết để kiểm tra trước khi quyết định."
            : "Xem các yêu cầu và lịch sử xử lý trong phạm vi của bạn."}
      </p>
    </div>
  );
}
