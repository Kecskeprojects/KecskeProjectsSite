import type FileData from "../../models/FileData";
import type IFileNavigation from "./IFileNavigation";

export default interface IFileDetailsProps {
  file: FileData;
  navigation: IFileNavigation;
}
