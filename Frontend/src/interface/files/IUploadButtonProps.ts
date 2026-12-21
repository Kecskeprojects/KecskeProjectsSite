export default interface IUploadButtonProps {
  // The file directory the files go to
  path: string;
  // Also after a failed upload, which can have saved some of the files
  onUploaded: () => void;
}
