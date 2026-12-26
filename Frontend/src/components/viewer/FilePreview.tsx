import { useEffect, useState, type JSX } from "react";
import Constants from "../../enum/Constants";
import FileTypeEnum from "../../enum/files/FileTypeEnum";
import type IFilePreviewProps from "../../interface/viewer/IFilePreviewProps";
import FileService from "../../services/FileService";
import FileRouteTools from "../../tools/files/FileRouteTools";
import FormatTools from "../../tools/FormatTools";
import LogTools from "../../tools/LogTools";
import Thumb from "../Thumb";
import MediaPlayer from "./MediaPlayer";

export default function FilePreview(props: IFilePreviewProps): JSX.Element {
  const [text, setText] = useState<string>();
  const [hasFailed, setHasFailed] = useState<boolean>(false);

  useEffect(() => {
    if (props.file.Type !== FileTypeEnum.Text) {
      return;
    }

    FileService.GetTextStart(props.file)
      .then((start) => {
        setText(start);
        setHasFailed(start === undefined);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }, [props.file]);

  // A browser doesn't know every format: HEIC shows in Safari only
  function renderPicture(): JSX.Element {
    const address = FileRouteTools.getBackendFileAddress(props.file.FileDirectoryPath, props.file.Name);
    return <img src={address} alt={props.file.Name} onError={() => setHasFailed(true)} />;
  }

  // Focusable, so the keyboard scrolls it in every browser
  function renderText(): JSX.Element {
    const isCut = props.file.SizeInBytes > Constants.TextPreviewLength;
    return (
      <>
        <pre tabIndex={0} aria-busy={text === undefined}>
          {text}
        </pre>
        {isCut ? (
          <p>{`The first ${FormatTools.formatSize(Constants.TextPreviewLength)}. Download the file for the rest.`}</p>
        ) : (
          <></>
        )}
      </>
    );
  }

  function renderTile(): JSX.Element {
    return (
      <>
        <Thumb item={props.file} />
        <p>This file can't be shown here, but you can download it.</p>
      </>
    );
  }

  function renderFile(): JSX.Element {
    if (hasFailed) {
      return renderTile();
    }

    switch (props.file.Type) {
      case FileTypeEnum.Image:
        return renderPicture();
      case FileTypeEnum.Text:
        return renderText();
      case FileTypeEnum.Video:
      case FileTypeEnum.Audio:
        return <MediaPlayer file={props.file} />;
      default:
        return renderTile();
    }
  }

  return <div className="file-preview">{renderFile()}</div>;
}
