# Improvement notes

Open work, kept so it can be picked up later. Items are removed once they are applied; the git history has the earlier work. Known issues left as they are are in `known-issues.md`, and decisions and code facts in `decisions.md`. Last brought up to date 2026-12-27.

## 1. After the go-live

The redesign is built, and the site is live since 2026-12-27, at https://www.kecske-projects.hu. The owner has tried it there, on the server, in Firefox and Chrome on Windows, and on an Android phone, and nothing is left to do for it. What is set on the server by hand, and how, is in `Deployment/Server-Setup.txt` of the `Build` repository, for a reinstall too.

## 2. The frontend

**Improvements:**
- **A seek while a very slow read still runs (investigated 2026-12-27).** Movi waits about a second for a running read, and then moves its reader although that read goes on. With reads slowed to 3.5 seconds in a test, the film stood still for up to 18 seconds, and then went on with its sound. The live site needed at most 0.8 seconds. To try: `MoviTools.keepSeeksApart` also waits until `demuxInFlight` is false.
- **Validation while typing** (a former code TODO in `Frontend/src/components/InputBase.tsx`). No form has a `validation` callback yet. The login, register, reset and password forms have the browser's own checks (`required` and the lengths from `Constants.ts`), and the backend checks everything anyway; this is only for the user. To match the backend's limits: a user name of 1 to 200 characters, a password of 12 to 100 (`CredentialsData`), and a file name of at most 255.
- **Optional for passwords:** a strength meter, a list of common ones, or a Have I Been Pwned check. A password has at least 12 characters and no rule for the kinds of them (the owner, 2026-12-26).
- **`theme-color` could follow the theme** (a former code TODO in `Frontend/index.html`).

**Later:**
- Compressing the backend's answers: the server has no types for that (`dynamicTypes` is empty), so the list of 5,000 files goes out as 936 KB instead of 180.
- The Console look as an easter egg (v4, `Frontend/UI-Test/v3/README.md`).

## 3. Automatic builds, together with a more streamlined deployment (later: the owner, 2026-12-27)

There is no CI (no `.github/workflows/`), and a deployment is several steps by hand: the scripts in `Build/`, a commit and a push there, and a pull on the server. Both are to be looked at together. How the deployment gets simpler isn't planned yet.

**The build** (the plan from the Discord bot, not started there either): GitHub Actions on a Windows runner that builds the projects, which checks the analyzers too, as warnings are errors, and runs `dotnet format --verify-no-changes`, the BOM check, `npm run build` and all the tests. About 50 lines, and free for a public repository. Investigated 2026-12-27:
- The runner image (`windows-2025`) has LocalDB, the .NET 11 SDK and Chrome. Not tried there yet.
- A fresh clone, without the settings files git ignores, builds, and passes the format check, the backend's tests and the frontend's `node` tests. Its `browser` tests weren't tried. Only `VITE_BACKEND_URL=/api` has to be set, or `SortTools.test.ts` stops.
- The projects are built one by one, as `dotnet build` can't build the solution (the SSDT project, section 4).
- GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine. That rules out the live server as one.

The deploy script in `Build/` could switch from VS MSBuild to `dotnet publish`. A publish in CI would have caught the publish profile that targeted `net10.0` for two weeks after the move to `net11.0` (fixed 2026-11-30).

## 4. `Database/` as an SDK-style SQL project (investigated in the bot 2026-11-19, not started)

`Database.sqlproj` is in the same original SSDT format as the bot's.
- The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included, and lets `dotnet build` build the whole solution (now MSB4278).
- Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
- `Update-Database.cmd` stays as it is, as the new project gives a `.dacpac` too. In `database-deploy.cmd` only the build changes, to `dotnet build`. Development would be published with SqlPackage, as Visual Studio couldn't (Microsoft's docs, 2026-12-26; not tried).
- It waits until Visual Studio supports them (the owner, 2026-12-27; no date for it is known). The conversion steps and the tool details are in the bot's notes.

## 5. What .NET 11 can still bring (investigated 2026-12-08, not started)

The move to `net11.0` needed no code changes beyond the publish profile, and most of .NET 11's gains (the JIT, the GC, EF's query work) come without any. One thing needs a step of its own. What .NET 11 has that doesn't apply here, and its new CSRF check, are in `decisions.md`.

