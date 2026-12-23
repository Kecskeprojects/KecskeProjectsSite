import { useEffect, useRef, type JSX } from "react";
import { Link } from "react-router-dom";
import type ISidebarItemProps from "../../interface/sidebar/ISidebarItemProps";
import StyleTools from "../../tools/StyleTools";

// The title names the link in the rail, which hides the label
export default function SidebarItem(props: ISidebarItemProps): JSX.Element {
  const { isCurrent } = props;
  const link = useRef<HTMLAnchorElement>(null);

  // The current item can be far down the list
  useEffect(() => {
    if (isCurrent) {
      link.current?.scrollIntoView({ block: "nearest" });
    }
  }, [isCurrent]);

  return (
    <Link
      ref={link}
      to={props.address}
      className={StyleTools.joinClasses("sidebar-item", props.isOnCurrentPath && "on-current-path")}
      title={props.label}
      aria-current={isCurrent ? "page" : undefined}
    >
      {props.picture}
      <span className="label">{props.label}</span>
      {props.count === undefined ? <></> : <span className="count">{props.count}</span>}
    </Link>
  );
}
