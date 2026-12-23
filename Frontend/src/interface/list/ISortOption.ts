export default interface ISortOption {
  // The items and the device know it by this, so it stays when the label changes
  name: string;
  label: string;
  isDescendingByDefault: boolean;
}
