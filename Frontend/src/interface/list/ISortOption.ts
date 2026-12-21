// An order that a List offers
export default interface ISortOption {
  // What the items (IListItem.getSortValue) and the device know it by, so it stays when the label changes
  name: string;
  label: string;
  // The direction it starts in when picked: the largest or the latest first. A button reverses it
  isDescendingByDefault: boolean;
}
