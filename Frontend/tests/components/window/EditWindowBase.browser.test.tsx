import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import EditWindowBase from "../../../src/components/window/EditWindowBase";
import InputTypes from "../../../src/enum/InputTypes";
import ResponseObject from "../../../src/models/ResponseObject";
import { catchNotifications } from "../../common/Notifications";

beforeEach(catchNotifications);
afterEach(cleanup);

// The page may take a moment to take it off, and a form that is emptied would show the old values until then
it("closes a dialog after a success, and keeps its values until it is gone", async () => {
  const onClose = vi.fn();
  const windowDescription = {
    getTitle: () => "Test window",
    getButtonText: () => "Save",
    getInputArray: () => [{ label: "Name", name: "name", inputType: InputTypes.Text, startValue: "Kecske" }],
    serviceFunction: () => Promise.resolve(new ResponseObject({ message: "Saved." })),
  };
  render(<EditWindowBase isDialog windowDescription={windowDescription} onClose={onClose} />);
  await userEvent.fill(screen.getByLabelText("Name"), "Adam");

  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Adam");
});
