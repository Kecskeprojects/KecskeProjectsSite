import FileTypeEnum from "../enum/FileTypeEnum";
import type IIconProps from "../interface/IIconProps";

// The icon of each type of file, until it has a picture of its own
const FileTypeIcons: Record<string, IIconProps["name"]> = {
  [FileTypeEnum.Video]: "video",
  [FileTypeEnum.Image]: "image",
  [FileTypeEnum.Audio]: "audio",
  [FileTypeEnum.Text]: "text",
  [FileTypeEnum.Other]: "file",
};

export default FileTypeIcons;
