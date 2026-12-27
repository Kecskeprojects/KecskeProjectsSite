// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EditWindowBase from "../../../src/components/window/EditWindowBase";
import InputTypes from "../../../src/enum/InputTypes";
import type IInputForEdit from "../../../src/interface/input/IInputForEdit";
import type IWindowButton from "../../../src/interface/window/IWindowButton";
import type IWindowDescription from "../../../src/interface/window/IWindowDescription";
import ResponseObject from "../../../src/models/ResponseObject";
import BaseService from "../../../src/services/BaseService";
import LogTools from "../../../src/tools/LogTools";
import { setUpFakeBackend } from "../../common/FakeBackend";
import { catchNotifications } from "../../common/Notifications";
import { answerEveryRequestWith } from "../../mocks/AxiosMock";

const serviceFunction = vi.fn<(data: FormData) => Promise<ResponseObject>>();
const extraFunction = vi.fn<() => Promise<ResponseObject>>();
const onSuccess = vi.fn();
const saved = new ResponseObject({ message: "Saved." });

class TestWindow implements IWindowDescription {
  serviceFunction = serviceFunction;

  getTitle(): string {
    return "Test window";
  }

  getButtonText(): string {
    return "Save";
  }

  getInputArray(): Array<IInputForEdit> {
    return [
      { label: "Name", name: "name", inputType: InputTypes.Text },
      { label: "Remember me", name: "rememberMe", inputType: InputTypes.Checkbox },
    ];
  }
}

class WindowWithoutButtonText implements IWindowDescription {
  serviceFunction = serviceFunction;

  getTitle(): string {
    return "Test window";
  }

  getInputArray(): Array<IInputForEdit> {
    return [];
  }
}

class WindowWithLead extends TestWindow {
  getLead(): string {
    return "What this window is for.";
  }
}

class WindowWithRequiredName extends TestWindow {
  getInputArray(): Array<IInputForEdit> {
    return [
      { label: "Name", name: "name", inputType: InputTypes.Text, isRequired: true },
    ];
  }
}

class WindowWithExtraButton extends TestWindow {
  getExtraButtons(): Array<IWindowButton> {
    return [{ text: "Reject", serviceFunction: extraFunction }];
  }
}

class WindowWithStartValues extends TestWindow {
  getInputArray(): Array<IInputForEdit> {
    return [
      { label: "Name", name: "name", inputType: InputTypes.Text, startValue: "Kecske" },
      { label: "Remember me", name: "rememberMe", inputType: InputTypes.Checkbox, startValue: "true" },
      {
        label: "Device name",
        name: "deviceName",
        inputType: InputTypes.Text,
        validation: (_, editedItem) => `${editedItem.name}, ${editedItem.rememberMe}`,
      },
    ];
  }
}

// Fields whose callbacks read what has been entered in the others
class WindowWithDependentFields extends TestWindow {
  getInputArray(): Array<IInputForEdit> {
    return [
      {
        label: "Name",
        name: "name",
        inputType: InputTypes.Text,
        validation: (_, editedItem) => (editedItem.name ? "" : "A name is required."),
      },
      { label: "Remember me", name: "rememberMe", inputType: InputTypes.Checkbox },
      {
        label: "Device name",
        name: "deviceName",
        inputType: InputTypes.Text,
        isDisabled: (_, editedItem) => editedItem.rememberMe !== "true",
      },
    ];
  }
}

setUpFakeBackend();
beforeEach(catchNotifications);

afterEach(() => {
  cleanup();
  serviceFunction.mockReset();
  extraFunction.mockReset();
  onSuccess.mockReset();
});

function renderWindow(windowDescriptionClass: new () => IWindowDescription = TestWindow): void {
  render(<EditWindowBase windowDescription={new windowDescriptionClass()} onSuccess={onSuccess} />);
}

