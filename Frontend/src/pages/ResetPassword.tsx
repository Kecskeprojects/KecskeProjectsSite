import { useState, type JSX } from "react";
import { useNavigate } from "react-router-dom";
import BackToLogin from "../components/BackToLogin";
import SecretKeyDialog from "../components/SecretKeyDialog";
import EditWindowBase from "../components/window/EditWindowBase";
import ResetPasswordWindowDescription from "../components/window/WindowDescriptions/ResetPasswordWindowDescription";
import Constants from "../enum/Constants";

export default function ResetPassword(): JSX.Element {
  const navigate = useNavigate();
  // The backend keeps only the key's hash, so it can't be shown again
  const [secretKey, setSecretKey] = useState<string>();

  return (
    <>
      <EditWindowBase windowDescription={new ResetPasswordWindowDescription()} onSuccess={setSecretKey} />
      <BackToLogin />
      {secretKey ? (
        <SecretKeyDialog
          secretKey={secretKey}
          lead="Your new password is set, and the key you used no longer works. This one is for the next time, and it's shown only now."
          onClose={() => void navigate(Constants.LoginRoute)}
        />
      ) : null}
    </>
  );
}
