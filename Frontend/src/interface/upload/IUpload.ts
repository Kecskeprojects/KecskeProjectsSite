export default interface IUpload {
  file: File;
  // The file directory it goes to
  path: string;
  sentBytes: number;
}
