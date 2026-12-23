export default interface IUploadDialogProps {
  // Without one the dialog only shows the uploads
  path?: string;
  onClose: () => void;
}
