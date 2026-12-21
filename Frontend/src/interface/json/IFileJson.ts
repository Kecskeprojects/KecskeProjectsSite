// A file in a file directory, as the backend sends it
export default interface IFileJson {
  name: string;
  extension: string;
  sizeInBytes: number;
  // An ISO date in UTC, ending in "Z"
  createdAtUtc: string;
  identifier: string;
  // The path of the file directory it is in
  fileDirectoryPath: string;
  // Whether GetThumbnail may have one: a video or a picture that ffmpeg didn't fail on
  hasThumbnail: boolean;
  // A video's, once its thumbnail was asked for
  lengthInSeconds: number | null;
  // A video's or a picture's, as it is shown, once its thumbnail was asked for
  width: number | null;
  height: number | null;
}
