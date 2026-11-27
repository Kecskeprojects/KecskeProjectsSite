import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputDefinition from "../../../interface/IInputTypeDefinition";

export default class DisabledInput implements IInputDefinition {
  name: string;
  typeText: string;
  disabled: boolean;

  constructor() {
    this.name = InputTypesEnum.Disabled;
    this.typeText = InputTypesEnum.Text;
    this.disabled = true;
  }
}
