import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import EditWindowBase from "../../../src/components/window/EditWindowBase";
import InputTypesEnum from "../../../src/enum/InputTypesEnum";
import ResponseObject from "../../../src/models/ResponseObject";
import { catchNotifications } from "../../common/Notifications";

beforeEach(catchNotifications);
afterEach(cleanup);

// Its page closes it, which can take a moment, and a form that is emptied would show the old values until then
it("keeps a dialog's values after a success", async () => {
  const onSuccess = vi.fn();
  const windowDescription = {
    title: "Test window",
    buttonText: "Save",
    inputArray: [{ label: "Name", name: "name", inputType: InputTypesEnum.Text, startValue: "Kecske" }],
    serviceFunction: () => Promise.resolve(new ResponseObject({ message: "Saved." })),
  };
  render(<EditWindowBase isDialog windowDescription={windowDescription} onSuccess={onSuccess} />);
  await userEvent.fill(screen.getByLabelText("Name"), "Adam");

  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Adam");
});
