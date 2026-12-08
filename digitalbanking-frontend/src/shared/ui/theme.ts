import type { ThemeConfig } from "antd";

// Shared by Ant Design and CSS modules. Preserve the approved palette.
export const designTokens = {
  "color-primary": "#2868b2",
  "color-heading": "#173b5e",
  "color-text": "#223449",
  "color-text-secondary": "#65768a",
  "color-text-helper": "#53667e",
  "color-background": "#f5f7fa",
  "color-surface": "#ffffff",
  "color-surface-muted": "#f7f9fc",
  "color-border": "#e1e7ef",
  "color-success": "#237a52",
  "color-warning": "#9c5b0a",
  "color-error": "#b53a3a",
  "color-primary-subtle": "#eaf2fc",
  "color-success-subtle": "#ecf7f0",
  "color-nav-text": "#cad8e6",
  "color-nav-hover": "#204868",
  "color-nav-indicator": "#84b7f1",
  "color-focus": "#2868b2",
  "font-body": 'Inter, "Segoe UI", Arial, sans-serif',
  "font-size-body": "14px",
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-5": "20px",
  "space-6": "24px",
  "space-8": "32px",
  "radius-control": "8px",
  "radius-card": "12px",
  "radius-panel": "14px",
} as const;

export function applyDesignTokens(element: HTMLElement) {
  for (const [name, value] of Object.entries(designTokens))
    element.style.setProperty(`--${name}`, value);
}

export const bankingTheme: ThemeConfig = {
  token: {
    colorPrimary: designTokens["color-primary"],
    colorText: designTokens["color-text"],
    colorTextSecondary: designTokens["color-text-secondary"],
    colorBgLayout: designTokens["color-background"],
    colorBorder: designTokens["color-border"],
    colorSuccess: designTokens["color-success"],
    colorWarning: designTokens["color-warning"],
    colorError: designTokens["color-error"],
    borderRadius: 8,
    fontFamily: designTokens["font-body"],
    fontSize: 14,
    controlHeight: 44,
  },
  components: {
    Card: { borderRadiusLG: 12 },
    Button: { fontWeight: 600 },
    Table: {
      headerBg: designTokens["color-surface-muted"],
      headerColor: designTokens["color-text-secondary"],
      cellPaddingBlock: 17,
    },
  },
};
