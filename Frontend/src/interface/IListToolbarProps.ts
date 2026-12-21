import type ISortOption from "./ISortOption";

export default interface IListToolbarProps {
  // The orders the list offers; without any, there are no buttons for them
  sortOptions: Array<ISortOption>;
  // The current one
  sortOption?: ISortOption;
  isGrid: boolean;
  onSortChange: (name: string) => void;
  onLayoutChange: (layout: string) => void;
}
