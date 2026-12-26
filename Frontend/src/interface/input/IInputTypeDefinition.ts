import type Icons from "../../enum/Icons";

export default interface IInputTypeDefinition {
  // Without one it only shows its value, which the form doesn't send
  typeText?: string;
  disabled?: boolean;
  multiple?: boolean;
  // What a checked checkbox sends; the browser's default "on" doesn't bind to a bool
  value?: string;
  icon?: keyof typeof Icons;
  // "field" without one
  fieldClass?: string;
}
