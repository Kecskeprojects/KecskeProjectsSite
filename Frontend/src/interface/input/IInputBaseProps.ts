import type IInputForEdit from "./IInputForEdit";

export default interface IInputBaseProps extends IInputForEdit {
  editedItem: Record<string, string>;
  onUpdate: (key: string, value: string) => void;
}
