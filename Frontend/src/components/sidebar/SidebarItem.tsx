import { useEffect, useRef, type JSX, type ReactNode } from "react";
import { Link } from "react-router-dom";
import StyleTools from "../../tools/StyleTools";

// The title names the link in the rail, which hides the label
export default function SidebarItem(props: {
  address: string;
  label: string;
  // An icon or a letter tile
  picture: ReactNode;
  count?: number;
  isCurrent: boolean;
  // The current page is this one, or somewhere inside it
  isOnCurrentPath?: boolean;
}): JSX.Element {
  const link = useRef<HTMLAnchorElement>(null);

  // The current item can be far down the list
  useEffect(() => {
    if (props.isCurrent) {
      link.current?.scrollIntoView({ block: "nearest" });
    }
  }, [props.isCurrent]);

  return (
    <Link
      ref={link}
      to={props.address}
      className={StyleTools.joinClasses("sidebar-item", props.isOnCurrentPath && "on-current-path")}
      title={props.label}
      aria-current={props.isCurrent ? "page" : undefined}
    >
      {props.picture}
      <span className="label">{props.label}</span>
      {props.count === undefined ? null : <span className="count">{props.count}</span>}
    </Link>
  );
}
