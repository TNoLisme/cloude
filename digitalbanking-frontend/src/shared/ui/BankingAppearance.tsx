import { ConfigProvider } from "antd";
import type { ReactNode } from "react";
import "./banking-appearance.css";

/** Authenticated workspace only: login retains its existing theme and layout. */
export function BankingAppearance({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorTextSecondary: "#53667e",
          colorBorder: "#8294a8",
          colorBgLayout: "#f5f7fb",
          borderRadius: 10,
          fontSize: 16,
          controlHeight: 48,
        },
        components: {
          Card: { borderRadiusLG: 16, colorBorderSecondary: "#dce5ee" },
          Table: { fontSize: 14, headerBg: "#f8fafc", cellPaddingBlock: 17 },
        },
      }}
    >
      <div className="banking-refresh">{children}</div>
    </ConfigProvider>
  );
}
