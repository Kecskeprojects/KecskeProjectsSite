import type { JSX } from "react";
import { useNavigate } from "react-router-dom";
import BackToLogin from "../components/BackToLogin";
import EditWindowBase from "../components/window/EditWindowBase";
import ResetPasswordWindowDescription from "../components/window/WindowDescriptions/ResetPasswordWindowDescription";
import Constants from "../enum/Constants";

export default function ResetPassword(): JSX.Element {
  const navigate = useNavigate();

  return (
    <>
      <EditWindowBase
        windowDescription={new ResetPasswordWindowDescription()}
        onSuccess={() => void navigate(Constants.LoginRoute)}
      />
      <BackToLogin />
    </>
  );
}
