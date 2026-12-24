import type IListItem from "./IListItem";

export default interface IListItemProps {
  item: IListItem;
  isGrid: boolean;
  onRemove?: (item: IListItem) => void;
}
