import { useContext, type JSX } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { UserContext } from "../utilities/Contexts";

// The pages share it, so its intro plays only once
export default function LoginScene(): JSX.Element {
  const context = useContext(UserContext);

  if (context.user?.AccountId) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="login-scene">
      <div className="aurora">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <div className="drop"></div>
      <div className="rings">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>
      <div className="login-card glass">
        <div className="wordmark">
          KECSKE<span>projects</span>
        </div>
        <Outlet />
      </div>
    </main>
  );
}
