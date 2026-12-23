export default interface IUploadDialogProps {
  // The file directory new files go to; without one the dialog only shows the uploads
  path?: string;
  onClose: () => void;
}
