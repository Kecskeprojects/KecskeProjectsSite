import type { JSX } from "react";
import Icons from "../enum/Icons";
import type IIconProps from "../interface/IIconProps";

export default function Icon(props: IIconProps): JSX.Element {
  const IconImage = Icons[props.name];

  return <IconImage className="icon" strokeWidth={1.8} aria-hidden="true" />;
}
