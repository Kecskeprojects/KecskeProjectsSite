import { screen } from "@testing-library/react";
import { userEvent } from "vitest/browser";

// What the browser tests of the admin's dialogs share

// The label lies over its checkbox, as it draws the switch
export async function switchRole(role: string): Promise<void> {
  await userEvent.click(screen.getByText(role, { selector: "label" }));
}

export function dialogButtonNames(): Array<string | null> {
  const buttons = screen.getByRole("dialog").querySelectorAll("button");
  return Array.from(buttons, (button) => button.getAttribute("aria-label") ?? button.textContent);
}
