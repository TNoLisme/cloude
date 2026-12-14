import { ArrowLeftOutlined } from "@ant-design/icons";
import { Button, type ButtonProps } from "antd";
import { Link, type LinkProps } from "react-router-dom";
import styles from "./BackAction.module.css";

export function BackButton({
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <Button
      {...props}
      className={`${styles.back} ${className}`}
      icon={<ArrowLeftOutlined aria-hidden="true" />}
    >
      {children}
    </Button>
  );
}

export function BackLink({ className = "", children, ...props }: LinkProps) {
  return (
    <Link {...props} className={`${styles.back} ${className}`}>
      <ArrowLeftOutlined aria-hidden="true" />
      <span>{children}</span>
    </Link>
  );
}
