// A file in a listing as the backend sends it (Backend/Communication/Outgoing/FileData, camelCase); FileData is built from it
export default interface IFileDataJson {
  // Declared nullable by the backend (string?), though it is filled for every file
  extension: string | null;
  name: string;
  sizeInMb: number;
  sizeInGb: number;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  identifier: string;
  // Declared nullable by the backend (string?), though it is filled for every one
  subPath: string | null;
}
