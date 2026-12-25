import { useContext, type JSX } from "react";
import { Link } from "react-router-dom";
import HomeLink from "../components/HomeLink";
import IconButton from "../components/IconButton";
import LetterTile from "../components/LetterTile";
import Constants from "../enum/Constants";
import { UserContext } from "../utilities/Contexts";

// On a phone only, in place of the sidebar
export default function TopBar(): JSX.Element {
  const context = useContext(UserContext);

  return (
    <header className="top-bar">
      <IconButton icon="menu" label="Menu" popoverTarget={Constants.SidebarId} />
      <HomeLink />
      <Link to={Constants.ProfileRoute} className="profile-link" title="My profile">
        <LetterTile className="avatar small" name={context.user?.UserName ?? ""} />
      </Link>
    </header>
  );
}
