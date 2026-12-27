import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import InfoButton from "../../src/components/InfoButton";
import "../../src/css/index.css";

beforeEach(async () => {
  await page.viewport(400, 600);
  render(
    <>
      <InfoButton label="Yield" text="How much it gained" />
      <p style={{ marginTop: 300 }}>Elsewhere</p>
    </>,
  );
});

afterEach(cleanup);

function isTextOpen(): boolean {
  return screen.getByText("How much it gained").matches(":popover-open");
}

it("shows the text below the icon, inside the window, while the mouse is over it", async () => {
  const button = screen.getByRole("button", { name: 'About "Yield"' });
  expect(isTextOpen()).toBe(false);

  await userEvent.hover(button);
  expect(isTextOpen()).toBe(true);
  const text = screen.getByText("How much it gained").getBoundingClientRect();
  expect(text.top).toBeCloseTo(button.getBoundingClientRect().bottom, 0);
  expect(text.left).toBeGreaterThanOrEqual(0);

  await userEvent.hover(screen.getByText("Elsewhere"));
  expect(isTextOpen()).toBe(false);
});

// A tap is a hover and then a click, which mustn't close the text again
it("keeps the text open after a click on the icon, until one elsewhere", async () => {
  await userEvent.click(screen.getByRole("button"));
  expect(isTextOpen()).toBe(true);

  await userEvent.click(screen.getByText("Elsewhere"));
  expect(isTextOpen()).toBe(false);
});

it("opens with the keyboard, and closes with Esc", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(isTextOpen()).toBe(true);

  await userEvent.keyboard("{Escape}");
  expect(isTextOpen()).toBe(false);
});
