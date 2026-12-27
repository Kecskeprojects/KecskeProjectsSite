import type { JSX } from "react";
import Icons from "../enum/Icons";

export default function Icon(props: { name: keyof typeof Icons }): JSX.Element {
  const IconImage = Icons[props.name];

  return <IconImage className="icon" strokeWidth={1.8} aria-hidden="true" />;
}
