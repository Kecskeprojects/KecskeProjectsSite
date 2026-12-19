import type { JSX } from "react";
import type ILetterTileProps from "../interface/ILetterTileProps";
import StyleTools from "../tools/StyleTools";

// A name's first letter on a color of its own. Decoration only: the name is beside it, or is its link's label
export default function LetterTile(props: ILetterTileProps): JSX.Element {
  return (
    <span
      className={StyleTools.joinClasses("letter-tile", props.className)}
      style={{ backgroundImage: StyleTools.getNameGradient(props.name) }}
      aria-hidden="true"
    >
      {props.name.charAt(0).toUpperCase()}
    </span>
  );
}
