import { Component, type ReactNode } from "react";
import { Alert, Button } from "antd";

/** Keep a failed feature chunk from removing the authenticated host. */
export class FeatureBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed)
      return (
        <Alert
          role="alert"
          type="error"
          message="Không tải được giao diện. Vui lòng tải lại trang để thử lại."
          action={
            <Button onClick={() => window.location.reload()}>
              Tải lại trang
            </Button>
          }
        />
      );
    return this.props.children;
  }
}
