import type { JSX } from "react";
import type IFileDetailsProps from "../../interface/viewer/IFileDetailsProps";
import Icon from "../Icon";
import IconButton from "../IconButton";

// What the viewer tells about the open file, with its buttons
export default function FileDetails({ file, navigation }: IFileDetailsProps): JSX.Element {
  const { previous, next, open, close } = navigation;

  return (
    <>
      <header>
        <h2>{file.Name}</h2>
        <IconButton icon="close" label="Close" onClick={close} />
      </header>
      <p title={file.DetailsTitle}>{file.Details}</p>
      <p>{file.FileDirectoryPath}</p>
      <div className="viewer-buttons">
        <a className="button glow" href={file.DownloadAddress} download={file.Name}>
          <Icon name="download" />
          Download
        </a>
        <IconButton icon="previous" label="Previous" isDisabled={!previous} onClick={() => open(previous)} />
        <IconButton icon="next" label="Next" isDisabled={!next} onClick={() => open(next)} />
      </div>
    </>
  );
}
