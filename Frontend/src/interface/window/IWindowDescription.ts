import type IInputForEdit from "../input/IInputForEdit";

export default interface IWindowDescription {
  title: string;
  // A sentence or two under the title
  lead?: string;
  inputArray: Array<IInputForEdit>;
  serviceFunction: (data: FormData) => Promise<unknown>;
  className?: string;
  buttonText?: string;
  hasCloseFunctionality?: boolean;
}
