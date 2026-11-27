import type { JSX } from "react";
import InputTypesEnum from "../../enum/InputTypesEnum";
import type IInputBaseProps from "../../interface/IInputBaseProps";
import InputTypeDefinitions from "./InputTypeDefinitions";

export default function InputBase(props: IInputBaseProps): JSX.Element {
  const isHidden = props.isHidden
    ? props.isHidden(props.name, props.editedItem)
    : false;
  if (isHidden) {
    return <></>;
  }

  // A disabled field keeps its label and its place in the form; only the input itself changes
  const isDisabled = props.isDisabled
    ? props.isDisabled(props.name, props.editedItem)
    : false;

  const validationMessage = props.validation
    ? props.validation(props.name, props.editedItem)
    : undefined;

  function innerUpdatedHandler(e: React.InputEvent<HTMLInputElement>) {
    e.preventDefault();

    const input = e.currentTarget;
    // A checkbox's value never changes ("true"), only whether it is ticked. Unticked it counts as empty, as the form
    // sends nothing for it
    const value = input.type === "checkbox" && !input.checked ? "" : input.value;

    props.updatedHandler(input.name, value);
  }

  function renderInput(): JSX.Element {
    const type = InputTypeDefinitions.getType(
      isDisabled ? InputTypesEnum.Disabled : props.inputType,
    );

    if (!type) {
      return <></>;
    }

    // The id is what the label's htmlFor points at, so clicking the label focuses the input, and a screen reader
    // reads the label with it
    return (
      <input
        onInput={innerUpdatedHandler}
        id={props.name}
        name={props.name}
        type={type.typeText}
        disabled={type.disabled}
        multiple={type.multiple}
        value={type.value}
      />
    );
  }

  return (
    <div className={"" + (props.className ? ` ${props.className}` : "")}>
      <label htmlFor={props.name}>{props.label}</label>
      {renderInput()}
      {validationMessage ? <span>{validationMessage}</span> : <></>}
    </div>
  );
}
