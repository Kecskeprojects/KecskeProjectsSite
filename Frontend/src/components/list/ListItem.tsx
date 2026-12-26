import type { JSX } from "react";
import { Link } from "react-router-dom";
import type IListItem from "../../interface/list/IListItem";
import type IListItemProps from "../../interface/list/IListItemProps";
import StyleTools from "../../tools/StyleTools";
import Icon from "../Icon";
import IconButton from "../IconButton";
import Thumb from "../Thumb";

export default function ListItem(props: IListItemProps): JSX.Element {
  const details = props.isGrid ? (props.item.CardDetails ?? props.item.Details) : props.item.Details;

  function renderContent(): JSX.Element {
    return (
      <>
        <Thumb item={props.item} />
        <div className="item-text">
          <h3 title={props.item.Name}>{props.item.Name}</h3>
          <p title={props.item.DetailsTitle}>{details}</p>
        </div>
      </>
    );
  }

  // The state tells the viewer that the list is one step back
  function renderLink(address: string): JSX.Element {
    return (
      <Link className="item-content" to={address} state={{ isFromList: true }}>
        {renderContent()}
        {props.item.DownloadAddress ? <></> : <Icon name="more" />}
      </Link>
    );
  }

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

  function renderRemoveButton(remove: (item: IListItem) => void): JSX.Element {
    return <IconButton icon="remove" label={`Remove ${props.item.Name}`} onClick={() => remove(props.item)} />;
  }

  return (
    <div className={StyleTools.joinClasses("list-item", props.item.ClassName)}>
      {props.item.Address ? renderLink(props.item.Address) : <div className="item-content">{renderContent()}</div>}
      {props.item.DownloadAddress ? renderDownloadButton(props.item.DownloadAddress) : <></>}
      {props.onRemove ? renderRemoveButton(props.onRemove) : <></>}
    </div>
  );
}
