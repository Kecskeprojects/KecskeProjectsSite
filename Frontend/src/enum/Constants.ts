export default class Constants {
  static GetUserStateEndpoint = "/Account/GetLoggedInAccount";
  static LoginEndpoint = "/Account/Login";
  static LoginRoute = "/login";
  static RegisterRoute = "/register";
  static ResetPasswordRoute = "/reset-password";
  static ProfileRoute = "/profile";
  static FileBaseRoute = "/files";
  static UserAccountsRoute = "/user-accounts";
  static FileDirectoryRowsRoute = "/file-directories";
  static RDPWhitelistRoute = "/firewall/whitelist";
  static ServerBlocklistRoute = "/firewall/blocklist";
  static FundsRoute = "/funds";
  static FileQueryName = "file";
  static AccountQueryName = "account";
  static FileDirectoryQueryName = "folder";
  static RegistrationCodeHashName = "code";
  static NoResponseError = "The server can't be reached. Please try again later.";
  static UnexpectedError = "Unexpected error!";
  static SizeUnits = ["B", "KB", "MB", "GB", "TB"];
  // Whole rows of a grid with 2, 3, 4 or 6 columns
  static ListPartLength = 48;
  // How far from the window a part still has its items on the page: two screens each way
  static ListPartNearMargin = "200% 0px";
  static UpNextLength = 20;
  static TextPreviewLength = 64 * 1024;
  // With 16 the player read parts of a film twice; its own default is about 250
  static PlayerBufferInMB = 64;
  // Of a larger file the player keeps only 8%, which has to hold the largest font inside
  static PlayerWholeFileInMB = 250;
  // The player's number for a stream that is a file attached to the film, such as a font
  static PlayerAttachmentType = 3;
  // A chunk the server didn't answer is sent again after each of these
  static UploadRetryDelaysInMs = [2_000, 5_000, 15_000];
  // The backend gives the funds' figures for each of these numbers of years
  static FundYears = [1, 3, 5, 10];
  static DefaultFundYears = 3;
  // The backend gives a price for each
  static WeekdaysInYear = 261;
  // The one the yield for the risk is measured from, as FundConstants.CashFundCode in the backend
  static MoneyMarketFundCode = "HU0000712161";
  static FundNameColumn = "Fund";
  static DefaultFundColumn = "Yearly yield";
  static FundSimilarityColumn = "Similarity";
  // With their colors in variables.css
  static MaxPickedFunds = 3;
  // Of the dot of a fund that moves exactly as the first picked one
  static FundDotMinOpacity = 0.2;
  // In percent: how far apart the lines of the axis can be, in a chart over time
  static FundChartSteps = [5, 10, 20, 50, 100, 200, 500];
  static SidebarId = "sidebar";
  // On each level of the tree, until "Show all"
  static SidebarFileDirectoryLimit = 6;
  static SidebarFoldedKey = "sidebar-folded";
  static ThemeKey = "theme";
  // Between the button and the list above it
  static ThemeMenuGapInPixels = 8;
  // The limits the backend checks (CredentialsData, ResetPasswordData, ChangePasswordData)
  static MaxUserNameLength = 200;
  static MinPasswordLength = 12;
  static MaxPasswordLength = 100;
  static SecretKeyLength = 36;
  static DebugSeparator = "============================================================";
}