**Runtime async.** .NET 11 can run `async` methods in the runtime itself instead of through the state machines the compiler builds for them. It is opt-in, and nothing here turns it on. One line in `Directory.Build.props` does, for every project: `<Features>runtime-async=on</Features>`.
- Stack traces of exceptions from async code lose the state-machine frames, which shortens what `ErrorLoggingFilterAttribute` and the file logger write.
- It allocates less per `await`.
- It goes back off by removing the line. After turning it on, run the tests and read the logs for a while. ([.NET 11 runtime](https://learn.microsoft.com/en-us/dotnet/core/whats-new/dotnet-11/runtime))

## 6. Investment fund comparison (planned anew with the owner 2026-12-27)

A page for the admin that compares OTP's investment funds: past yields, risk, and how the two relate. OTP publishes all of it, but one fund at a time. The first plan (2026-12-19) stored every price in the database and updated them each week. Trying it showed that nothing has to be stored: the whole history of all 68 funds, the exchange rates and the inflation arrive in about 5 seconds.

### Decisions

- **Nothing is stored.** The backend reads the sources when the page asks, and the browser keeps the answer for a day. So after a deploy that changes the answer, the page may get the old one until then: give the request another name. If a source is down or has changed, the page shows an error until it works again.
- **Funds:** every fund OTP Alapkezelő lists, one retail series each. Never the institutional "I". Of the others, the one with the longest history; between equally old ones the HUF one, then the first letter. Capital-protected and closed-end funds are included but marked, because volatility doesn't describe their risk well.
- **Compared in HUF,** converted with MNB's rate of the day. It matters: the short euro bond fund made 1.8% in EUR in a year and lost 4.5% in HUF.
- **A column for the yield after inflation** (the owner, 2026-12-27). It doesn't change the order of the funds, but shows whether they gained anything.
- **No fees.** The running ones are already taken off a fund's price. Only the bank's fees for buying and selling are missing.
- **A table, not a `List`,** as comparing needs columns. The shared classes stay as they are.
- **Admin only**, the page and its endpoint. OTP's legal notice (https://www.otpalapkezelo.hu/hu/jogi-nyilatkozat) allows only personal use without their written permission, so ask them (`levelek@otpalap.hu`) before opening it to another role. For the same reason, and because this repository is public, never commit their data, not even as test data.
- **A comparison, not advice:** the page says that past performance doesn't guarantee future returns.

### Sources (checked 2026-12-27)

**OTP Alapkezelő**, the JSON API behind their own price pages: `https://www.otpalapkezelo.hu/apps3/fund-assets/api`. It is undocumented, so it can change without notice. Their `robots.txt` blocks nothing.
- Send `Accept-Language: hu` with every request: without it `fund-details` answers 400.
- `/exchange-rate/init`: every series (120). The fund and its series letter are only in the name (`... "A" sorozat`, or no letter if there is one series).
- `{isin}` below is the international number of a security, `Fund.FundCode` in the code.
- `/yield-graph/data/{isin}?type=ASSET_PRICE&start-date=yyyy-MM-dd&end-date=yyyy-MM-dd`: daily prices, the whole history in one answer. Both dates are needed. A few days come twice with the same price.
- `/fund-details/{isin}`: all series of the fund, with the official risk level (1-7) and the recommended holding time.
- `/yield/risk-indicator/{isin}` and `/yield/retrospective-yields/{isin}`: OTP's own volatility, Sharpe ratio, largest fall and yields at the last month's end, for 53 of the funds. Only to check ours against.
- **Leave their CSV download alone:** it is behind a CAPTCHA, so they don't want it automated.

**MNB exchange rates:** the SOAP service at `http://www.mnb.hu/arfolyamok.asmx` (`GetExchangeRates`; HTTPS answers 404), made for programs. The rates have a decimal comma and a `unit` to divide by. ([documentation](https://www.mnb.hu/letoltes/documentation-on-the-mnb-s-web-service-on-current-and-historic-exchange-rates.pdf))

**Inflation from Eurostat:** the price level of every month since 1996 (`prc_hicp_minr`), in one answer. KSH's own table starts in 2017, too late for ten years. Over the last three years the two differ by 0.1 percentage points a year (3.4% and 3.3%).

### Figures

Calculated from the prices by static methods in `Backend/Tools/`, for 1, 3, 5 and 10 years. A period longer than the fund's history has none: 56 of the 68 funds have 3 years.
- **Yield** a year, and the same after inflation.
- **Risk:** volatility and the largest fall.
- **Yield for the risk:** the Sharpe ratio, with *OTP Prémium Pénzpiaci Alap* (prices from 2013-09-25) as the cash it is measured against.
- **Holding periods:** of every 1, 3, 5 or 10-year period in the fund's history, how many lost money, and the worst. The page also says how long the history is: a fund from 2021 has only lived through good 3-year periods.
- **Similarity** of two funds: the correlation of their weekly yields, in HUF, so funds in one foreign currency look more alike than in their own. A week begins on every weekday here too, as one fixed weekday changes the result by 0.12 on average. Only the days both have prices for count: the last price of one fund was three weeks older than the others', and counting those weeks as no change gave 0.19 instead of 0.61.

**Volatility uses weekly returns:** every overlapping 5-price-day return, times the square root of 52. One fixed weekday a week is too noisy: *OTP Prémium Kiegyensúlyozott* gave 3.9% to 5.0% for the same year, depending on the day.

**Checked against OTP's figures** (2026-12-27, for the end of November, all 53 funds and each period): the yields are at most 0.013 percentage points off, the largest falls match, and the volatility from daily prices (times the square root of 250, as OTP does it) is within 0.2, but for the Russian fund. OTP's Sharpe ratio is lower, as they measure against a higher cash yield. The Russian fund's prices jump, as part of it was split off in March 2023, so its figures say little.

### Steps

Remove a step once it is done. The page can go live as it is, and the rest can follow at any time.

5. **How similarly the funds move:** for one picked fund, a column that shows it for each of the others, to sort by. A grid of all pairs would have 1,540 of them.
6. **The chart** of yield against risk, a dot for each fund, which follows the switch and the filter. Our own SVG in the theme's colors, so the CSP needs no change.
7. **Two to four funds side by side,** with their falls over time.

**On the live server**, before the first deploy: it must reach all three sources. Open these addresses in its browser; the first and the last show data, and the second a page that describes the service:
- https://www.otpalapkezelo.hu/apps3/fund-assets/api/exchange-rate/init
- http://www.mnb.hu/arfolyamok.asmx
- https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?format=JSON&geo=HU&unit=I25&coicop18=TOTAL

### Later, perhaps

- **OTP's real estate fund.** A sister company runs it, so it isn't in this API. Its price follows valuations, which makes its volatility look too low.
- **Government retail bonds** (MÁP Plusz, PMÁP, Fix MÁP) as a yardstick: their yields have to be modeled.
- **Closed funds**, from BAMOSZ's CSV export (https://www.bamosz.hu/en/letoltesek, with *Show inactives*). They matter for judging OTP's record, not for choosing between funds on sale. The same export is the fallback if OTP's API goes away.

## Minor improvements

- **The publish profile repeats the target framework** (noted 2026-12-08). `Backend/Properties/PublishProfiles/FolderProfile.pubxml` has its own `<TargetFramework>net11.0</TargetFramework>`, which is how it kept publishing `net10.0` for two weeks after the move to `net11.0` (section 3). Without the line, the profile would take the project's version.
  - Visual Studio's publish dialog writes the property, so after removing it, edit the profile once in the dialog and check whether it comes back. If it does, keep it and update it with every .NET upgrade.
  - The dialog's other properties (`LastUsedPlatform`, `ProjectGuid`, `_TargetId`, `ExcludeApp_Data` and the rest) stay, and so does the profile's `SelfContained`.
  - `<SelfContained>false</SelfContained>` in `Backend.csproj` and `Tests.csproj` has been the default with a runtime identifier since .NET 8, so there it only says framework-dependent explicitly. It can stay for that.

## Feature ideas

- **More against password guessing:** an account lockout or a CAPTCHA after repeated failed logins, and a cooldown in the login form (only a convenience; the backend's rate limit is what counts). The rate limit counts every request per IP, in memory, which is fine for one server.
