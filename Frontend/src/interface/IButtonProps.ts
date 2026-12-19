import type { ButtonHTMLAttributes } from "react";

export default interface IButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  // glow marks the main action of a form or a page
  variant?: "glow";
  isWide?: boolean;
}
