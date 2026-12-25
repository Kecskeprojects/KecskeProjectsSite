import type IFileDirectoryRowJson from "../interface/json/IFileDirectoryRowJson";
import type IListItem from "../interface/list/IListItem";

export default class FileDirectoryRowData implements IListItem {
  // The path, such as "Videos/Private"
  Name: string;
  Roles: Array<string>;
  IsMissing: boolean;
  Key: string;
  Details: string;
  CardDetails: string;
  Icon: IListItem["Icon"];

  constructor(data: IFileDirectoryRowJson) {
    this.Name = data.path;
    this.Roles = data.roles;
    this.IsMissing = data.isMissing;

    this.Key = data.path;
    this.Details = data.roles.length > 0 ? data.roles.join(" · ") : "Every account";
    if (data.isMissing) {
      this.Details = `Not found on the drive · ${this.Details}`;
    }

    this.CardDetails = this.Details;
    // A category has its letter, as in the sidebar
    this.Icon = data.path.includes("/") ? "fileDirectory" : undefined;
  }

  getSortValue(): string {
    return this.Name;
  }
}
