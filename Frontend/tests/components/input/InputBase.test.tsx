// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import InputBase from "../../../src/components/input/InputBase";
import InputTypesEnum from "../../../src/enum/InputTypesEnum";
import type IInputBaseProps from "../../../src/interface/input/IInputBaseProps";

afterEach(cleanup);

const updatedHandler = vi.fn();

function renderField(props: Partial<IInputBaseProps> = {}): HTMLElement {
  const { container } = render(
    <InputBase label="Name" name="name" inputType={InputTypesEnum.Text} editedItem={{}} updatedHandler={updatedHandler} {...props} />,
  );
  return container;
}

describe("InputBase", () => {
  // The label pointed at an id the input didn't have, so it was linked to nothing (fixed 2026-11-27)
  it("links the label to its input", () => {
    renderField();

    const input = screen.getByLabelText<HTMLInputElement>("Name");
    expect(input.name).toBe("name");
  });

  it.each([
    [InputTypesEnum.Text, "text", false],
    [InputTypesEnum.Password, "password", false],
    [InputTypesEnum.File, "file", false],
    [InputTypesEnum.MultiFile, "file", true],
    [InputTypesEnum.Checkbox, "checkbox", false],
    [InputTypesEnum.Disabled, "text", false],
  ])("renders the %s type as an input of type %s", (inputType, expectedType, expectedMultiple) => {
    renderField({ inputType });

    const input = screen.getByLabelText<HTMLInputElement>("Name");
    expect(input.type).toBe(expectedType);
    expect(input.multiple).toBe(expectedMultiple);
    expect(input.disabled).toBe(inputType === InputTypesEnum.Disabled);
  });

  // Checked, the form sends "true", which the backend reads as a bool; the browser's default would be "on"
  it("gives a checkbox the value true", () => {
    renderField({ inputType: InputTypesEnum.Checkbox });

    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("true");
  });

  it("passes what is typed to the handler under the field's name", async () => {
    renderField();

    await userEvent.type(screen.getByLabelText("Name"), "kecske");

    expect(updatedHandler).toHaveBeenLastCalledWith("name", "kecske", screen.getByLabelText("Name"));
  });

  // A checkbox's value is always "true"; whether it is ticked is what the form's other fields may depend on
  it("passes a checkbox as true when ticked and empty when unticked", async () => {
    renderField({ inputType: InputTypesEnum.Checkbox });

    await userEvent.click(screen.getByLabelText("Name"));
    expect(updatedHandler).toHaveBeenLastCalledWith("name", "true", screen.getByLabelText("Name"));

    await userEvent.click(screen.getByLabelText("Name"));
    expect(updatedHandler).toHaveBeenLastCalledWith("name", "", screen.getByLabelText("Name"));
  });

  it("passes the input on, for the files picked in it", async () => {
    const files = [new File(["a"], "a.txt"), new File(["b"], "b.txt")];
    updatedHandler.mockReset();
    renderField({ inputType: InputTypesEnum.MultiFile });

    await userEvent.upload(screen.getByLabelText("Name"), files);

    expect(updatedHandler).toHaveBeenCalledTimes(1);
    const [, , input] = updatedHandler.mock.lastCall as [string, string, HTMLInputElement];
    expect(Array.from(input.files ?? [])).toEqual(files);
  });

  it("renders nothing for a hidden field, and asks with the field's name and the edited item", () => {
    const editedItem = { name: "kecske" };
    const isHidden = vi.fn().mockReturnValue(true);

    const container = renderField({ isHidden, editedItem });

    expect(container.innerHTML).toBe("");
    expect(isHidden).toHaveBeenCalledWith("name", editedItem);
  });

  // Disabled, it lost its label and could still be typed in (fixed 2026-11-27)
  it("keeps the label of a disabled field, which can't be typed in", () => {
    renderField({ isDisabled: () => true, className: "wide" });

    const input = screen.getByLabelText<HTMLInputElement>("Name");
    expect(input.disabled).toBe(true);
    expect(input.closest(".wide")).not.toBeNull();
  });

  it("passes the browser's checks and the password manager's hint to the input", () => {
    renderField({ isRequired: true, minLength: 6, maxLength: 100, autoComplete: "new-password" });

    const input = screen.getByLabelText<HTMLInputElement>("Name");
    expect(input.required).toBe(true);
    expect(input.minLength).toBe(6);
    expect(input.maxLength).toBe(100);
    expect(input.autocomplete).toBe("new-password");
  });

  // The CSS styles the label by the state of the input before it, and the class says how
  it.each([
    [InputTypesEnum.Text, "field"],
    [InputTypesEnum.Password, "field"],
    [InputTypesEnum.Checkbox, "toggle"],
    [InputTypesEnum.File, "file-field"],
    [InputTypesEnum.MultiFile, "file-field"],
  ])("puts the label of the %s type after the input, in a %s", (inputType, fieldClass) => {
    renderField({ inputType });

    const input = screen.getByLabelText("Name");
    expect(input.nextElementSibling).toBe(screen.getByText("Name"));
    expect(input.parentElement?.className).toBe(fieldClass);
  });

  // The CSS tells an empty text field by its placeholder
  it("gives a text field a placeholder that shows nothing", () => {
    renderField();

    expect(screen.getByLabelText<HTMLInputElement>("Name").placeholder).toBe(" ");
  });

  // Hidden from the keyboard, the checkbox couldn't be ticked without a mouse
  it("ticks a checkbox from the keyboard", async () => {
    renderField({ inputType: InputTypesEnum.Checkbox });

    await userEvent.tab();
    await userEvent.keyboard(" ");

    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Name" }).checked).toBe(true);
  });

  it("shows the validation message under the field", () => {
    renderField({ validation: () => "A name is required." });

    expect(screen.getByText("A name is required.")).toBeDefined();
  });

  it("shows the label but no input for a type it doesn't know", () => {
    renderField({ inputType: "date" });

    expect(screen.getByText("Name")).toBeDefined();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
