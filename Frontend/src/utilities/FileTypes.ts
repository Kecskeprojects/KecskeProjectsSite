import FileTypeEnum from "../enum/FileTypeEnum";

// The extensions of each type of file; every other one is FileTypeEnum.Other
const FileTypes: Record<string, Array<string>> = {
  [FileTypeEnum.Video]: [".mp4", ".mkv", ".avi", ".mov", ".webm", ".m4v", ".wmv", ".mpg", ".mpeg", ".ts", ".m2ts", ".flv"],
  [FileTypeEnum.Image]: [".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".heic", ".bmp", ".svg", ".tif", ".tiff"],
  [FileTypeEnum.Audio]: [".mp3", ".flac", ".wav", ".m4a", ".aac", ".ogg", ".opus", ".wma"],
  [FileTypeEnum.Text]: [".txt", ".md", ".log", ".csv", ".json", ".xml", ".ini", ".nfo", ".srt", ".ass", ".vtt"],
};

export default FileTypes;
