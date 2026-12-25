import type { ReactNode } from "react";
import type ResponseObject from "../../models/ResponseObject";
import type IWindowDescription from "./IWindowDescription";

export default interface IEditWindowBaseProps<T = unknown> {
  windowDescription: IWindowDescription<T>;
  // The answer's message is already shown
  onSuccess?: (response: ResponseObject<T>) => void;
  // Opens over the page, with a close button
  isDialog?: boolean;
  onClose?: () => void;
  // Shown between the title and the fields
  children?: ReactNode;
}
