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

  const type = InputTypeDefinitions.getType(
    isDisabled ? InputTypesEnum.Disabled : props.inputType,
  );
  const isCheckbox = type?.typeText === InputTypesEnum.Checkbox;
  const isFile = type?.typeText === InputTypesEnum.File;

  function innerUpdatedHandler(e: React.InputEvent<HTMLInputElement>) {
    e.preventDefault();

    const input = e.currentTarget;
    // A checkbox's value is always "true"; unticked, it counts as empty, as the form sends nothing
    const value = input.type === "checkbox" && !input.checked ? "" : input.value;

    props.updatedHandler(input.name, value);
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
        placeholder={isCheckbox || isFile ? undefined : " "}
        required={props.isRequired}
        minLength={props.minLength}
        maxLength={props.maxLength}
        autoComplete={props.autoComplete}
      />
    );
  }

  function renderInputWithLabel(): JSX.Element {
    if (isCheckbox) {
      return (
        <label className="toggle" htmlFor={props.name}>
          {renderInput()}
          <span className="toggle-switch"></span>
          {props.label}
        </label>
      );
    }

    const label = <label htmlFor={props.name}>{props.label}</label>;

    // A text field's label lies inside it, and comes after the input so the CSS can move it out of the text's way
    return type && !isFile ? (
      <div className="field">
        {renderInput()}
        {label}
      </div>
    ) : (
      <>
        {label}
        {renderInput()}
      </>
    );
  }

  return (
    <div className={props.className}>
      {renderInputWithLabel()}
      {validationMessage ? <span className="field-error">{validationMessage}</span> : <></>}
    </div>
  );
}
