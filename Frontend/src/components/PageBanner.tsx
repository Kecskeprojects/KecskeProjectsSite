import { Fragment, type JSX, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Constants from "../enum/Constants";
import FileRouteTools from "../tools/files/FileRouteTools";

export default function PageBanner(props: {
  // Nothing on the page of the categories
  path?: string;
  details?: string;
  // The buttons at the end
  children?: ReactNode;
}): JSX.Element {
  const names = props.path?.split("/") ?? [];

  function renderCrumb(name: string, index: number): JSX.Element {
    const path = names.slice(0, index + 1).join("/");
    const isCurrent = index === names.length - 1;

    return (
      <Fragment key={path}>
        <span aria-hidden="true"> / </span>
        <Link to={FileRouteTools.getPageAddress(path)} aria-current={isCurrent ? "page" : undefined}>
          {name}
        </Link>
      </Fragment>
    );
  }

  function renderCrumbs(): JSX.Element {
    return (
      <nav className="crumbs" aria-label="The way to this folder">
        <Link to={Constants.FileBaseRoute}>Categories</Link>
        {names.map((name, index) => renderCrumb(name, index))}
      </nav>
    );
  }

  // The space keeps the line's height until there is something to say
  return (
    <header className="page-banner">
      <div className="page-banner-text">
        {names.length > 0 ? renderCrumbs() : null}
        <h1>{names.at(-1) ?? "Categories"}</h1>
        <p>{props.details ?? "\u00a0"}</p>
      </div>
      {props.children}
    </header>
  );
}
