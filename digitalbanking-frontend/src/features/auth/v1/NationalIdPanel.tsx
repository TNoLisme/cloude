import { useEffect, useRef, useState } from "react";
import { Alert, Button, Input, Modal, Space, Spin, type InputRef } from "antd";
import { z } from "zod";
import {
  IdcardOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import styles from "./NationalIdPanel.module.css";
import type { AuthResponse } from "../../../shared/auth/contracts";
import { ApiError, type ApiClient } from "../../../shared/api/client";

const viewSchema = z
  .object({
    nationalIdMasked: z
      .string()
      .regex(/^\*{8}[0-9]{4}$/)
      .nullable(),
  })
  .strict();
type Props = { client: ApiClient; auth: AuthResponse };

// Own the session boundary here so even a caller without a React key cannot reuse another owner's state.
export function NationalIdPanel(props: Props) {
  return (
    <OwnedNationalId
      key={`${props.auth.user.userId}:${props.auth.session.absoluteExpiresAt}`}
      {...props}
    />
  );
}

function OwnedNationalId({ client, auth }: Props) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [masked, setMasked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const ticket = useRef(0);
  const active = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const input = useRef<InputRef>(null);
  useEffect(
    () => () => {
      ticket.current++;
      active.current?.abort();
    },
    [],
  );

  async function run(method: "GET" | "POST", replacement?: string) {
    if (pending.current) return;
    pending.current = true;
    const current = ++ticket.current;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await client.request("/customers/me/national-id", {
        method,
        signal: controller.signal,
        ...(method === "POST"
          ? {
              csrfToken: auth.session.csrfToken,
              body: { nationalId: replacement },
            }
          : {}),
      });
      const result = viewSchema.safeParse(response.data);
      if (response.status !== 200 || !result.success)
        throw new ApiError("INVALID_RESPONSE", response);
      if (current === ticket.current) {
        setMasked(result.data.nationalIdMasked);
        setSaved(method === "POST");
      }
    } catch (failure) {
      if (current === ticket.current && !controller.signal.aborted)
        setError(
          failure instanceof ApiError
            ? failure.code === "AUTH_REAUTH_REQUIRED"
              ? "Hãy đăng xuất, đăng nhập bằng mật khẩu và OTP rồi thực hiện lại thao tác này."
              : failure.message
            : "Chưa xác nhận được kết quả. Tải lại thông tin để kiểm tra.",
        );
    } finally {
      if (current === ticket.current) {
        pending.current = false;
        active.current = null;
        setBusy(false);
        requestAnimationFrame(() => {
          if (current === ticket.current) input.current?.focus();
        });
      }
    }
  }
  const close = () => {
    ticket.current++;
    active.current?.abort();
    active.current = null;
    pending.current = false;
    setOpen(false);
    setValue("");
    setMasked(null);
    setError("");
    setSaved(false);
    setBusy(false);
  };
  return (
    <>
      <Button
        type="primary"
        className={styles.launchButton}
        icon={<IdcardOutlined aria-hidden="true" />}
        onClick={() => {
          setValue("");
          setOpen(true);
          void run("GET");
        }}
      >
        CCCD của tôi <ArrowRightOutlined aria-hidden="true" />
      </Button>
      <Modal
        title={
          <span className={styles.modalTitle}>
            <IdcardOutlined aria-hidden="true" /> Thông tin CCCD
          </span>
        }
        className={styles.modal}
        width={600}
        open={open}
        onCancel={close}
        footer={null}
        keyboard={!busy}
        closable={!busy}
        maskClosable={false}
      >
        <div aria-busy={busy}>
          <div className={styles.hero}>
            <span className={styles.heroIcon} aria-hidden="true">
              <SafetyCertificateOutlined />
            </span>
            <div>
              <span className={styles.eyebrow}>HỒ SƠ CÁ NHÂN</span>
              <h3>Quản lý thông tin căn cước</h3>
              <p>Bổ sung thông tin của bạn với dữ liệu được bảo vệ.</p>
            </div>
          </div>
          <div className={styles.saved}>
            {busy ? (
              <Spin aria-label="Đang xử lý thông tin" />
            ) : (
              <p>CCCD đã lưu: {masked ?? "Chưa có thông tin"}</p>
            )}
          </div>
          <p className={styles.note}>
            <LockOutlined aria-hidden="true" /> Thông tin tùy chọn, chỉ hiển thị
            bốn số cuối. Cập nhật yêu cầu xác thực gần đây.
          </p>
          {error && <Alert type="error" message={error} />}
          {saved && (
            <Alert type="success" message="Đã cập nhật thông tin đã che." />
          )}
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              if (pending.current || !/^[0-9]{12}$/.test(value)) return;
              const replacement = value;
              setValue("");
              void run("POST", replacement);
            }}
          >
            <label htmlFor="customer-national-id">CCCD mới (12 chữ số)</label>
            <Input
              ref={input}
              prefix={<IdcardOutlined aria-hidden="true" />}
              placeholder="Nhập 12 chữ số CCCD"
              id="customer-national-id"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              minLength={12}
              pattern="[0-9]{12}"
              value={value}
              disabled={busy}
              aria-describedby="customer-national-id-help"
              onChange={(event) => setValue(event.target.value)}
            />
            <p id="customer-national-id-help">
              Nhập lại đầy đủ khi cần thay đổi. Nội dung nhập được xóa ngay khi
              gửi hoặc đóng cửa sổ.
            </p>
            <Space wrap className={styles.actions}>
              <Button
                icon={<SaveOutlined aria-hidden="true" />}
                htmlType="submit"
                type="primary"
                disabled={busy || !/^[0-9]{12}$/.test(value)}
              >
                Lưu CCCD
              </Button>
              <Button
                icon={<ReloadOutlined aria-hidden="true" />}
                disabled={busy}
                onClick={() => {
                  setValue("");
                  void run("GET");
                }}
              >
                Tải lại thông tin
              </Button>
              <Button disabled={busy} onClick={close}>
                Đóng
              </Button>
            </Space>
          </form>
        </div>
      </Modal>
    </>
  );
}
