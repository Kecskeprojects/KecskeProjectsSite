import type IIconProps from "./IIconProps";

export default interface IIconButtonProps {
  icon: IIconProps["name"];
  // The tooltip, and the name a screen reader reads
  label: string;
  onClick: () => void;
}
