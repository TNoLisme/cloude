import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Input,
  List,
  Modal,
  Space,
  Tag,
  type InputRef,
} from "antd";
import { z } from "zod";
import type { AuthResponse } from "../../../shared/auth/contracts";
import type { ApiClient } from "../../../shared/api/client";
import { ApiError } from "../../../shared/api/client";
import {
  createCredential,
  deviceRefSchema,
  forgetDevice,
  nativeAvailable,
  rememberDevice,
} from "../../../shared/auth/webauthn";
const devicesSchema = z
  .array(
    z.object({
      deviceRef: deviceRefSchema,
      name: z.string().max(100),
      status: z.enum(["ACTIVE", "REVOKED"]),
      trusted: z.boolean(),
      trustedUntil: z.string().nullable(),
    }),
  )
  .max(100);
const begunSchema = z.object({
  registrationId: z.string().uuid(),
  publicKeyOptions: z.string().max(32768),
});
export function TrustedDevicePanel({
  client,
  auth,
}: {
  client: ApiClient;
  auth: AuthResponse;
}) {
  const [open, setOpen] = useState(false),
    [devices, setDevices] = useState<z.infer<typeof devicesSchema>>([]),
    [name, setName] = useState("Thiết bị của tôi"),
    [busy, setBusy] = useState(false),
    [enabled, setEnabled] = useState(false),
    [error, setError] = useState("");
  const ticket = useRef(0),
    abort = useRef<AbortController | null>(null);
  const nameInput = useRef<InputRef>(null);
  useEffect(
    () => () => {
      ticket.current++;
      abort.current?.abort();
    },
    [auth.user.userId, auth.session.absoluteExpiresAt],
  );
  const close = () => {
    ticket.current++;
    abort.current?.abort();
    setBusy(false);
    setOpen(false);
    setDevices([]);
    setError("");
  };
  async function refresh(current: number) {
    const response = await client.request("/auth/devices");
    const parsed = devicesSchema.parse(response.data);
    if (current === ticket.current) setDevices(parsed);
  }
  async function run(action: (current: number) => Promise<void>) {
    if (busy) return;
    const current = ++ticket.current;
    setBusy(true);
    setError("");
    try {
      await action(current);
    } catch (failure) {
      if (current === ticket.current)
        setError(
          failure instanceof ApiError
            ? failure.code === "AUTH_REAUTH_REQUIRED"
              ? "Hãy đăng xuất, đăng nhập bằng mật khẩu và OTP rồi thực hiện lại thao tác này."
              : failure.message
            : "Không thể xác thực thiết bị. Bạn có thể đăng nhập bằng mật khẩu và OTP.",
        );
    } finally {
      if (current === ticket.current) {
        setBusy(false);
        // Disabling the active button during WebAuthn can move browser focus to body.
        // Restore it inside the dialog once React has re-enabled its controls.
        requestAnimationFrame(() => {
          if (current === ticket.current) nameInput.current?.focus();
        });
      }
    }
  }
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
          void run(async (current) => {
            const capabilities = await client.request("/auth/capabilities");
            if (current === ticket.current)
              setEnabled(
                z.object({ webauthn: z.boolean() }).parse(capabilities.data)
                  .webauthn,
              );
            await refresh(current);
          });
        }}
      >
        Thiết bị tin cậy
      </Button>
      <Modal
        open={open}
        title="Thiết bị tin cậy"
        footer={null}
        onCancel={close}
        destroyOnHidden
      >
        <p>
          Đăng ký sau khi đăng nhập bằng mật khẩu và OTP trong 5 phút gần nhất.
          Thiết bị xác minh bằng PIN hoặc sinh trắc của hệ điều hành; hiệu lực
          tin cậy 30 ngày.
        </p>
        {error && <Alert type="error" showIcon message={error} />}
        {!enabled && (
          <Alert
            type="info"
            message="WebAuthn chưa được bật cho môi trường này."
          />
        )}
        <Space direction="vertical" style={{ width: "100%" }}>
          <label htmlFor="trusted-device-name">Tên thiết bị</label>
          <Input
            id="trusted-device-name"
            ref={nameInput}
            aria-label="Tên thiết bị"
            value={name}
            maxLength={100}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
          />
          <Button
            type="primary"
            disabled={busy || !enabled || !nativeAvailable() || !name.trim()}
            loading={busy}
            onClick={() =>
              void run(async (current) => {
                const begun = begunSchema.parse(
                  (
                    await client.request("/auth/devices/registration/options", {
                      method: "POST",
                      csrfToken: auth.session.csrfToken,
                      body: { deviceName: name.trim() },
                    })
                  ).data,
                );
                if (current !== ticket.current) return;
                const controller = new AbortController();
                abort.current = controller;
                const credentialJson = await createCredential(
                  begun.publicKeyOptions,
                  controller.signal,
                );
                if (current !== ticket.current) return;
                const proof = await client.request(
                  "/auth/devices/registration/verify",
                  {
                    method: "POST",
                    csrfToken: auth.session.csrfToken,
                    body: {
                      registrationId: begun.registrationId,
                      credentialJson,
                    },
                  },
                );
                if (current !== ticket.current) return;
                rememberDevice(
                  z.object({ deviceRef: deviceRefSchema }).parse(proof.data)
                    .deviceRef,
                );
                await refresh(current);
              })
            }
          >
            Đăng ký thiết bị
          </Button>
          <List
            dataSource={devices}
            renderItem={(device) => (
              <List.Item
                actions={
                  device.status === "ACTIVE"
                    ? [
                        <Button
                          key="revoke"
                          danger
                          disabled={busy}
                          onClick={() =>
                            void run(async (current) => {
                              await client.request(
                                `/auth/devices/${device.deviceRef}/revoke`,
                                {
                                  method: "POST",
                                  csrfToken: auth.session.csrfToken,
                                },
                              );
                              forgetDevice(device.deviceRef);
                              await refresh(current);
                            })
                          }
                        >
                          Thu hồi
                        </Button>,
                      ]
                    : []
                }
              >
                <List.Item.Meta
                  title={device.name}
                  description={
                    <>
                      <Tag>
                        {device.status === "REVOKED"
                          ? "Đã thu hồi"
                          : device.trusted
                            ? "Đang tin cậy"
                            : "Hết hạn / chưa đăng ký"}
                      </Tag>
                      {device.trustedUntil &&
                        new Date(device.trustedUntil).toLocaleString("vi-VN")}
                    </>
                  }
                />
              </List.Item>
            )}
          />
        </Space>
      </Modal>
    </>
  );
}
