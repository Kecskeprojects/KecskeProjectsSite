// A file directory in a listing, as the backend sends it
export default interface IFileDirectoryJson {
  name: string;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  // Declared nullable by the backend (string?), though it is filled for every one
  subPath: string | null;
}
