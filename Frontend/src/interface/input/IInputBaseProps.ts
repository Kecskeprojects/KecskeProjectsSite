import type IInputForEdit from "./IInputForEdit";

export default interface IInputBaseProps extends IInputForEdit {
  editedItem: Record<string, string>;
  // The input itself is for the files picked in a file input
  onUpdate: (key: string, value: string, input: HTMLInputElement) => void;
}
