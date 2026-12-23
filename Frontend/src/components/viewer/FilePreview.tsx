import { useEffect, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FileTypeEnum from "../../enum/files/FileTypeEnum";
import type IFilePreviewProps from "../../interface/viewer/IFilePreviewProps";
import FileService from "../../services/FileService";
import FileRouteTools from "../../tools/files/FileRouteTools";
import FormatTools from "../../tools/FormatTools";
import LogTools from "../../tools/LogTools";
import Thumb from "../list/Thumb";
import MediaPlayer from "./MediaPlayer";

// The file itself in the viewer: a picture, the first part of a text, a video or a sound in its player, or the file's tile
// when it can't be shown. It is made anew for each file
export default function FilePreview({ file }: IFilePreviewProps): JSX.Element {
  const [text, setText] = useState<string>();
  const [hasFailed, setHasFailed] = useState<boolean>(false);

  useEffect(() => {
    if (file.Type !== FileTypeEnum.Text) {
      return;
    }

    FileService.GetTextStart(file)
      .then((start) => {
        setText(start);
        setHasFailed(start === undefined);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [file]);

  // A browser doesn't know every format: HEIC shows in Safari only
  function renderPicture(): JSX.Element {
    const address = FileRouteTools.getBackendFileAddress(file.FileDirectoryPath, file.Name);
    return <img src={address} alt={file.Name} onError={() => setHasFailed(true)} />;
  }

  // Focusable, so the keyboard scrolls it in every browser
  function renderText(): JSX.Element {
    const isCut = file.SizeInBytes > Constants.TextPreviewLength;
    return (
      <>
        <pre tabIndex={0} aria-busy={text === undefined}>
          {text}
        </pre>
        {isCut ? <p>{`The first ${FormatTools.size(Constants.TextPreviewLength)}. Download the file for the rest.`}</p> : <></>}
      </>
    );
  }

  function renderTile(): JSX.Element {
    return (
      <>
        <Thumb name={file.Name} view={file.getRow()} />
        <p>This file can't be shown here, but you can download it.</p>
      </>
    );
  }

  function renderFile(): JSX.Element {
    if (hasFailed) {
      return renderTile();
    }

    switch (file.Type) {
      case FileTypeEnum.Image:
        return renderPicture();
      case FileTypeEnum.Text:
        return renderText();
      case FileTypeEnum.Video:
      case FileTypeEnum.Audio:
        return <MediaPlayer file={file} onError={() => setHasFailed(true)} />;
      default:
        return renderTile();
    }
  }

  return <div className="file-preview">{renderFile()}</div>;
}
