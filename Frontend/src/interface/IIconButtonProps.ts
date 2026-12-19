import type IIconProps from "./IIconProps";

export default interface IIconButtonProps {
  icon: IIconProps["name"];
  // The tooltip, and the name a screen reader reads
  label: string;
  className?: string;
  // The id of a popover, which the browser opens and closes on a click
  popoverTarget?: string;
  onClick?: () => void;
}
