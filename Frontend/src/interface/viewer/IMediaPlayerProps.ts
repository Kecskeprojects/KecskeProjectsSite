import type FileData from "../../models/FileData";

export default interface IMediaPlayerProps {
  file: FileData;
  // The player itself couldn't be loaded. What goes wrong with the file, the player shows
  onError: () => void;
}
