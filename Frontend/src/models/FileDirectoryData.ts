import SortOptions from "../enum/list/SortOptions";
import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IListItem from "../interface/list/IListItem";
import FileRouteTools from "../tools/files/FileRouteTools";
import FormatTools from "../tools/FormatTools";

export default class FileDirectoryData implements IListItem {
  Name: string;
  CreatedAtUtc: Date;
  // Such as "Videos/2024"
  Path: string;
  // Who it is shared with, if it is shared itself. Empty also when that is everyone
  Roles: Array<string>;
  ItemCount: number;
  // The ones on the first level are the categories
  IsCategory: boolean;
  // What a list shows
  Key: string;
  Details: string;
  CardDetails: string;
  Icon: IListItem["Icon"];
  Address: string;
  ClassName = "file-directory";

  constructor(data: IFileDirectoryJson) {
    this.Name = data.name;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.Path = data.path;
    this.Roles = data.roles;
    this.ItemCount = data.itemCount;
    this.IsCategory = !data.path.includes("/");

    this.Key = data.path;
    this.Details = FormatTools.itemCount(data.itemCount);
    this.CardDetails = this.Details;
    // A category has its letter, as in the sidebar
    this.Icon = this.IsCategory ? undefined : "fileDirectory";
    this.Address = FileRouteTools.getPageAddress(data.path);
  }

  getSortValue(sort: string): string | number {
    switch (sort) {
      case SortOptions.CreatedOn.name:
        return this.CreatedAtUtc.getTime();
      case SortOptions.Size.name:
        // Not known
        return 0;
      default:
        return this.Name;
    }
  }
}
