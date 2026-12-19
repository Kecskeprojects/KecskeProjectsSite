import type { JSX } from "react";
import { Link } from "react-router-dom";
import Constants from "../enum/Constants";
import Icon from "./Icon";

export default function BackToLogin(): JSX.Element {
  return (
    <nav className="login-links">
      <Link to={Constants.LoginRoute}>
        <Icon name="back" />
        Back to sign in
      </Link>
    </nav>
  );
}
