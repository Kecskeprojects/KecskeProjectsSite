import type IIconProps from "../IIconProps";

// What a List needs to know of its items, and what it shows of them. The data types implement it, so each one describes itself
export default interface IListItem {
  // Its own in the list
  Key: string;
  // Its title. Items that are otherwise alike go by it
  Name: string;
  // Below the name in a row, such as the size and the date
  Details: string;
  // The same in a card, which is narrow
  CardDetails: string;
  // The tooltip of both
  DetailsTitle?: string;
  // Its picture. Without one, the name's first letter
  Icon?: IIconProps["name"];
  // Below the icon
  IconCaption?: string;
  // Drawn over the icon, which shows until it has loaded, and stays if there is none
  PictureAddress?: string;
  // Where it leads: a page, or a file in the viewer
  Address: string;
  // The file its download button saves. Without one, it has an arrow
  DownloadAddress?: string;
  // For the CSS
  ClassName?: string;
  // What it is ordered by, for the name of an ISortOption
  getSortValue: (sort: string) => string | number;
}
