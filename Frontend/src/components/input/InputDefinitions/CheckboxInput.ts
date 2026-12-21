import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputDefinition from "../../../interface/input/IInputTypeDefinition";

// Checked, the form sends "true"; unchecked, nothing, which the backend reads as false
export default class CheckboxInput implements IInputDefinition {
  name: string;
  typeText: string;
  value: string;
  fieldClass: string;

  constructor() {
    this.name = InputTypesEnum.Checkbox;
    this.typeText = InputTypesEnum.Checkbox;
    this.value = "true";
    this.fieldClass = "toggle";
  }
}
