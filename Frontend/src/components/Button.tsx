import type { JSX } from "react";
import type IButtonProps from "../interface/IButtonProps";
import StyleTools from "../tools/StyleTools";

export default function Button(props: IButtonProps): JSX.Element {
  const { variant, isWide, className, type, ...attributes } = props;

  return (
    <button
      {...attributes}
      type={type ?? "button"}
      className={StyleTools.joinClasses("button", variant, isWide && "wide", className)}
    />
  );
}
