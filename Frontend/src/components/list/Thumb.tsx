import type { JSX } from "react";
import type IThumbProps from "../../interface/list/IThumbProps";
import Icon from "../Icon";
import LetterTile from "../LetterTile";

// The picture of a list's item: its thumbnail over its icon, or its name's first letter. The CSS around it gives it its size
export default function Thumb({ item }: IThumbProps): JSX.Element {
  if (!item.Icon) {
    return <LetterTile className="thumb" name={item.Name} />;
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
      <Icon name={item.Icon} />
      {item.IconCaption ? <span className="caption">{item.IconCaption}</span> : <></>}
      {item.PictureAddress ? renderPicture(item.PictureAddress) : <></>}
    </span>
  );
}
