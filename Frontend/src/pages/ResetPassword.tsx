import type { JSX } from "react";
import { useNavigate } from "react-router-dom";
import BackToLogin from "../components/BackToLogin";
import EditWindowBase from "../components/window/EditWindowBase";
import ResetPasswordWindowDescription from "../components/window/WindowDescriptions/ResetPasswordWindowDescription";
import Constants from "../enum/Constants";
import ResponseObject from "../models/ResponseObject";
import LogTools from "../tools/LogTools";

export default function ResetPassword(): JSX.Element {
  const navigate = useNavigate();

  // The window has shown the backend's message; with the new password set, the next thing to do is sign in
  function handleResetResponse(response: unknown): void {
    if (response instanceof ResponseObject && !response.error) {
      Promise.resolve(navigate(Constants.LoginRoute)).catch((error: unknown) =>
        LogTools.setCaughtErrorNotification(error),
      );
    }
  }

  return (
    <>
      <EditWindowBase responseHandler={handleResetResponse} windowDescriptionClass={ResetPasswordWindowDescription} />
      <BackToLogin />
    </>
  );
}
