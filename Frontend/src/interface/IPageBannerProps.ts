import type { ReactNode } from "react";

export default interface IPageBannerProps {
  // Nothing on the page of the categories
  path?: string;
  details?: string;
  // The buttons at the end
  children?: ReactNode;
}
