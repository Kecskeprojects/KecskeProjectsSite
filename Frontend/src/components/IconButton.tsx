import type { JSX } from "react";
import type Icons from "../enum/Icons";
import StyleTools from "../tools/StyleTools";
import Icon from "./Icon";

export default function IconButton(props: {
  icon: keyof typeof Icons;
  // The tooltip, and the name a screen reader reads
  label: string;
  className?: string;
  // Whether its choice is the current one, on a button that stands for a choice
  isPressed?: boolean;
  isDisabled?: boolean;
  // The id of a popover, which the browser opens and closes on a click
  popoverTarget?: string;
  onClick?: () => void;
}): JSX.Element {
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
