// A category or any other file directory, as the backend sends it
export default interface IFileDirectoryJson {
  name: string;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  path: string;
  // Empty also when it is open to every account
  roles: Array<string>;
  itemCount: number;
}
