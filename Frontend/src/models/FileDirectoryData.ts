import SortOptions from "../enum/list/SortOptions";
import type IFileDirectoryJson from "../interface/json/IFileDirectoryJson";
import type IListItem from "../interface/list/IListItem";
import type IListItemView from "../interface/list/IListItemView";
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
  // Before the files
  SortGroup = 0;

  constructor(data: IFileDirectoryJson) {
    this.Name = data.name;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.Path = data.path;
    this.Roles = data.roles;
    this.ItemCount = data.itemCount;
  }

  get Key(): string {
    return this.Path;
  }

  // The ones on the first level are the categories
  get IsCategory(): boolean {
    return !this.Path.includes("/");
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

  getRow(): IListItemView {
    return {
      details: [FormatTools.itemCount(this.ItemCount)],
      // A category has its letter, as in the sidebar
      icon: this.IsCategory ? undefined : "fileDirectory",
      address: FileRouteTools.getPageAddress(this.Path),
      className: "file-directory",
    };
  }

  getCard(): IListItemView {
    return this.getRow();
  }
}
