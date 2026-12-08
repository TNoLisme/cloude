// @vitest-environment jsdom
import "../../test/setup-dom";
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { CooldownNotice } from "./feedback";

afterEach(cleanup);

it("announces waiting and readiness without sending each second to the live region", () => {
  const view = render(<CooldownNotice seconds={5} />);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe("Vui lòng chờ trước khi thử lại.");
  view.rerender(<CooldownNotice seconds={4} />);
  expect(status.textContent).toBe("Vui lòng chờ trước khi thử lại.");
  expect(
    screen.getByText("Có thể thử lại sau 4 giây.").getAttribute("aria-live"),
  ).toBe("off");
  view.rerender(<CooldownNotice seconds={0} />);
  expect(status.textContent).toBe("Bạn có thể thử lại.");
});
