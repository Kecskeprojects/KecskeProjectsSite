import { useState, type JSX } from "react";
import BackToLogin from "../components/BackToLogin";
import SecretKey from "../components/SecretKey";
import EditWindowBase from "../components/window/EditWindowBase";
import RegisterWindowDescription from "../components/window/WindowDescriptions/RegisterWindowDescription";
import ResponseObject from "../models/ResponseObject";

export default function Register(): JSX.Element {
  // Only here: the backend keeps its hash, so the key can't be shown again
  const [secretKey, setSecretKey] = useState<string>();

  function handleRegisterResponse(response: unknown): void {
    if (response instanceof ResponseObject && typeof response.content === "string") {
      setSecretKey(response.content);
    }
  }

  if (secretKey) {
    return (
      <>
        <h1>You&apos;re on the list</h1>
        <p className="lead">
          This is your secret key. It&apos;s shown only now, and it&apos;s the only way to reset your password.
        </p>
        <SecretKey secretKey={secretKey} />
        <p className="lead">You can sign in once an admin approves the account.</p>
        <BackToLogin />
      </>
    );
  }

  return (
    <>
      <EditWindowBase responseHandler={handleRegisterResponse} windowDescriptionClass={RegisterWindowDescription} />
      <BackToLogin />
    </>
  );
}
