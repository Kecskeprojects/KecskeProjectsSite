import type IDirectoryDataJson from "../interface/IDirectoryDataJson";

export default class DirectoryData {
  Name: string;
  CreatedAtUtc: Date;
  SubPath: string;

  constructor(data: IDirectoryDataJson) {
    this.Name = data.name;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    // The backend declares it nullable (string?), though it fills it for every folder
    this.SubPath = data.subPath ?? "";
  }
}
