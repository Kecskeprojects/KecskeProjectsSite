import type { JSX } from "react";
import { Link, useLocation } from "react-router-dom";
import type IUpNextProps from "../../interface/viewer/IUpNextProps";
import type FileData from "../../models/FileData";
import Thumb from "../list/Thumb";

// The files after the open one, as links that open in its place
export default function UpNext({ files }: IUpNextProps): JSX.Element {
  const location = useLocation();

  function renderFile(file: FileData): JSX.Element {
    const view = file.getCard();
    return (
      <Link key={file.Key} className="next-file" to={view.address} replace state={location.state as unknown}>
        <Thumb name={file.Name} view={view} />
        <div className="item-text">
          <h3 title={file.Name}>{file.Name}</h3>
          <p>{view.details.join(" · ")}</p>
        </div>
      </Link>
    );
  }

  return (
    <>
      <h3 className="up-next-title">Up next</h3>
      <div className="up-next">{files.map((file) => renderFile(file))}</div>
    </>
  );
}
