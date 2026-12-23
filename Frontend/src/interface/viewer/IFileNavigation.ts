import type FileData from "../../models/FileData";

export default interface IFileNavigation {
  // Nothing at the ends of the list
  previous?: FileData;
  next?: FileData;
  // The next ones, as many as "Up next" lists
  upNext: Array<FileData>;
  open: (file: FileData | undefined) => void;
  // Back to the list
  close: () => void;
}
