import type ResponseObject from "../../models/ResponseObject";
import type IInputForEdit from "../input/IInputForEdit";
import type IWindowButton from "./IWindowButton";

// T is the JSON shape of the answer's content
export default interface IWindowDescription<T = unknown> {
  serviceFunction: (data: FormData) => Promise<ResponseObject<T>>;
  getTitle: () => string;
  // A sentence or two under the title
  getLead?: () => string;
  getButtonText?: () => string;
  getInputArray: () => Array<IInputForEdit>;
  // In a row below the main button; they send none of the fields
  getExtraButtons?: () => Array<IWindowButton<T>>;
}
