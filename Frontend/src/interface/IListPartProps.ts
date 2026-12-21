import type { ReactNode } from "react";

export default interface IListPartProps {
  // How many items it has
  length: number;
  // The items, on the page only while the part is near the screen
  children: ReactNode;
}
