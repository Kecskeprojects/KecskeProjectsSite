import { useContext, useEffect, type JSX } from "react";
import { Link, useSearchParams } from "react-router-dom";
import EditWindowBase from "../components/window/EditWindowBase";
import LoginWindowDescription from "../components/window/WindowDescriptions/LoginWindowDescription";
import Constants from "../enum/Constants";
import UserData from "../models/UserData";
import LogTools from "../tools/LogTools";
import { UserContext } from "../utilities/Contexts";

export default function Login(): JSX.Element {
  const context = useContext(UserContext);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    // Check if user was redirected due to session expiration
    if (searchParams.get("expired") === "true") {
      LogTools.setInfoNotification("Your session has expired. Please sign in again.");

      // Remove the flag so a page refresh doesn't show the message again
      setSearchParams(
        (params) => {
          params.delete("expired");
          return params;
        },
        { replace: true },
      );
    }
  }, [searchParams, setSearchParams]);

  // Once the user is set, LoginScene leaves for the home page
  function handleLoginResponse(content: unknown): void {
    if (content instanceof UserData && context.setUser) {
      context.setUser(content);
    }
  }

  return (
    <>
      <EditWindowBase responseHandler={handleLoginResponse} windowDescription={new LoginWindowDescription()} />
      <nav className="login-links">
        <Link to={Constants.RegisterRoute}>New here? Create an account</Link>
        <Link to={Constants.ResetPasswordRoute}>Forgot password</Link>
      </nav>
    </>
  );
}
