import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../src/App";
import "../src/css/index.css";
import AccountService from "../src/services/AccountService";
import { setUpFakeBackend } from "./common/FakeBackend";

setUpFakeBackend();
afterEach(cleanup);

// It lay in the corner, and was wider than a phone
it("shows the loading icon in the middle until it is known who is logged in", () => {
  vi.spyOn(AccountService, "GetLoggedInUser").mockReturnValue(new Promise(() => undefined));

  const { container } = render(<App />);

  const icon = container.querySelector<SVGElement>(".spinner");
  // Turned, its box is a larger one, but with the same middle
  const box = icon?.getBoundingClientRect() ?? new DOMRect();
  expect(box.x + box.width / 2).toBeCloseTo(window.innerWidth / 2, 0);
  expect(box.y + box.height / 2).toBeCloseTo(window.innerHeight / 2, 0);
  expect(icon?.clientWidth).toBeLessThan(window.innerWidth);
});