async function submit(): Promise<FormData> {
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(serviceFunction).toHaveBeenCalledOnce());
  return serviceFunction.mock.calls[0][0];
}

// The window's service posts through the real BaseService, which builds a ResponseObject from the backend's JSON
function sendThroughBaseService(): void {
  serviceFunction.mockImplementation((data) => BaseService.Post("/Test/Save", null, data));
}

describe("EditWindowBase", () => {
  it("shows the title, the fields and the button the description names", () => {
    renderWindow();

    expect(screen.getByRole("heading", { name: "Test window" })).toBeDefined();
    expect(screen.getByLabelText("Name")).toBeDefined();
    expect(screen.getByLabelText("Remember me")).toBeDefined();
    expect(screen.getByRole("button", { name: "Save" })).toBeDefined();
  });

  it("calls the button Submit when the description names none", () => {
    renderWindow(WindowWithoutButtonText);

    expect(screen.getByRole("button", { name: "Submit" })).toBeDefined();
  });

  it("shows the description's lead under the title", () => {
    renderWindow(WindowWithLead);

    expect(screen.getByRole("heading").nextElementSibling?.textContent).toBe("What this window is for.");
  });

  it("starts with the fields' values, for their callbacks too, and sends them", async () => {
    serviceFunction.mockResolvedValue(saved);
    renderWindow(WindowWithStartValues);
    expect(screen.getByText("Kecske, true")).toBeDefined();

    const form = await submit();

    expect([...form.entries()]).toEqual([["name", "Kecske"], ["rememberMe", "true"], ["deviceName", ""]]);
  });

  it("sends the form on Enter", async () => {
    serviceFunction.mockResolvedValue(saved);
    renderWindow();

    await userEvent.type(screen.getByLabelText("Name"), "kecske{Enter}");

    await waitFor(() => expect(serviceFunction).toHaveBeenCalledOnce());
  });

  it("sends nothing while a required field is empty", async () => {
    renderWindow(WindowWithRequiredName);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(serviceFunction).not.toHaveBeenCalled();
  });

  // A double click would register twice, and the second answer would be "Username already exists."
  it("turns the button off until the answer comes", async () => {
    const { promise, resolve } = Promise.withResolvers<ResponseObject>();
    serviceFunction.mockReturnValue(promise);
    renderWindow();
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });

    await userEvent.dblClick(button);
    expect(serviceFunction).toHaveBeenCalledOnce();
    expect(button.disabled).toBe(true);

    resolve(saved);
    await waitFor(() => expect(button.disabled).toBe(false));
  });

  it("treats an extra button's answer like the form's, with every button off until it comes", async () => {
    const { promise, resolve } = Promise.withResolvers<ResponseObject>();
    extraFunction.mockReturnValue(promise);
    renderWindow(WindowWithExtraButton);

    await userEvent.dblClick(screen.getByRole("button", { name: "Reject" }));
    expect(extraFunction).toHaveBeenCalledOnce();
    expect(screen.getAllByRole<HTMLButtonElement>("button").map((button) => button.disabled)).toEqual([true, true]);

    resolve(new ResponseObject({ message: "Rejected.", content: "the content" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("the content"));
    expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Rejected.");
    expect(serviceFunction).not.toHaveBeenCalled();
  });

  it("sends what was typed, and a ticked checkbox as true", async () => {
    serviceFunction.mockResolvedValue(saved);
    renderWindow();
    await userEvent.type(screen.getByLabelText("Name"), "kecske");
    await userEvent.click(screen.getByLabelText("Remember me"));

    const form = await submit();

    expect(form.get("name")).toBe("kecske");
    expect(form.get("rememberMe")).toBe("true");
  });

  // Nothing under the name binds to false on the backend
  it("sends nothing for an unticked checkbox", async () => {
    serviceFunction.mockResolvedValue(saved);
    renderWindow();

    const form = await submit();

    expect(form.has("rememberMe")).toBe(false);
  });

  it("goes back to its start values after a success, for the fields' callbacks too", async () => {
    serviceFunction.mockResolvedValue(saved);
    renderWindow(WindowWithStartValues);
    await userEvent.type(screen.getByLabelText("Name"), " Adam");
    await userEvent.click(screen.getByLabelText("Remember me"));
    await userEvent.type(screen.getByLabelText("Device name"), "phone");
    expect(screen.getByText("Kecske Adam,")).toBeDefined();

    await submit();

    await waitFor(() => expect(screen.getByText("Kecske, true")).toBeDefined());
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Kecske");
    expect(screen.getByLabelText<HTMLInputElement>("Remember me").checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("Device name").value).toBe("");
  });

  it("shows the error when the service call fails", async () => {
    serviceFunction.mockRejectedValue(new Error("Something broke."));
    renderWindow();

    await submit();

    await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Something broke."));
    expect(onSuccess).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(false));
  });

  describe("the backend's answer", () => {
    // It checked for a ResponseObject, but BaseService only cast the JSON to one, so nothing was ever shown (fixed
    // 2026-11-27)
    it("shows a success message", async () => {
      sendThroughBaseService();
      answerEveryRequestWith(200, { message: "Saved." });
      renderWindow();

      await submit();

      await waitFor(() => expect(LogTools.setSuccessNotification).toHaveBeenCalledWith("Saved."));
    });

    // BaseService shows it; showing it here too would show it twice
    it("leaves an error to BaseService, so it is shown once, and keeps what was typed", async () => {
      sendThroughBaseService();
      answerEveryRequestWith(409, { error: "Username already exists." });
      renderWindow();
      await userEvent.type(screen.getByLabelText("Name"), "kecske");

      await submit();

      await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(false));
      expect(LogTools.setErrorNotification).toHaveBeenCalledExactlyOnceWith("Username already exists.");
      expect(onSuccess).not.toHaveBeenCalled();
      expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("kecske");
    });

    it("says Server error! for an answer with nothing in it", async () => {
      sendThroughBaseService();
      answerEveryRequestWith(200, {});
      renderWindow();

      await submit();

      await waitFor(() => expect(LogTools.setErrorNotification).toHaveBeenCalledWith("Server error!"));
      expect(onSuccess).not.toHaveBeenCalled();
    });

    it("shows nothing for an answer with content", async () => {
      sendThroughBaseService();
      answerEveryRequestWith(200, { content: "0b1c2d3e-0000-4000-8000-000000000000" });
      renderWindow();

      await submit();

      await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      expect(LogTools.setSuccessNotification).not.toHaveBeenCalled();
      expect(LogTools.setErrorNotification).not.toHaveBeenCalled();
    });
  });

  // The entered values were a plain object, made again on every render that typing never caused, so these callbacks
  // only ever saw an empty one (fixed 2026-11-27)
  describe("fields that depend on what was entered", () => {
    it("checks a field again as it is typed in", async () => {
      renderWindow(WindowWithDependentFields);
      expect(screen.getByText("A name is required.")).toBeDefined();

      await userEvent.type(screen.getByLabelText("Name"), "k");
      expect(screen.queryByText("A name is required.")).toBeNull();

      await userEvent.clear(screen.getByLabelText("Name"));
      expect(screen.getByText("A name is required.")).toBeDefined();
    });

    it("follows a checkbox being ticked and unticked", async () => {
      renderWindow(WindowWithDependentFields);
      const deviceName = screen.getByLabelText<HTMLInputElement>("Device name");
      expect(deviceName.disabled).toBe(true);

      await userEvent.click(screen.getByLabelText("Remember me"));
      expect(screen.getByLabelText<HTMLInputElement>("Device name").disabled).toBe(false);

      await userEvent.click(screen.getByLabelText("Remember me"));
      expect(screen.getByLabelText<HTMLInputElement>("Device name").disabled).toBe(true);
    });
  });
});
