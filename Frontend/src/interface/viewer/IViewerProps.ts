import type FileData from "../../models/FileData";

export default interface IViewerProps {
  // Those of the file directory, in the order of its list
  files: Array<FileData>;
  // The open one of them
  file: FileData;
}
