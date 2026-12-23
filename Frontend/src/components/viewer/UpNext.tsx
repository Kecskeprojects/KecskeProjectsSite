import type { JSX } from "react";
import { Link, useLocation } from "react-router-dom";
import type IUpNextProps from "../../interface/viewer/IUpNextProps";
import type FileData from "../../models/FileData";
import Thumb from "../Thumb";

// The files after the open one, as links that open in its place
export default function UpNext(props: IUpNextProps): JSX.Element {
  const location = useLocation();

  function renderFile(file: FileData): JSX.Element {
    return (
      <Link key={file.Key} className="next-file" to={file.Address} replace state={location.state as unknown}>
        <Thumb item={file} />
        <div className="item-text">
          <h3 title={file.Name}>{file.Name}</h3>
          <p>{file.CardDetails}</p>
        </div>
      </Link>
    );
  }

  return (
    <>
      <h3 className="up-next-title">Up next</h3>
      <div className="up-next">{props.files.map((file) => renderFile(file))}</div>
    </>
  );
}
