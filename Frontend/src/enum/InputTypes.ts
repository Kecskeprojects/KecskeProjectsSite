import type IInputTypeDefinition from "../interface/input/IInputTypeDefinition";

const InputTypes = {
  Text: { typeText: "text" },
  Password: { typeText: "password" },
  File: { typeText: "file", fieldClass: "file-field" },
  DropArea: { typeText: "file", multiple: true, icon: "upload", fieldClass: "drop-area" },
  Disabled: { typeText: "text", disabled: true },
  Checkbox: { typeText: "checkbox", value: "true", fieldClass: "toggle" },
  Information: { fieldClass: "information" },
} satisfies Record<string, IInputTypeDefinition>;

export default InputTypes;
