import type IFileDirectoryJson from "../interface/IFileDirectoryJson";

export default class FileDirectoryData {
  Name: string;
  CreatedAtUtc: Date;
  SubPath: string;

  constructor(data: IFileDirectoryJson) {
    this.Name = data.name;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    // The backend declares it nullable (string?), though it fills it for every file directory
    this.SubPath = data.subPath ?? "";
  }
}
