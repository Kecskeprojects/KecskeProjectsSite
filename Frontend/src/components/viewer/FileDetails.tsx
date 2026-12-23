import type { JSX } from "react";
import type IFileDetailsProps from "../../interface/viewer/IFileDetailsProps";
import Icon from "../Icon";
import IconButton from "../IconButton";

// What the viewer tells about the open file, with its buttons
export default function FileDetails(props: IFileDetailsProps): JSX.Element {
  const { previous, next, open, close } = props.navigation;

  return (
    <>
      <header>
        <h2>{props.file.Name}</h2>
        <IconButton icon="close" label="Close" onClick={close} />
      </header>
      <p title={props.file.DetailsTitle}>{props.file.Details}</p>
      <p>{props.file.FileDirectoryPath}</p>
      <div className="viewer-buttons">
        <a className="button glow" href={props.file.DownloadAddress} download={props.file.Name}>
          <Icon name="download" />
          Download
        </a>
        <IconButton icon="previous" label="Previous" isDisabled={!previous} onClick={() => open(previous)} />
        <IconButton icon="next" label="Next" isDisabled={!next} onClick={() => open(next)} />
      </div>
    </>
  );
}
