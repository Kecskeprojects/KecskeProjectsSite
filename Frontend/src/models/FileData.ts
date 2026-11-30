import FileTypeEnum from "../enum/FileTypeEnum";
import type IFileDataJson from "../interface/IFileDataJson";

export default class FileData {
  Extension: string;
  Name: string;
  SizeInMb: number;
  SizeInGb: number;
  CreatedAtUtc: Date;
  Identifier: string;
  SubPath: string;
  Type: string;

  constructor(data: IFileDataJson) {
    this.Name = data.name;
    this.SizeInMb = data.sizeInMb;
    this.SizeInGb = data.sizeInGb;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.Identifier = data.identifier;
    // The backend declares these nullable (string?), though it fills both for every file
    this.Extension = data.extension ?? "";
    this.SubPath = data.subPath ?? "";

    // Phones and cameras often name files in upper case (".MP4", ".JPG")
    switch (data.extension?.toLowerCase()) {
      case ".mp4":
      case ".mkv":
        this.Type = FileTypeEnum.Video;
        break;
      case ".png":
      case ".jpg":
        this.Type = FileTypeEnum.Image;
        break;
      case ".txt":
        this.Type = FileTypeEnum.Other;
        break;
      default:
        this.Type = FileTypeEnum.Unknown;
        break;
    }
  }
}
