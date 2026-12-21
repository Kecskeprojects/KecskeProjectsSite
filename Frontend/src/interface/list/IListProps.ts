import type IListItem from "./IListItem";
import type ISortOption from "./ISortOption";

export default interface IListProps {
  // The device remembers the order, its direction and the layout by it, so lists of the same kind share them
  name: string;
  // Nothing until they are loaded
  items?: Array<IListItem>;
  // The first one is the default. Without any, the items stay in the order they come in
  sortOptions?: Array<ISortOption>;
  // In place of the items when there are none
  emptyText: string;
}
