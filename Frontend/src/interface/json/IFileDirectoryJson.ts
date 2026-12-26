export default interface IFileDirectoryJson {
  name: string;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  path: string;
  // Empty also when it is open to every account, and null unless an admin asks
  roles: Array<string> | null;
  itemCount: number;
}
