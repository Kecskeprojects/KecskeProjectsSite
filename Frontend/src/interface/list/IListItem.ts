import type IIconProps from "../IIconProps";

export default interface IListItem {
  Key: string;
  Name: string;
  Details: string;
  // Shorter, as a card is narrow. Without them, a card shows Details
  CardDetails?: string;
  // The tooltip of Details and CardDetails
  DetailsTitle?: string;
  // Without one, the name's first letter
  Icon?: IIconProps["name"];
  IconCaption?: string;
  // Drawn over the icon, which shows until it has loaded, and stays if there is none
  PictureAddress?: string;
  // Without one, it isn't a link
  Address?: string;
  // Without one, it has an arrow in place of the download button
  DownloadAddress?: string;
  ClassName?: string;
  // The sort is the name of an ISortOption. Without it, the name counts
  getSortValue?: (sort: string) => string | number;
}
