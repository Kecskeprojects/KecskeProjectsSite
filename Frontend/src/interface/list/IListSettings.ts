import type IListItem from "./IListItem";
import type ISortOption from "./ISortOption";

export default interface IListSettings {
  // Without any, the items stay in the order they come in
  sortOptions: Array<ISortOption>;
  sortOption?: ISortOption;
  isDescending: boolean;
  isGrid: boolean;
  changeSort: (option: ISortOption) => void;
  reverse: () => void;
  changeLayout: (isGrid: boolean) => void;
  sort: <T extends IListItem>(items: Array<T>) => Array<T>;
}
