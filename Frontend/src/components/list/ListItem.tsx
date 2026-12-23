import type { JSX } from "react";
import { Link } from "react-router-dom";
import type IListItemProps from "../../interface/list/IListItemProps";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import Thumb from "./Thumb";

// An item of a List, drawn as it describes itself: a link with its picture, its name and the details, and a download button
// or an arrow. The CSS makes it a row or a card
export default function ListItem({ item, isGrid }: IListItemProps): JSX.Element {
  const view = isGrid ? item.getCard() : item.getRow();

  function renderDownloadButton(address: string): JSX.Element {
    return (
      <a className="icon-button" href={address} download={item.Name} title="Download" aria-label={`Download ${item.Name}`}>
        <Icon name="download" />
      </a>
    );
  }

  // The state tells what it opens that the list is one step back (Viewer)
  return (
    <div className={StyleTools.joinClasses("list-item", view.className)}>
      <Link className="item-link" to={view.address} state={{ isFromList: true }}>
        <Thumb name={item.Name} view={view} />
        <div className="item-text">
          <h3 title={item.Name}>{item.Name}</h3>
          <p title={view.detailsTitle}>{view.details.join(" · ")}</p>
        </div>
        {view.downloadAddress ? <></> : <Icon name="more" />}
      </Link>
      {view.downloadAddress ? renderDownloadButton(view.downloadAddress) : <></>}
    </div>
  );
}
