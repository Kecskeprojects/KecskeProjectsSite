import type { ButtonHTMLAttributes, JSX } from "react";
import StyleTools from "../tools/StyleTools";

export default function Button(
  props: ButtonHTMLAttributes<HTMLButtonElement> & {
    // glow marks the main action of a form or a page
    variant?: "glow";
  },
): JSX.Element {
  const { variant, className, type, ...attributes } = props;

  return (
    <button {...attributes} type={type ?? "button"} className={StyleTools.joinClasses("button", variant, className)} />
  );
}
