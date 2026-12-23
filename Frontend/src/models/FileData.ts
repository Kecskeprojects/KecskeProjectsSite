import FileTypeEnum from "../enum/files/FileTypeEnum";
import FileTypeIcons from "../enum/files/FileTypeIcons";
import SortOptions from "../enum/list/SortOptions";
import type IFileJson from "../interface/json/IFileJson";
import type IListItem from "../interface/list/IListItem";
import type IListItemView from "../interface/list/IListItemView";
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
  HasThumbnail: boolean;
  // Once the backend knows them: a video's length, and a video's or a picture's size
  LengthInSeconds?: number;
  Width?: number;
  Height?: number;
  // After the file directories
  SortGroup = 1;

  constructor(data: IFileJson) {
    this.Name = data.name;
    this.Extension = data.extension;
    this.Type = FileTools.getType(data.extension);
    this.SizeInBytes = data.sizeInBytes;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.FileDirectoryPath = data.fileDirectoryPath;
    this.HasThumbnail = data.hasThumbnail;
    this.LengthInSeconds = data.lengthInSeconds ?? undefined;
    this.Width = data.width ?? undefined;
    this.Height = data.height ?? undefined;
  }

  get Key(): string {
    return `${this.FileDirectoryPath}/${this.Name}`;
  }

  // A file of no known type goes by its extension, such as "ZIP"
  get TypeName(): string {
    const isNamedByExtension = this.Type === FileTypeEnum.Other && this.Extension.length > 1;
    return isNamedByExtension ? this.Extension.substring(1).toUpperCase() : this.Type;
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

  getRow(): IListItemView {
    return {
      details: [this.TypeName, ...this.getMediaDetails(), FormatTools.size(this.SizeInBytes), FormatTools.date(this.CreatedAtUtc)],
      detailsTitle: `Added ${FormatTools.dateTime(this.CreatedAtUtc)}`,
      icon: FileTypeIcons[this.Type],
      iconCaption: this.Extension,
      pictureAddress: this.HasThumbnail ? FileRouteTools.getBackendThumbnailAddress(this.FileDirectoryPath, this.Name) : undefined,
      address: FileRouteTools.getViewerAddress(this.FileDirectoryPath, this.Name),
      downloadAddress: FileRouteTools.getBackendFileAddress(this.FileDirectoryPath, this.Name),
    };
  }

  // A card is narrow, and its picture already shows the type
  getCard(): IListItemView {
    return {
      ...this.getRow(),
      details: [...this.getMediaDetails(), FormatTools.size(this.SizeInBytes), FormatTools.date(this.CreatedAtUtc)],
    };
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
