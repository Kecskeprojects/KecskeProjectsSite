export default interface IInputTypeDefinition {
  typeText: string;
  disabled?: boolean;
  multiple?: boolean;
  // What a checked checkbox sends; the browser's default "on" doesn't bind to a bool
  value?: string;
  // "field" without one
  fieldClass?: string;
}
