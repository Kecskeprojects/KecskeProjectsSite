import type IInputForEdit from "./IInputForEdit";

export default interface IInputBaseProps extends IInputForEdit {
  editedItem: Record<string, string>;
  updatedHandler: (key: string, value: string) => void;
}
