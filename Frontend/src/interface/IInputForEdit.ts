export default interface IInputForEdit {
  label: string;
  name: string;
  inputType: string;
  className?: string;
  validation?: (inputName: string, editedItem: Record<string, string>) => string;
  isHidden?: (inputName: string, editedItem: Record<string, string>) => boolean;
  isDisabled?: (inputName: string, editedItem: Record<string, string>) => boolean;
}
