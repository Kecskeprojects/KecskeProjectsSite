import type { JSX } from "react";
import type IThumbProps from "../interface/IThumbProps";
import Icon from "./Icon";
import LetterTile from "./LetterTile";

// The picture of a list's item: its thumbnail over its icon, or its name's first letter. The CSS around it gives it its size
export default function Thumb(props: IThumbProps): JSX.Element {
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
      {props.item.IconCaption ? <span className="caption">{props.item.IconCaption}</span> : <></>}
      {props.item.PictureAddress ? renderPicture(props.item.PictureAddress) : <></>}
    </span>
  );
}
