import type ISortOption from "./ISortOption";

export default interface IListToolbarProps {
  // The orders the list offers; without any, there are no buttons for them
  sortOptions: Array<ISortOption>;
  // The current one, and its direction
  sortOption?: ISortOption;
  isDescending: boolean;
  isGrid: boolean;
  onSortChange: (option: ISortOption) => void;
  onReverse: () => void;
  onLayoutChange: (layout: string) => void;
}
