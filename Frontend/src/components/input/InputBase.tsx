import type { JSX } from "react";
import InputTypesEnum from "../../enum/InputTypesEnum";
import type IInputBaseProps from "../../interface/input/IInputBaseProps";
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

  const type = InputTypeDefinitions.getType(
    isDisabled ? InputTypesEnum.Disabled : props.inputType,
  );

  function innerUpdatedHandler(e: React.InputEvent<HTMLInputElement>) {
    e.preventDefault();

    const input = e.currentTarget;
    // A checkbox's value is always "true"; unticked, it counts as empty, as the form sends nothing
    const value = input.type === "checkbox" && !input.checked ? "" : input.value;

    props.updatedHandler(input.name, value, input);
  }

  function renderInput(): JSX.Element {
    if (!type) {
      return <></>;
    }

    // The label's htmlFor points at the id, so clicking the label focuses the input. The placeholder is never seen: the
    // CSS tells an empty text field by it
    return (
      <input
        onInput={innerUpdatedHandler}
        id={props.name}
        name={props.name}
        type={type.typeText}
        disabled={type.disabled}
        multiple={type.multiple}
        value={type.value}
        placeholder=" "
        required={props.isRequired}
        minLength={props.minLength}
        maxLength={props.maxLength}
        autoComplete={props.autoComplete}
      />
    );
  }

  return (
    <div className={props.className}>
      {/* The label comes after the input, so the CSS can style it by the input's state */}
      <div className={type?.fieldClass ?? "field"}>
        {renderInput()}
        <label htmlFor={props.name}>{props.label}</label>
      </div>
      {validationMessage ? <span className="field-error">{validationMessage}</span> : <></>}
    </div>
  );
}
