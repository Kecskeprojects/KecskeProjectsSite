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
  // Drawn over the icon, which shows until it has loaded, and stays if there is none
  pictureAddress?: string;
  // Where it leads: a page, or a file in the viewer
  address: string;
  // The file its download button saves. Without one, it has an arrow
  downloadAddress?: string;
  // For the CSS
  className?: string;
}
