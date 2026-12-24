import type IListItem from "./IListItem";
import type IListSettings from "./IListSettings";

export default interface IListProps {
  // Without them, always rows, and no toolbar
  settings?: IListSettings;
  // In their order already (settings.sort). Nothing until they are loaded
  items?: Array<IListItem>;
  emptyText: string;
  // Gives each item a button to remove it
  onRemove?: (item: IListItem) => void;
}
