namespace Backend.Constants;

public static class FundConstants
{
    // The funds are compared in it
    public const string Currency = "HUF";

    // OTP Prémium Pénzpiaci Alap, a money market fund, which counts as cash
    public const string CashFundCode = "HU0000712161";

    public static readonly int[] YearsToCompare = [1, 3, 5, 10];

    public const int PriceDaysInWeek = 5;
    public const int WeeksInYear = 52;
    public const int MonthsInYear = 12;

    // Only institutions can buy it
    public const string InstitutionalSeries = "I";

    // Part of the first one became the second in 2023. In their prices that looks like a loss, which nobody had
    public static readonly string[] LeftOutFundNames = ["OTP Orosz Részvény Alap", "OTP Orosz Részvény Alap IL"];

    // Behind the newest price of all funds. A fund without a new one for longer has ended, but stays in OTP's list
    public const int MaxDaysWithoutPrice = 14;

    // Before the first price of any fund
    public const string FirstDate = "1996-01-01";

    // There are new prices once a day
    public static readonly TimeSpan BrowserCacheAge = TimeSpan.FromDays(1);

    public static readonly TimeSpan RequestTimeout = TimeSpan.FromSeconds(20);

    // Between two funds, in development only, where the page is loaded far more often than once a day
    public const int MinWaitInMs = 10;
    public const int MaxWaitInMs = 100;

    // OTP answers some requests only with a language
    public const string RequestLanguage = "hu";
    public const string RequestUserAgent = "fund-comparison/1.0";

    public const string OtpAddress = "https://www.otpalapkezelo.hu/apps3/fund-assets/api";

    public static readonly Uri FundListAddress = new($"{OtpAddress}/exchange-rate/init");

    // MNB has it without HTTPS only
    public static readonly Uri ExchangeRateAddress = new("http://www.mnb.hu/arfolyamok.asmx");
    public const string ExchangeRateAction = "http://www.mnb.hu/webservices/MNBArfolyamServiceSoap/GetExchangeRates";

    // Eurostat's price level of everything in Hungary, with the average of 2025 as 100
    public static readonly Uri InflationAddress =
        new("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?format=JSON&geo=HU&unit=I25&coicop18=TOTAL");
}
