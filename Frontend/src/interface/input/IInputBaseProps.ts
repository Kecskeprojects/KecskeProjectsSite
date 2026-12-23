import type IInputForEdit from "./IInputForEdit";

export default interface IInputBaseProps extends IInputForEdit {
  editedItem: Record<string, string>;
  // The input itself is for the files picked in a file input
  updatedHandler: (key: string, value: string, input: HTMLInputElement) => void;
}
