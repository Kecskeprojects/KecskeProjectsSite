import type { ReactNode } from "react";

export default interface IListPartProps {
  // How many items it has
  length: number;
  // The items; nothing until they are loaded
  children?: ReactNode;
}
