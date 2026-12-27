import { useEffect, useState, type JSX } from "react";
import { ImSpinner2 } from "react-icons/im";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LoginChecker from "./auth/LoginChecker";
import RoleChecker from "./auth/RoleChecker";
import Notification from "./components/Notification";
import Constants from "./enum/Constants";
import RoleEnum from "./enum/RoleEnum";
import Layout from "./layout/Layout";
import LoginScene from "./layout/LoginScene";
import UserContextModel from "./models/UserContextModel";
import UserData from "./models/UserData";
import Categories from "./pages/Categories";
import FileDirectory from "./pages/FileDirectory";
import FileDirectoryRows from "./pages/FileDirectoryRows";
import Funds from "./pages/Funds";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import RDPWhitelist from "./pages/RDPWhitelist";
import Register from "./pages/Register";
import ResetPassword from "./pages/ResetPassword";
import ServerBlocklist from "./pages/ServerBlocklist";
import UserAccounts from "./pages/UserAccounts";
import AccountService from "./services/AccountService";
import LogTools from "./tools/LogTools";
import { UserContext } from "./utilities/Contexts";

export default function App(): JSX.Element {
  const [user, setUser] = useState<UserData>();
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    AccountService.GetLoggedInUser()
      .then(setUser)
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <ImSpinner2 className="spinner" size="50vmin" />;
  }

  function GetAdminOnlyRoutes() {
    return (
      <Route element={<RoleChecker roles={[RoleEnum.Admin]} />}>
        <Route path={Constants.UserAccountsRoute} element={<UserAccounts />} />
        <Route path={Constants.FileDirectoryRowsRoute} element={<FileDirectoryRows />} />
        <Route path={Constants.RDPWhitelistRoute} element={<RDPWhitelist />} />
        <Route path={Constants.ServerBlocklistRoute} element={<ServerBlocklist />} />
        <Route path={Constants.FundsRoute} element={<Funds />} />
      </Route>
    );
  }

  function GetLoggedInOnlyRoutes() {
    return (
      <Route element={<LoginChecker />}>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to={Constants.FileBaseRoute} replace />} />
          <Route path={Constants.FileBaseRoute} element={<Categories />} />
          <Route path={`${Constants.FileBaseRoute}/*`} element={<FileDirectory />} />
          <Route path={Constants.ProfileRoute} element={<Profile />} />
          {GetAdminOnlyRoutes()}
        </Route>
      </Route>
    );
  }

  return (
    <UserContext.Provider value={new UserContextModel(user, setUser)}>
      <BrowserRouter>
        <Routes>
          <Route element={<Notification />}>
            <Route element={<LoginScene />}>
              <Route path={Constants.LoginRoute} element={<Login />} />
              <Route path={Constants.RegisterRoute} element={<Register />} />
              <Route path={Constants.ResetPasswordRoute} element={<ResetPassword />} />
            </Route>
            {GetLoggedInOnlyRoutes()}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </UserContext.Provider>
  );
}
