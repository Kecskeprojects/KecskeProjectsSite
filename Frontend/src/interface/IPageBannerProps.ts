import type { ReactNode } from "react";

export default interface IPageBannerProps {
  // Of the file directory; nothing on the page of the categories
  path?: string;
  // Below the name; nothing until it is known
  details?: string;
  // The buttons at the end
  children?: ReactNode;
}
