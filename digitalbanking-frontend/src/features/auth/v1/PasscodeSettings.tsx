import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Input, Spin } from "antd";
import { Link } from "react-router-dom";
import { Heading, Panel, date } from "../../../components/shared";
import { ApiError } from "../../../shared/api/client";
import type { StepUpChallenge } from "../../../shared/auth/step-up";
import { AuthError, type V2Session } from "../v2/AuthScreens";
import {
  passcodeApi,
  type PasscodeDeviceSummary,
  type PasscodeOperation,
} from "./passcode-api";
import styles from "./PasscodeSettings.module.css";
import { CooldownNotice, FieldFeedback } from "../../../shared/ui/feedback";

export function PasscodeSettings({
  session,
  back,
  reauth,
}: {
  session: V2Session;
  back: string;
  reauth: () => Promise<void>;
}) {
  const api = useMemo(() => passcodeApi(session.client), [session.client]);
  const [devices, setDevices] = useState<PasscodeDeviceSummary[]>([]),
    [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null),
    [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) =>
    setTouched((value) => ({ ...value, [field]: true }));
  const nameError =
    touched.name && !name.trim() ? "Vui lòng nhập tên thiết bị." : undefined;
  const challengeHeading = useRef<HTMLDivElement>(null);
  const opener = useRef("");
  const page = useRef<HTMLElement>(null);
  const [operation, setOperation] = useState<PasscodeOperation>("REGISTER");
  const [targetLabel, setTargetLabel] = useState("");
  const [challenge, setChallenge] = useState<StepUpChallenge>();
  const [otp, setOtp] = useState(""),
    [passcode, setPasscode] = useState(""),
    [confirm, setConfirm] = useState("");
  const otpError =
    touched.otp && !/^[0-9]{6,8}$/.test(otp)
      ? "Mã OTP cần gồm 6–8 chữ số."
      : undefined;
  const passcodeError =
    touched.passcode && !/^[0-9]{6,8}$/.test(passcode)
      ? "Passcode cần gồm 6–8 chữ số."
      : undefined;
  const confirmError =
    (touched.confirm || !!confirm) && passcode !== confirm
      ? "Passcode nhập lại chưa khớp."
      : undefined;
  const [now, setNow] = useState(Date.now),
    [retryAt, setRetryAt] = useState(0);
  const request = useRef(new AbortController()),
    locked = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const load = useCallback(async () => {
    const current = request.current;
    setLoading(true);
    setFailure(null);
    try {
      const value = await api.list(current.signal);
      if (!current.signal.aborted) {
        setDevices(value.items);
        setCanManage(value.canManage);
      }
    } catch (error) {
      if (!current.signal.aborted) setFailure(error);
    } finally {
      if (!current.signal.aborted) setLoading(false);
    }
  }, [api]);
  useEffect(() => {
    const current = new AbortController();
    request.current = current;
    void load();
    return () => current.abort();
  }, [load]);
  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const remaining = challenge
    ? Math.max(0, Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000))
    : 0;
  const challengeId = challenge?.challengeId;
  useEffect(() => {
    if (challengeId)
      challengeHeading.current?.querySelector<HTMLElement>("h2")?.focus();
  }, [challengeId]);
  useEffect(() => {
    if (!challengeId && !busy && !loading && opener.current) {
      (
        document.getElementById(opener.current) ??
        page.current?.querySelector<HTMLElement>("h1")
      )?.focus();
      opener.current = "";
    }
  }, [challengeId, busy, loading]);
  async function run(action: () => Promise<void>) {
    if (locked.current || wait > 0) return;
    locked.current = true;
    setBusy(true);
    setFailure(null);
    setNotice("");
    try {
      await action();
    } catch (error) {
      if (!request.current.signal.aborted) {
        setFailure(error);
        if (error instanceof ApiError) {
          const raw = error.meta.retryAfter;
          if (raw) {
            const until = /^[0-9]+$/.test(raw)
              ? Date.now() + Number(raw) * 1000
              : Date.parse(raw);
            if (Number.isFinite(until)) setRetryAt(until);
          }
          if (
            [
              "AUTH_CHALLENGE_EXPIRED",
              "AUTH_OTP_EXPIRED",
              "AUTH_CHALLENGE_LOCKED",
            ].includes(error.code)
          )
            setChallenge(undefined);
        }
      }
    } finally {
      setOtp("");
      setPasscode("");
      setConfirm("");
      setTouched({});
      locked.current = false;
      if (!request.current.signal.aborted) setBusy(false);
    }
  }
  function begin(kind: PasscodeOperation, deviceRef?: string) {
    if (kind !== "REVOKE" && !name.trim()) {
      touch("name");
      document.getElementById("passcode-device-name")?.focus();
      return;
    }
    opener.current =
      kind === "REVOKE"
        ? `passcode-revoke-${deviceRef}`
        : `passcode-${kind.toLowerCase()}`;
    void run(async () => {
      const value = await api.begin(
        kind,
        name,
        deviceRef,
        request.current.signal,
      );
      setOperation(kind);
      setTargetLabel(
        devices.find((device) => device.deviceRef === deviceRef)?.deviceName ??
          "",
      );
      setChallenge(value);
    });
  }
  const validPasscode =
    operation === "REVOKE" ||
    (/^[0-9]{6,8}$/.test(passcode) && passcode === confirm);
  return (
    <main
      id="security-main"
      tabIndex={-1}
      ref={page}
      className={`${styles.page} banking-security`}
    >
      <Link to={back}>Quay lại</Link>
      <Heading
        title="Bảo mật và passcode"
        sub="Quản lý passcode và các thiết bị đã đăng ký của bạn."
      />
      {loading && (
        <div role="status">
          <Spin /> Đang tải danh sách thiết bị.
        </div>
      )}
      {failure != null && <AuthError error={failure} />}
      {notice && <Alert role="status" type="success" message={notice} />}
      {!loading && failure == null && !canManage && (
        <Alert
          type="warning"
          message="Để đăng ký, đặt lại hoặc quên thiết bị, hãy đăng nhập bằng mật khẩu và OTP."
          action={
            <Button onClick={() => void reauth()}>
              Đăng nhập lại bằng mật khẩu
            </Button>
          }
        />
      )}
      <CooldownNotice seconds={wait} />
      <Panel title="Thiết bị đã đăng ký">
        {!loading && failure == null && devices.length === 0 && (
          <p>Chưa có thiết bị đăng ký passcode.</p>
        )}
        <ul className={styles.devices}>
          {devices.map((device) => (
            <li key={device.deviceRef}>
              <strong>
                {device.deviceName}
                {device.current ? " · Thiết bị này" : ""}
              </strong>
              <p>Hiệu lực đến {date(device.expiresAt)}</p>
              {device.lastUsedAt && (
                <p>Sử dụng gần nhất: {date(device.lastUsedAt)}</p>
              )}
              <Button
                id={`passcode-revoke-${device.deviceRef}`}
                disabled={!canManage || busy || !!challenge || wait > 0}
                onClick={() => begin("REVOKE", device.deviceRef)}
              >
                Quên thiết bị {device.deviceName}
              </Button>
            </li>
          ))}
        </ul>
        {!loading && (
          <Button disabled={busy} onClick={() => void load()}>
            Tải lại danh sách
          </Button>
        )}
      </Panel>
      {!challenge && (
        <div className={styles.setupGrid}>
          <Panel title="Đăng ký hoặc đặt lại passcode">
            <p>
              Passcode gồm 6–8 chữ số. Chỉ đăng ký trên thiết bị bạn tin cậy.
            </p>
            <label className={styles.field}>
              <span>Tên thiết bị</span>
              <Input
                id="passcode-device-name"
                aria-required="true"
                aria-invalid={!!nameError}
                aria-describedby="passcode-name-feedback"
                maxLength={100}
                value={name}
                disabled={busy || !canManage}
                onChange={(event) => setName(event.target.value)}
                onBlur={() => touch("name")}
              />
            </label>
            <FieldFeedback
              id="passcode-name-feedback"
              error={nameError}
              hint="Tên giúp bạn nhận biết thiết bị trong danh sách."
            />
            <div className={styles.actions}>
              <Button
                id="passcode-register"
                type="primary"
                disabled={!canManage || busy || loading || wait > 0}
                onClick={() => begin("REGISTER")}
              >
                Đăng ký thiết bị này
              </Button>
              <Button
                id="passcode-reset"
                disabled={!canManage || busy || loading || wait > 0}
                onClick={() => begin("RESET")}
              >
                Đổi / đặt lại passcode
              </Button>
            </div>
            <p>
              Đặt lại passcode sẽ hủy đăng ký trên các thiết bị cũ và kết thúc
              những phiên đăng nhập bằng passcode.
            </p>
          </Panel>
          <aside className={styles.securityNote}>
            <h2>Lưu ý bảo mật</h2>
            <p>Passcode gồm 6–8 chữ số.</p>
            <p>Không chia sẻ OTP hoặc passcode.</p>
          </aside>
        </div>
      )}
      {challenge && (
        <div ref={challengeHeading}>
          <Panel
            title={
              operation === "REVOKE"
                ? `Xác nhận quên thiết bị ${targetLabel}`
                : operation === "RESET"
                  ? "Xác nhận đặt lại passcode"
                  : "Xác nhận passcode"
            }
          >
            <p>Nhập mã OTP mới gửi tới kênh xác thực đã đăng ký.</p>
            <p>Mã có hiệu lực đến {date(challenge.expiresAt)}.</p>
            {operation === "RESET" && (
              <Alert
                role="alert"
                type="warning"
                message="Đặt lại sẽ hủy đăng ký passcode trên tất cả thiết bị cũ và kết thúc các phiên đăng nhập bằng passcode."
              />
            )}
            <p role="timer">
              Thời gian còn lại: {Math.floor(remaining / 60)}:
              {String(remaining % 60).padStart(2, "0")}
            </p>
            {remaining === 0 && (
              <Alert
                type="warning"
                message="Mã đã hết hạn. Hãy gửi lại mã hoặc bắt đầu lại."
              />
            )}
            <form
              aria-busy={busy}
              onSubmit={(event) => {
                event.preventDefault();
                setTouched({ otp: true, passcode: true, confirm: true });
                if (!/^[0-9]{6,8}$/.test(otp) || !validPasscode) {
                  document
                    .getElementById(
                      !/^[0-9]{6,8}$/.test(otp)
                        ? "passcode-settings-otp"
                        : !/^[0-9]{6,8}$/.test(passcode)
                          ? "passcode-settings-code"
                          : "passcode-settings-confirm",
                    )
                    ?.focus();
                }
                if (
                  !/^[0-9]{6,8}$/.test(otp) ||
                  !validPasscode ||
                  remaining === 0
                )
                  return;
                const code = otp,
                  value = passcode;
                void run(async () => {
                  const result = await api.complete(
                    challenge.challengeId,
                    code,
                    operation === "REVOKE" ? undefined : value,
                    request.current.signal,
                  );
                  setChallenge(undefined);
                  await load();
                  setNotice(
                    result.status === "REVOKED"
                      ? "Đã quên thiết bị."
                      : result.status === "RESET"
                        ? "Đã đặt lại passcode và đăng ký thiết bị này."
                        : "Đã đăng ký passcode trên thiết bị này.",
                  );
                });
              }}
            >
              <label className={styles.field}>
                <span>Mã OTP</span>
                <Input
                  id="passcode-settings-otp"
                  aria-required="true"
                  aria-invalid={!!otpError}
                  aria-describedby="passcode-settings-otp-feedback"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otp}
                  disabled={busy}
                  onChange={(event) => setOtp(event.target.value)}
                  onBlur={() => touch("otp")}
                />
              </label>
              <FieldFeedback
                id="passcode-settings-otp-feedback"
                error={otpError}
                hint="Nhập 6–8 chữ số của mã OTP vừa nhận."
              />
              {operation !== "REVOKE" && (
                <>
                  <label className={styles.field}>
                    <span>Passcode mới</span>
                    <Input.Password
                      id="passcode-settings-code"
                      aria-required="true"
                      aria-invalid={!!passcodeError}
                      aria-describedby="passcode-settings-code-feedback"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={8}
                      value={passcode}
                      disabled={busy}
                      onChange={(event) => setPasscode(event.target.value)}
                      onBlur={() => touch("passcode")}
                    />
                  </label>
                  <FieldFeedback
                    id="passcode-settings-code-feedback"
                    error={passcodeError}
                    hint="Passcode mới gồm 6–8 chữ số."
                  />
                  <label className={styles.field}>
                    <span>Nhập lại passcode</span>
                    <Input.Password
                      id="passcode-settings-confirm"
                      aria-required="true"
                      aria-invalid={!!confirmError}
                      aria-describedby="passcode-settings-confirm-feedback"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={8}
                      value={confirm}
                      disabled={busy}
                      onChange={(event) => setConfirm(event.target.value)}
                      onBlur={() => touch("confirm")}
                    />
                  </label>
                  <FieldFeedback
                    id="passcode-settings-confirm-feedback"
                    error={confirmError}
                    hint="Nhập lại đúng passcode mới."
                  />
                </>
              )}
              <div className={styles.actions}>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={busy}
                  disabled={
                    busy ||
                    wait > 0 ||
                    remaining === 0 ||
                    !/^[0-9]{6,8}$/.test(otp) ||
                    !validPasscode
                  }
                >
                  Xác nhận
                </Button>
                <Button
                  disabled={busy || wait > 0}
                  onClick={() =>
                    void run(async () =>
                      setChallenge(
                        await api.resend(
                          challenge.challengeId,
                          request.current.signal,
                        ),
                      ),
                    )
                  }
                >
                  Gửi lại OTP
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => {
                    setChallenge(undefined);
                    setOtp("");
                    setPasscode("");
                    setConfirm("");
                  }}
                >
                  Hủy
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </main>
  );
}
