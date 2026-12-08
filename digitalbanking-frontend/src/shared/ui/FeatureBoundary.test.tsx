// @vitest-environment jsdom
import "../../test/setup-dom";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FeatureBoundary } from "./FeatureBoundary";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps the host visible and offers recovery when a feature cannot render", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  function BrokenFeature(): never {
    throw new Error("fixture chunk failure");
  }
  render(
    <>
      <p>Phiên hiện tại</p>
      <FeatureBoundary>
        <BrokenFeature />
      </FeatureBoundary>
    </>,
  );
  expect(screen.getByText("Phiên hiện tại")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain(
    "Không tải được giao diện",
  );
  expect(screen.getByRole("button", { name: "Tải lại trang" })).toBeTruthy();
});
