import type { JSX } from "react";
import StyleTools from "../tools/StyleTools";

export default function LetterTile(props: {
  name: string;
  // Gives the tile its size and shape
  className: string;
}): JSX.Element {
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
