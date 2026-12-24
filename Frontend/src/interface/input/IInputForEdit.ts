export default interface IInputForEdit {
  label: string;
  name: string;
  inputType: string;
  className?: string;
  // What the field has when the window opens; "true" for a ticked checkbox
  startValue?: string;
  // The browser checks these before the form is sent
  isRequired?: boolean;
  minLength?: number;
  maxLength?: number;
  // What a password manager fills in: "username", "current-password", "new-password"
  autoComplete?: string;
  validation?: (inputName: string, editedItem: Record<string, string>) => string;
  isHidden?: (inputName: string, editedItem: Record<string, string>) => boolean;
  isDisabled?: (inputName: string, editedItem: Record<string, string>) => boolean;
}
