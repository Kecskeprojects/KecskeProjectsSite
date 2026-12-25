import { useContext, useState, type JSX } from "react";
import LetterTile from "../components/LetterTile";
import SecretKeyDialog from "../components/SecretKeyDialog";
import EditWindowBase from "../components/window/EditWindowBase";
import ChangePasswordWindowDescription from "../components/window/WindowDescriptions/ChangePasswordWindowDescription";
import OwnSecretKeyWindowDescription from "../components/window/WindowDescriptions/OwnSecretKeyWindowDescription";
import ResponseObject from "../models/ResponseObject";
import { UserContext } from "../utilities/Contexts";

export default function Profile(): JSX.Element {
  const { user } = useContext(UserContext);
  const userName = user?.UserName ?? "";
  // The key of both forms, so a change empties them
  const [changeCount, setChangeCount] = useState<number>(0);
  const [secretKey, setSecretKey] = useState<string>();

  function handleResponse(response: unknown): void {
    if (!(response instanceof ResponseObject) || response.error) {
      return;
    }

    if (typeof response.content === "string") {
      setSecretKey(response.content);
    }

    setChangeCount((count) => count + 1);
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
      <div key={changeCount} className="page-forms">
        <section className="glass">
          <EditWindowBase windowDescription={new ChangePasswordWindowDescription()} responseHandler={handleResponse} />
        </section>
        <section className="glass">
          <EditWindowBase windowDescription={new OwnSecretKeyWindowDescription()} responseHandler={handleResponse} />
        </section>
      </div>
      {secretKey ? (
        <SecretKeyDialog secretKey={secretKey} onClose={() => setSecretKey(undefined)}>
          It&apos;s shown only now, and it&apos;s the only way to reset your password. Keep it somewhere safe.
        </SecretKeyDialog>
      ) : (
        <></>
      )}
    </div>
  );
}
