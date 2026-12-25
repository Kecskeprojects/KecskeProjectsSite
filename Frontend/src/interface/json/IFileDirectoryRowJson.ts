// The backend's FileDirectoryRowData
export default interface IFileDirectoryRowJson {
  path: string;
  // Empty when every account gets in
  roles: Array<string>;
  // No file directory on the drive has this path
  isMissing: boolean;
}
