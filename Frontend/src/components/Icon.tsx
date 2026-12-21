import type { JSX } from "react";
import Icons from "../enum/Icons";
import type IIconProps from "../interface/IIconProps";

// Decoration only: the text or the label beside it says what it means
export default function Icon(props: IIconProps): JSX.Element {
  const IconImage = Icons[props.name];

  return <IconImage className="icon" strokeWidth={1.8} aria-hidden="true" />;
}
