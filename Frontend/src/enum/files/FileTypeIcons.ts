import type Icons from "../Icons";
import FileTypeEnum from "./FileTypeEnum";

const FileTypeIcons: Record<string, keyof typeof Icons> = {
  [FileTypeEnum.Video]: "video",
  [FileTypeEnum.Image]: "image",
  [FileTypeEnum.Audio]: "audio",
  [FileTypeEnum.Text]: "text",
  [FileTypeEnum.Other]: "file",
};

export default FileTypeIcons;
