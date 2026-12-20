import type IListItemView from "./IListItemView";

// What a List needs to know of its items. The data types implement it, so each one describes itself in both layouts
export default interface IListItem {
  // Its own in the list
  Key: string;
  // Its title. Items that are otherwise alike go by it
  Name: string;
  // The items with a lower number come first, whatever the order is
  SortGroup: number;
  // What it is ordered by, for the name of an ISortOption
  getSortValue: (sort: string) => string | number;
  // In the list layout
  getRow: () => IListItemView;
  // In the grid layout
  getCard: () => IListItemView;
}
