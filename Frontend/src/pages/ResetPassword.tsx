import type { JSX } from "react";
import { useNavigate } from "react-router-dom";
import BackToLogin from "../components/BackToLogin";
import EditWindowBase from "../components/window/EditWindowBase";
import ResetPasswordWindowDescription from "../components/window/WindowDescriptions/ResetPasswordWindowDescription";
import Constants from "../enum/Constants";
import ResponseObject from "../models/ResponseObject";

export default function ResetPassword(): JSX.Element {
  const navigate = useNavigate();

  function handleResetResponse(response: unknown): void {
    if (response instanceof ResponseObject && !response.error) {
      void navigate(Constants.LoginRoute);
    }
  }

  return (
    <>
      <EditWindowBase responseHandler={handleResetResponse} windowDescription={new ResetPasswordWindowDescription()} />
      <BackToLogin />
    </>
  );
}
