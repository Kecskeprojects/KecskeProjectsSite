import type { ReactNode } from "react";
import type IWindowDescription from "./IWindowDescription";

export default interface IEditWindowBaseProps {
  windowDescription: IWindowDescription;
  responseHandler: (content?: unknown) => void;
  // Opens over the page, with a close button
  isDialog?: boolean;
  onClose?: () => void;
  // Shown between the title and the fields
  children?: ReactNode;
}
