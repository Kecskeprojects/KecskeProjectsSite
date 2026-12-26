import type IWindowDescription from "./IWindowDescription";

export default interface IEditWindowBaseProps<T = unknown> {
  windowDescription: IWindowDescription<T>;
  // Gets the answer's content. Its message is already shown
  onSuccess?: (content?: T) => void;
  // Opens over the page, with a close button
  isDialog?: boolean;
  // Also after a success. Whoever put the dialog on the page takes it off
  onClose?: () => void;
}
