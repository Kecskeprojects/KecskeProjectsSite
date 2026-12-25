import { useContext, useState, type JSX } from "react";
import LetterTile from "../components/LetterTile";
import EditWindowBase from "../components/window/EditWindowBase";
import ChangePasswordWindowDescription from "../components/window/WindowDescriptions/ChangePasswordWindowDescription";
import ResponseObject from "../models/ResponseObject";
import { UserContext } from "../utilities/Contexts";

export default function Profile(): JSX.Element {
  const { user } = useContext(UserContext);
  const userName = user?.UserName ?? "";
  const [changeCount, setChangeCount] = useState<number>(0);

  function handleResponse(response: unknown): void {
    if (response instanceof ResponseObject && response.message) {
      setChangeCount((count) => count + 1);
    }
  }

  return (
    <div className="profile">
      <header>
        <LetterTile className="avatar" name={userName} />
        <div>
          <h1>{userName}</h1>
          <p className="lead">{user?.Roles?.join(" · ")}</p>
        </div>
      </header>
      <div className="page-forms">
        <section className="glass">
          <EditWindowBase
            key={changeCount}
            windowDescription={new ChangePasswordWindowDescription()}
            responseHandler={handleResponse}
          />
        </section>
      </div>
    </div>
  );
}
