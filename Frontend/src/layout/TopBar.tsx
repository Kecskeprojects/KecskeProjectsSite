import { useContext, type JSX } from "react";
import HomeLink from "../components/HomeLink";
import IconButton from "../components/IconButton";
import LetterTile from "../components/LetterTile";
import Constants from "../enum/Constants";
import { UserContext } from "../utilities/Contexts";

// On a phone only, in place of the sidebar, which its button opens
export default function TopBar(): JSX.Element {
  const context = useContext(UserContext);

  return (
    <header className="top-bar">
      <IconButton icon="menu" label="Menu" popoverTarget={Constants.SidebarId} />
      <HomeLink />
      <LetterTile className="avatar small" name={context.user?.UserName ?? ""} />
    </header>
  );
}
