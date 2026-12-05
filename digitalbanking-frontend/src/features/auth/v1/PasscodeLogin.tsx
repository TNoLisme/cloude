import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Input } from "antd";
import { AuthError, V2LoginForm, type V2Session } from "../v2/AuthScreens";
import { ApiError } from "../../../shared/api/client";
import { passcodeApi, type PasscodeDeviceContext } from "./passcode-api";
import styles from "./PasscodeSettings.module.css";
import { CooldownNotice, FieldFeedback } from "../../../shared/ui/feedback";

/** Only v1 renders this extension. Device identifiers remain in component memory. */
export function PasscodeLogin({ session }: { session: V2Session }) {
  const api = useMemo(() => passcodeApi(session.client), [session.client]);
  const [device, setDevice] = useState<PasscodeDeviceContext["device"]>(null);
  const [selected, setSelected] = useState(false);
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const locked = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const switchButton = useRef<HTMLButtonElement>(null);
  const [touched, setTouched] = useState({ username: false, code: false });
  const usernameError =
    touched.username && !username ? "Vui lòng nhập tên đăng nhập." : undefined;
  const codeError =
    touched.code && !/^[0-9]{6,8}$/.test(code)
      ? "Passcode cần gồm 6–8 chữ số."
      : undefined;
  useEffect(() => {
    if (selected && device) heading.current?.focus();
  }, [selected, device]);
  useEffect(() => {
    const request = new AbortController();
    void api
      .context(request.signal)
      .then((value) => setDevice(value.device))
      .catch(() => setDevice(null));
    return () => request.abort();
  }, [api]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
  if (!selected || !device)
    return (
      <>
        <V2LoginForm session={session} />
        {device && (
          <Button
            ref={switchButton}
            type="link"
            onClick={() => {
              setSelected(true);
              setError(null);
              setTouched({ username: false, code: false });
            }}
          >
            Đăng nhập bằng passcode
          </Button>
        )}
      </>
    );
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (locked.current || wait > 0) return;
    setTouched({ username: true, code: true });
    if (!username || !/^[0-9]{6,8}$/.test(code)) {
      document
        .getElementById(!username ? "passcode-username" : "passcode-login-code")
        ?.focus();
      return;
    }
    if (
      !device ||
      locked.current ||
      wait > 0 ||
      !username ||
      !/^[0-9]{6,8}$/.test(code)
    )
      return;
    locked.current = true;
    setBusy(true);
    setError(null);
    const value = code;
    setCode("");
    setTouched((current) => ({ ...current, code: false }));
    try {
      await session.loginPasscode({
        username,
        passcode: value,
        deviceRef: device.deviceRef,
        deviceFingerprint: device.deviceFingerprint,
      });
    } catch (failure) {
      setError(failure);
      if (failure instanceof ApiError && failure.meta.retryAfter) {
        const raw = failure.meta.retryAfter;
        const deadline = /^[0-9]+$/.test(raw)
          ? Date.now() + Number(raw) * 1000
          : Date.parse(raw);
        if (Number.isFinite(deadline)) setRetryAt(deadline);
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Đăng nhập bằng passcode
      </h1>
      <p>Nhập passcode đã đăng ký trên thiết bị này.</p>
      {error != null && <AuthError error={error} />}
      <form
        className={styles.login}
        onSubmit={(event) => void submit(event)}
        aria-busy={busy}
      >
        <label htmlFor="passcode-username">Tên đăng nhập</label>
        <Input
          id="passcode-username"
          autoComplete="username"
          maxLength={64}
          aria-required="true"
          aria-invalid={!!usernameError}
          aria-describedby="passcode-username-feedback"
          value={username}
          disabled={busy}
          onChange={(event) => setUsername(event.target.value)}
          onBlur={() => setTouched((value) => ({ ...value, username: true }))}
        />
        <FieldFeedback id="passcode-username-feedback" error={usernameError} />
        <label htmlFor="passcode-login-code">Passcode</label>
        <Input.Password
          id="passcode-login-code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={8}
          aria-required="true"
          aria-invalid={!!codeError}
          aria-describedby="passcode-login-feedback"
          value={code}
          disabled={busy}
          onChange={(event) => setCode(event.target.value)}
          onBlur={() => setTouched((value) => ({ ...value, code: true }))}
        />
        <FieldFeedback
          id="passcode-login-feedback"
          error={codeError}
          hint="Nhập 6–8 chữ số; có thể dán mã, giữ số 0 đầu."
        />
        <Button
          htmlType="submit"
          type="primary"
          block
          loading={busy}
          disabled={busy || wait > 0}
        >
          Đăng nhập
        </Button>
      </form>
      <CooldownNotice seconds={wait} />
      <Button
        type="link"
        disabled={busy}
        onClick={() => {
          setSelected(false);
          setCode("");
          setError(null);
          requestAnimationFrame(() => switchButton.current?.focus());
        }}
      >
        Dùng mật khẩu và OTP
      </Button>
      {error != null && (
        <Alert
          type="info"
          message="Nếu quên passcode, hãy đăng nhập bằng mật khẩu và OTP rồi đặt lại trong phần Bảo mật."
        />
      )}
    </>
  );
}
