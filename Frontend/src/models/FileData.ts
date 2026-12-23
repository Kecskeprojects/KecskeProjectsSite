import FileTypeEnum from "../enum/files/FileTypeEnum";
import FileTypeIcons from "../enum/files/FileTypeIcons";
import SortOptions from "../enum/list/SortOptions";
import type IFileJson from "../interface/json/IFileJson";
import type IListItem from "../interface/list/IListItem";
import FileRouteTools from "../tools/files/FileRouteTools";
import FileTools from "../tools/files/FileTools";
import FormatTools from "../tools/FormatTools";

export default class FileData implements IListItem {
  Name: string;
  Extension: string;
  // One of FileTypeEnum
  Type: string;
  SizeInBytes: number;
  CreatedAtUtc: Date;
  // The path of the file directory it is in
  FileDirectoryPath: string;
  // Once the backend knows them: a video's length, and a picture's size
  LengthInSeconds?: number;
  Width?: number;
  Height?: number;
  // What a list shows
  Key: string;
  Details: string;
  CardDetails: string;
  DetailsTitle: string;
  Icon: IListItem["Icon"];
  IconCaption: string;
  PictureAddress?: string;
  Address: string;
  DownloadAddress: string;

  constructor(data: IFileJson) {
    this.Name = data.name;
    this.Extension = data.extension;
    this.Type = FileTools.getType(data.extension);
    this.SizeInBytes = data.sizeInBytes;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.FileDirectoryPath = data.fileDirectoryPath;
    this.LengthInSeconds = data.lengthInSeconds ?? undefined;
    this.Width = data.width ?? undefined;
    this.Height = data.height ?? undefined;

    this.Key = `${data.fileDirectoryPath}/${data.name}`;
    // Without the type, which the picture already shows
    this.CardDetails = [
      ...this.getMediaDetails(),
      FormatTools.size(this.SizeInBytes),
      FormatTools.date(this.CreatedAtUtc),
    ].join(" · ");
    this.Details = `${this.getTypeName()} · ${this.CardDetails}`;
    this.DetailsTitle = `Added ${FormatTools.dateTime(this.CreatedAtUtc)}`;
    this.Icon = FileTypeIcons[this.Type];
    this.IconCaption = data.extension;
    this.PictureAddress = data.hasThumbnail
      ? FileRouteTools.getBackendThumbnailAddress(data.fileDirectoryPath, data.name)
      : undefined;
    this.Address = FileRouteTools.getViewerAddress(data.fileDirectoryPath, data.name);
    this.DownloadAddress = FileRouteTools.getBackendFileAddress(data.fileDirectoryPath, data.name);
  }

  getSortValue(sort: string): string | number {
    switch (sort) {
      case SortOptions.CreatedOn.name:
        return this.CreatedAtUtc.getTime();
      case SortOptions.Size.name:
        return this.SizeInBytes;
      default:
        return this.Name;
    }
  }

  // A file of no known type goes by its extension, such as "ZIP"
  private getTypeName(): string {
    const isNamedByExtension = this.Type === FileTypeEnum.Other && this.Extension.length > 1;
    return isNamedByExtension ? this.Extension.substring(1).toUpperCase() : this.Type;
  }

  // A video's length or a picture's size, once the backend knows it
  private getMediaDetails(): Array<string> {
    if (this.Type === FileTypeEnum.Video && this.LengthInSeconds !== undefined) {
      return [FormatTools.length(this.LengthInSeconds)];
    }

    if (this.Type === FileTypeEnum.Image && this.Width !== undefined && this.Height !== undefined) {
      return [FormatTools.pictureSize(this.Width, this.Height)];
    }

    return [];
  }
}
