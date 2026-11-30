// A folder in a listing as the backend sends it (Backend/Communication/Outgoing/DirectoryData, camelCase); DirectoryData is
// built from it
export default interface IDirectoryDataJson {
  name: string;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  // Declared nullable by the backend (string?), though it is filled for every one
  subPath: string | null;
}
