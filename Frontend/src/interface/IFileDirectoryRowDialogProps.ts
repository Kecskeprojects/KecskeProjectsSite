import type FileDirectoryRowData from "../models/FileDirectoryRowData";

export default interface IFileDirectoryRowDialogProps {
  // Without one, the dialog shares a folder
  row?: FileDirectoryRowData;
  // All there are to give
  roles: Array<string>;
  onSave: () => void;
  onClose: () => void;
}
