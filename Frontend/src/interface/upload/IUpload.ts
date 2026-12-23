export default interface IUpload {
  id: number;
  file: File;
  // The file directory it goes to
  path: string;
  // One of UploadStatusEnum
  status: string;
  sentBytes: number;
  // Why it failed
  error?: string;
}
