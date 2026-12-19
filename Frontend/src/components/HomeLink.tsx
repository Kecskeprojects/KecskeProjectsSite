import type { JSX } from "react";
import { Link } from "react-router-dom";

// The site's name, and its first letter, which the CSS shows instead where there is no room for the name
export default function HomeLink(): JSX.Element {
  return (
    <Link to="/" className="home-link" aria-label="Kecske Projects">
      <span className="wordmark small">
        KECSKE<span>projects</span>
      </span>
      <span className="logo">K</span>
    </Link>
  );
}
