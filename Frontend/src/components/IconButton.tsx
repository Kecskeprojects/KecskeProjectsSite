import type { JSX } from "react";
import type IIconButtonProps from "../interface/IIconButtonProps";
import StyleTools from "../tools/StyleTools";
import Icon from "./Icon";

export default function IconButton(props: IIconButtonProps): JSX.Element {
  return (
    <button
      type="button"
      className={StyleTools.joinClasses("icon-button", props.className)}
      title={props.label}
      aria-label={props.label}
      aria-pressed={props.isPressed}
      disabled={props.isDisabled}
      popoverTarget={props.popoverTarget}
      onClick={props.onClick}
    >
      <Icon name={props.icon} />
    </button>
  );
}
