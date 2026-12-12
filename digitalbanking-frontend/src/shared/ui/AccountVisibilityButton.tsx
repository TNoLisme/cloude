import { Button } from "antd";
import { Icon } from "../../components/icons";

export function AccountVisibilityButton({
  visible,
  onChange,
  subject = "số tài khoản",
}: {
  visible: boolean;
  onChange: (visible: boolean) => void;
  subject?: string;
}) {
  const label = (visible ? "Ẩn " : "Hiện ") + subject;
  return (
    <Button
      type="text"
      htmlType="button"
      title={label}
      aria-label={label}
      aria-pressed={visible}
      onClick={() => onChange(!visible)}
      icon={<Icon name={visible ? "eyeOff" : "eye"} />}
    />
  );
}
