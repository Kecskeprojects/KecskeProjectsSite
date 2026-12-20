import type { JSX } from "react";
import { Link } from "react-router-dom";
import Constants from "../enum/Constants";

// The site's name, and its first letter, which the CSS shows instead where there is no room for the name
export default function HomeLink(): JSX.Element {
  return (
    <Link to={Constants.FileBaseRoute} className="home-link" aria-label="Kecske Projects">
      <span className="wordmark small">
        KECSKE<span>projects</span>
      </span>
      <span className="logo">K</span>
    </Link>
  );
}
