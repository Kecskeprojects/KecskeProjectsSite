import type { JSX } from "react";
import { Link } from "react-router-dom";
import type IListItemProps from "../../interface/list/IListItemProps";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import Thumb from "../Thumb";

// An item of a List, drawn as it describes itself: a link with its picture, its name and the details, and a download button
// or an arrow. The CSS makes it a row or a card
export default function ListItem({ item, isGrid }: IListItemProps): JSX.Element {
  function renderDownloadButton(address: string): JSX.Element {
    return (
      <a className="icon-button" href={address} download={item.Name} title="Download" aria-label={`Download ${item.Name}`}>
        <Icon name="download" />
      </a>
    );
  }

  // The state tells what it opens that the list is one step back (Viewer)
  return (
    <div className={StyleTools.joinClasses("list-item", item.ClassName)}>
      <Link className="item-link" to={item.Address} state={{ isFromList: true }}>
        <Thumb item={item} />
        <div className="item-text">
          <h3 title={item.Name}>{item.Name}</h3>
          <p title={item.DetailsTitle}>{isGrid ? item.CardDetails : item.Details}</p>
        </div>
        {item.DownloadAddress ? <></> : <Icon name="more" />}
      </Link>
      {item.DownloadAddress ? renderDownloadButton(item.DownloadAddress) : <></>}
    </div>
  );
}
