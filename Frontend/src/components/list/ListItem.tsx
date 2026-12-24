import type { JSX } from "react";
import { Link } from "react-router-dom";
import type IListItemProps from "../../interface/list/IListItemProps";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import Thumb from "../Thumb";

export default function ListItem(props: IListItemProps): JSX.Element {
  function renderDownloadButton(address: string): JSX.Element {
    return (
      <a
        className="icon-button"
        href={address}
        download={props.item.Name}
        title="Download"
        aria-label={`Download ${props.item.Name}`}
      >
        <Icon name="download" />
      </a>
    );
  }

  // The state tells the viewer that the list is one step back
  return (
    <div className={StyleTools.joinClasses("list-item", props.item.ClassName)}>
      <Link className="item-content" to={props.item.Address} state={{ isFromList: true }}>
        <Thumb item={props.item} />
        <div className="item-text">
          <h3 title={props.item.Name}>{props.item.Name}</h3>
          <p title={props.item.DetailsTitle}>{props.isGrid ? props.item.CardDetails : props.item.Details}</p>
        </div>
        {props.item.DownloadAddress ? <></> : <Icon name="more" />}
      </Link>
      {props.item.DownloadAddress ? renderDownloadButton(props.item.DownloadAddress) : <></>}
    </div>
  );
}
