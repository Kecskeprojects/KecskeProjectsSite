import type ResponseObject from "../../models/ResponseObject";
import type IInputForEdit from "../input/IInputForEdit";
import type IWindowButton from "./IWindowButton";

// T is the JSON shape of the answer's content
export default interface IWindowDescription<T = unknown> {
  title: string;
  // A sentence or two under the title
  lead?: string;
  inputArray: Array<IInputForEdit>;
  serviceFunction: (data: FormData) => Promise<ResponseObject<T>>;
  className?: string;
  buttonText?: string;
  // In a row below the main button; they send none of the fields
  extraButtons?: Array<IWindowButton<T>>;
}
