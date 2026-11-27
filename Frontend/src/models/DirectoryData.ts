export default class DirectoryData {
  Name: string;
  CreatedAtUtc: Date;
  SubPath: string;

  constructor(data: any) {
    this.Name = data.name;
    // The backend sends an ISO string in UTC (ending in "Z")
    this.CreatedAtUtc = new Date(data.createdAtUtc);
    this.SubPath = data.subPath;
  }
}
