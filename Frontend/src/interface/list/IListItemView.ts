import type IIconProps from "../IIconProps";

// What a row or a card shows beside the item's name
export default interface IListItemView {
  // Below the name, such as the size and the date
  details: Array<string>;
  // The tooltip of the details
  detailsTitle?: string;
  // Its picture. Without one, the name's first letter
  icon?: IIconProps["name"];
  // Below the icon
  iconCaption?: string;
  // The page it leads to, with the whole item as the link
  address?: string;
  // The file its download button saves
  downloadAddress?: string;
  // For the CSS
  className?: string;
}
