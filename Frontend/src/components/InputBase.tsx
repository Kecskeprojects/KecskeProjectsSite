import type { JSX } from "react";
import InputTypes from "../enum/InputTypes";
import type IInputForEdit from "../interface/input/IInputForEdit";
import type IInputTypeDefinition from "../interface/input/IInputTypeDefinition";
import Icon from "./Icon";

export default function InputBase(
  props: IInputForEdit & {
    editedItem: Record<string, string>;
    onUpdate: (key: string, value: string) => void;
  },
): JSX.Element | null {
  const isHidden = props.isHidden ? props.isHidden(props.name, props.editedItem) : false;
  if (isHidden) {
    return null;
  }

  const isDisabled = props.isDisabled ? props.isDisabled(props.name, props.editedItem) : false;

  const validationMessage = props.validation ? props.validation(props.name, props.editedItem) : undefined;

  const type: IInputTypeDefinition = isDisabled ? InputTypes.Disabled : props.inputType;

  function innerUpdatedHandler(e: React.InputEvent<HTMLInputElement>) {
    e.preventDefault();

    const input = e.currentTarget;
    // A checkbox's value is always "true"; unticked, it counts as empty, as the form sends nothing
    const value = input.type === "checkbox" && !input.checked ? "" : input.value;

    props.onUpdate(input.name, value);
  }

  function renderInput(): JSX.Element {
    // The placeholder is never seen: the CSS tells an empty text field by it
    return (
      <input
        onInput={innerUpdatedHandler}
        id={props.name}
        name={props.name}
        type={type.typeText}
        disabled={type.disabled}
        multiple={type.multiple}
        value={type.value}
        defaultValue={type.value ? undefined : props.startValue}
        defaultChecked={props.startValue === "true"}
        placeholder=" "
        required={props.isRequired}
        minLength={props.minLength}
        maxLength={props.maxLength}
        autoComplete={props.autoComplete}
      />
    );
  }

  return (
    <div>
      {/* The label comes after the input, so the CSS can style it by the input's state */}
      <div className={type.fieldClass ?? "field"}>
        {type.typeText ? renderInput() : <output id={props.name}>{props.startValue}</output>}
        <label htmlFor={props.name}>{props.label}</label>
        {type.icon ? <Icon name={type.icon} /> : null}
      </div>
      {validationMessage ? <span className="field-error">{validationMessage}</span> : null}
    </div>
  );
}
