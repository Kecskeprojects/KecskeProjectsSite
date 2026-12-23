import type IListItem from "./IListItem";
import type IListSettings from "./IListSettings";

export default interface IListProps {
  settings: IListSettings;
  // In their order already (settings.sort). Nothing until they are loaded
  items?: Array<IListItem>;
  emptyText: string;
}
