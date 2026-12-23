import type FileData from "../../models/FileData";

export default interface IViewerProps {
  // In the order of the list
  files: Array<FileData>;
  file: FileData;
}
