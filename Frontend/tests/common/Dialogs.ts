import { screen, within } from "@testing-library/react";
import { userEvent } from "vitest/browser";

// What the browser tests of the admin's dialogs share

// The label lies over its checkbox, as it draws the switch
export async function switchRole(role: string): Promise<void> {
  await userEvent.click(screen.getByText(role, { selector: "label" }));
}

// The question's own button has the same text as the one that asks it
export async function pressAndConfirm(buttonName: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: buttonName }));
  const question = await screen.findByRole("dialog", { name: `${buttonName}?` });
  await userEvent.click(within(question).getByRole("button", { name: buttonName }));
}

export function dialogButtonNames(): Array<string | null> {
  const buttons = screen.getByRole("dialog").querySelectorAll("button");
  return Array.from(buttons, (button) => button.getAttribute("aria-label") ?? button.textContent);
}
