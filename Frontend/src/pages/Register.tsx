import { useState, type JSX } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import BackToLogin from "../components/BackToLogin";
import SecretKeyDialog from "../components/SecretKeyDialog";
import EditWindowBase from "../components/window/EditWindowBase";
import RegisterWindowDescription from "../components/window/WindowDescriptions/RegisterWindowDescription";
import Constants from "../enum/Constants";

export default function Register(): JSX.Element {
  const navigate = useNavigate();
  // An invite link has the code after a #, which the browser sends to no server, so it gets into no log
  const inviteCode = new URLSearchParams(useLocation().hash.slice(1)).get(Constants.RegistrationCodeHashName);
  // The backend keeps only the key's hash, so it can't be shown again
  const [secretKey, setSecretKey] = useState<string>();

  return (
    <>
      <EditWindowBase windowDescription={new RegisterWindowDescription(inviteCode ?? "")} onSuccess={setSecretKey} />
      <BackToLogin />
      {secretKey ? (
        <SecretKeyDialog
          secretKey={secretKey}
          lead="It's shown only now, and it's the only way to reset your password. You can sign in once an admin approves the account."
          onClose={() => void navigate(Constants.LoginRoute)}
        />
      ) : null}
    </>
  );
}
