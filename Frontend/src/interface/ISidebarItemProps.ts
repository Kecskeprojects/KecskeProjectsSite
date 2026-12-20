import type { ReactNode } from "react";

export default interface ISidebarItemProps {
  address: string;
  label: string;
  // An icon or a letter tile
  picture: ReactNode;
  // Shown at the end of the line
  count?: number;
  isCurrent: boolean;
  // The current page is this one, or somewhere inside it
  isOnCurrentPath?: boolean;
}
