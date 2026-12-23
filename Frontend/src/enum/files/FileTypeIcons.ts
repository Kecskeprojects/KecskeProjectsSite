import type IIconProps from "../../interface/IIconProps";
import FileTypeEnum from "./FileTypeEnum";

const FileTypeIcons: Record<string, IIconProps["name"]> = {
  [FileTypeEnum.Video]: "video",
  [FileTypeEnum.Image]: "image",
  [FileTypeEnum.Audio]: "audio",
  [FileTypeEnum.Text]: "text",
  [FileTypeEnum.Other]: "file",
};

export default FileTypeIcons;
