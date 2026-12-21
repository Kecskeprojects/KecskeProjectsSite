import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputDefinition from "../../../interface/input/IInputTypeDefinition";

export default class MultiFileInput implements IInputDefinition {
  name: string;
  typeText: string;
  multiple?: boolean | undefined;
  fieldClass: string;

  constructor() {
    this.name = InputTypesEnum.MultiFile;
    this.typeText = InputTypesEnum.File;
    this.multiple = true;
    this.fieldClass = "file-field";
  }
}
