import type IListItem from "./IListItem";
import type IListSettings from "./IListSettings";

export default interface IListProps {
  // Its order and layout, which its toolbar changes
  settings: IListSettings;
  // As they are to be shown (settings.sort). Nothing until they are loaded
  items?: Array<IListItem>;
  // In place of the items when there are none
  emptyText: string;
}
