import type { ReactNode } from "react";

export default interface IListPartProps {
  // How many items it has
  length: number;
  // Whether it has its items on the page from the start: the first part, as every page starts at its top
  startsNear: boolean;
  // The items, on the page only while the part is near the screen
  children: ReactNode;
}
