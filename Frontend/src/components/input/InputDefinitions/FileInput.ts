import InputTypesEnum from "../../../enum/InputTypesEnum";
import type IInputDefinition from "../../../interface/input/IInputTypeDefinition";

export default class FileInput implements IInputDefinition {
  name: string;
  typeText: string;
  fieldClass: string;

  constructor() {
    this.name = InputTypesEnum.File;
    this.typeText = InputTypesEnum.File;
    this.fieldClass = "file-field";
  }
}
