export default class Constants {
  static GetUserStateEndpoint = "/Account/GetLoggedInAccount";
  static LoginEndpoint = "/Account/Login";
  static LoginRoute = "/login";
  static RegisterRoute = "/register";
  static ResetPasswordRoute = "/reset-password";
  static FileBaseRoute = "/files";
  static SecurityRoute = "/security";
  // In the address of a file directory: the name of the file open in the viewer
  static FileQueryName = "file";
  // The items in a part of a list: whole rows of a grid with 2, 3, 4 or 6 columns
  static ListPartLength = 48;
  // The files the viewer lists under "Up next"
  static UpNextLength = 20;
  // In bytes: how much of a text file the viewer shows
  static TextPreviewLength = 64 * 1024;
  // How far the player reads ahead, also before Play. With 16 it read parts of a film twice; its own default is about 250
  static PlayerBufferInMB = 64;
  // It reads a file up to this size whole. Of a larger one it keeps only 8%, which has to hold the largest font inside
  static PlayerWholeFileInMB = 250;
  // The player's number for a stream that is a file attached to the film, such as a font
  static PlayerAttachmentType = 3;
  // How long to wait before a chunk the server didn't answer is sent again, for as many tries as there are times
  static UploadRetryDelaysInMs = [2_000, 5_000, 15_000];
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
