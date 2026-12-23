import type FileData from "../../models/FileData";

export default interface IFileNavigation {
  previous?: FileData;
  next?: FileData;
  upNext: Array<FileData>;
  open: (file: FileData | undefined) => void;
  close: () => void;
}
