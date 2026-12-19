import type { JSX } from "react";
import type IThemeDotProps from "../interface/IThemeDotProps";

// The attributes give it the colors of its own theme, not the page's
export default function ThemeDot(props: IThemeDotProps): JSX.Element {
  return (
    <span
      className="theme-dot"
      data-theme={props.theme.key}
      data-scheme={props.theme.isLight ? "light" : "dark"}
    ></span>
  );
}
