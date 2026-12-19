export default class Constants {
  static GetUserStateEndpoint = "/Account/GetLoggedInAccount";
  static LoginEndpoint = "/Account/Login";
  static LoginRoute = "/login";
  static RegisterRoute = "/register";
  static ResetPasswordRoute = "/reset-password";
  static FileBaseRoute = "/files";
  // The limits the backend checks (CredentialsData, ResetPasswordData)
  static MaxUserNameLength = 200;
  static MinPasswordLength = 6;
  static MaxPasswordLength = 100;
  static SecretKeyLength = 36;
  static DebugSeparator = "============================================================";
}
