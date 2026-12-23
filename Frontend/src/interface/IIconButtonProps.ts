import type IIconProps from "./IIconProps";

export default interface IIconButtonProps {
  icon: IIconProps["name"];
  // The tooltip, and the name a screen reader reads
  label: string;
  className?: string;
  // Whether its choice is the current one, on a button that stands for a choice
  isPressed?: boolean;
  isDisabled?: boolean;
  // The id of a popover, which the browser opens and closes on a click
  popoverTarget?: string;
  onClick?: () => void;
}
