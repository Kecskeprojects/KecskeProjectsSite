// An order that a List offers
export default interface ISortOption {
  // As the items (IListItem.getSortValue) and the device know it
  name: string;
  label: string;
  // The largest or the latest first
  isDescending?: boolean;
}
