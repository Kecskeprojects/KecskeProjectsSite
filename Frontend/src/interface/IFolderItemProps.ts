import type { ReactNode } from "react";

export default interface IFolderItemProps {
  path: string;
  name: string;
  // An icon or a letter tile
  picture: ReactNode;
}
