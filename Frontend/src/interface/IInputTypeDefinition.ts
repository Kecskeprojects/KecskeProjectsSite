export default interface IInputTypeDefinition {
  name: string;
  typeText: string;
  disabled?: boolean;
  multiple?: boolean;
  // What a checked checkbox sends in the form. Without it the browser sends "on", which the backend can't read as a bool
  value?: string;
}
