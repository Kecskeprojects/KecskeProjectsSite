import type { JSX } from "react";
import { NavLink } from "react-router-dom";
import Constants from "../enum/Constants";

export default function FirewallTabs(): JSX.Element {
  return (
    <nav className="pills" aria-label="Firewall">
      <NavLink className="pill" to={Constants.RDPWhitelistRoute}>
        Whitelist
      </NavLink>
      <NavLink className="pill" to={Constants.ServerBlocklistRoute}>
        Blocklist
      </NavLink>
    </nav>
  );
}
