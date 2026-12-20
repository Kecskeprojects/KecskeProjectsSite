export default class Constants {
  static GetUserStateEndpoint = "/Account/GetLoggedInAccount";
  static LoginEndpoint = "/Account/Login";
  static LoginRoute = "/login";
  static RegisterRoute = "/register";
  static ResetPasswordRoute = "/reset-password";
  static FileBaseRoute = "/files";
  static SecurityRoute = "/security";
  // The sidebar's id, by which its buttons open it
  static SidebarId = "sidebar";
  // File directories per level of the sidebar's tree, until "Show all"
  static SidebarFileDirectoryLimit = 6;
  // Where the device remembers that the sidebar is folded
  static SidebarFoldedKey = "sidebar-folded";
  // The limits the backend checks (CredentialsData, ResetPasswordData)
  static MaxUserNameLength = 200;
  static MinPasswordLength = 6;
  static MaxPasswordLength = 100;
  static SecretKeyLength = 36;
  static DebugSeparator = "============================================================";
}
