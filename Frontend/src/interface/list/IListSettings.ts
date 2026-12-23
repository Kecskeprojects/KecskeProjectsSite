import type IListItem from "./IListItem";
import type ISortOption from "./ISortOption";

// A list's order, its direction and its layout, as useListSettings keeps them
export default interface IListSettings {
  // The orders the list offers; without any, the items stay in the order they come in
  sortOptions: Array<ISortOption>;
  // The current one; nothing without any
  sortOption?: ISortOption;
  isDescending: boolean;
  isGrid: boolean;
  // Each order starts in its own direction
  changeSort: (option: ISortOption) => void;
  reverse: () => void;
  changeLayout: (isGrid: boolean) => void;
  // In the current order
  sort: <T extends IListItem>(items: Array<T>) => Array<T>;
}
