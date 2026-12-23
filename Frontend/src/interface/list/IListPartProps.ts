import type { ReactNode } from "react";

export default interface IListPartProps {
  length: number;
  // The first part, as every page starts at its top
  startsNear: boolean;
  // On the page only while the part is near the screen
  children: ReactNode;
}
