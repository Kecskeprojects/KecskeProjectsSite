import { useContext, type JSX } from "react";
import UserData from "../../models/UserData";
import AccountService from "../../services/AccountService";
import LogTools from "../../tools/LogTools";
import { UserContext } from "../../utilities/Contexts";
import UploadStore from "../../utilities/UploadStore";
import IconButton from "../IconButton";
import LetterTile from "../LetterTile";

// Who is logged in, and the way out
export default function AccountRow(): JSX.Element {
  const context = useContext(UserContext);
  const userName = context.user?.UserName ?? "";

  // Without a user, LoginChecker leaves for the login page
  function signOut(): void {
    AccountService.Logout()
      .then((response) => {
        if (!response.error) {
          LogTools.setSuccessNotification(response.message ?? "You have been logged out!");
          UploadStore.clear();
          context.setUser?.(new UserData());
        }
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error));
  }

  return (
    <div className="me-row">
      <div className="me" title={userName}>
        <LetterTile className="avatar" name={userName} />
        <span className="label">
          <strong>{userName}</strong>
          <small>{context.user?.Roles?.join(" · ")}</small>
        </span>
      </div>
      <IconButton icon="signOut" label="Sign out" onClick={signOut} />
    </div>
  );
}
