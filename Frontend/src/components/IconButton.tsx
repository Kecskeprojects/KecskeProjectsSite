import type { JSX } from "react";
import type IIconButtonProps from "../interface/IIconButtonProps";
import Icon from "./Icon";

export default function IconButton(props: IIconButtonProps): JSX.Element {
  return (
    <button type="button" className="icon-button" title={props.label} aria-label={props.label} onClick={props.onClick}>
      <Icon name={props.icon} />
    </button>
  );
}
