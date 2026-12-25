import type { ReactNode } from "react";
import type IListProps from "./list/IListProps";

export default interface IAdminPageProps extends IListProps {
  title: string;
  lead: string;
  listTitle?: string;
  // Shown between the title and the list
  children?: ReactNode;
}
