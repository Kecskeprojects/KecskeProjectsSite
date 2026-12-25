import { useContext, useState, type JSX } from "react";
import LetterTile from "../components/LetterTile";
import SecretKeyDialog from "../components/SecretKeyDialog";
import EditWindowBase from "../components/window/EditWindowBase";
import ChangePasswordWindowDescription from "../components/window/WindowDescriptions/ChangePasswordWindowDescription";
import OwnSecretKeyWindowDescription from "../components/window/WindowDescriptions/OwnSecretKeyWindowDescription";
import { UserContext } from "../utilities/Contexts";

export default function Profile(): JSX.Element {
  const { user } = useContext(UserContext);
  const userName = user?.UserName ?? "";
  const [secretKey, setSecretKey] = useState<string>();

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
          <EditWindowBase windowDescription={new ChangePasswordWindowDescription()} />
        </section>
        <section className="glass">
          <EditWindowBase
            windowDescription={new OwnSecretKeyWindowDescription()}
            onSuccess={(response) => setSecretKey(response.content)}
          />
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
