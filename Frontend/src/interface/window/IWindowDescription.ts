import type IInputForEdit from "../input/IInputForEdit";
import type IWindowButton from "./IWindowButton";

export default interface IWindowDescription {
  title: string;
  // A sentence or two under the title
  lead?: string;
  inputArray: Array<IInputForEdit>;
  serviceFunction: (data: FormData) => Promise<unknown>;
  className?: string;
  buttonText?: string;
  // In a row below the main button; they send none of the fields
  extraButtons?: Array<IWindowButton>;
}
