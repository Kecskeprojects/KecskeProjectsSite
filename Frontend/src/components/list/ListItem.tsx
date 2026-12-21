import type { JSX } from "react";
import { Link } from "react-router-dom";
import type IListItemProps from "../../interface/list/IListItemProps";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import LetterTile from "../LetterTile";

// An item of a List, drawn as it describes itself: its picture, its name with the details, and a download button or an
// arrow. The CSS makes it a row or a card
export default function ListItem({ item, isGrid }: IListItemProps): JSX.Element {
  const view = isGrid ? item.getCard() : item.getRow();
  const className = StyleTools.joinClasses("list-item", view.className);

  // A browser may draw a broken picture's own icon, so it goes
  function renderPicture(address: string): JSX.Element {
    return (
      <img
        src={address}
        alt=""
        loading="lazy"
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
    );
  }

  function renderThumb(): JSX.Element {
    if (!view.icon) {
      return <LetterTile className="thumb" name={item.Name} />;
    }

    return (
      <span className="thumb tile">
        <Icon name={view.icon} />
        {view.iconCaption ? <span className="caption">{view.iconCaption}</span> : <></>}
        {view.pictureAddress ? renderPicture(view.pictureAddress) : <></>}
      </span>
    );
  }

  function renderText(): JSX.Element {
    return (
      <div className="item-text">
        <h3 title={item.Name}>{item.Name}</h3>
        <p title={view.detailsTitle}>{view.details.join(" · ")}</p>
      </div>
    );
  }

  function renderDownloadButton(address: string): JSX.Element {
    return (
      <a className="icon-button" href={address} download={item.Name} title="Download" aria-label={`Download ${item.Name}`}>
        <Icon name="download" />
      </a>
    );
  }

  if (view.address) {
    return (
      <Link className={className} to={view.address}>
        {renderThumb()}
        {renderText()}
        <Icon name="more" />
      </Link>
    );
  }

  return (
    <div className={className}>
      {renderThumb()}
      {renderText()}
      {view.downloadAddress ? renderDownloadButton(view.downloadAddress) : <></>}
    </div>
  );
}
