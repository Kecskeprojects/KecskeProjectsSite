import type { JSX } from "react";
import type IListItem from "../interface/list/IListItem";
import Icon from "./Icon";
import LetterTile from "./LetterTile";

export default function Thumb(props: { item: IListItem }): JSX.Element {
  if (!props.item.Icon) {
    return <LetterTile className="thumb" name={props.item.Name} />;
  }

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

  return (
    <span className="thumb tile">
      <Icon name={props.item.Icon} />
      {props.item.IconCaption ? <span className="caption">{props.item.IconCaption}</span> : null}
      {props.item.PictureAddress ? renderPicture(props.item.PictureAddress) : null}
    </span>
  );
}
