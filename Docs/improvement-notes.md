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
- Movi can go on where a film was left (its `resume` attribute, kept on the device).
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

## 6. Investment fund comparison (planned with the owner 2026-12-19, not started)

A page that compares OTP's investment funds side by side: past yields, risk, and how the two relate. OTP publishes all of it, but one fund at a time. It refreshes once a week, with a button to update by hand.

It is independent of the redesign up to the page itself. The page goes into the redesign's frame, which is there (2026-12-19). Remove a step from here once it is done.

### Decisions

- **Funds:** every fund OTP Alapkezelő lists, one retail series each, compared in HUF. Capital-protected and closed-end funds are included but marked, because volatility doesn't describe their risk well.
- **Series:** never the institutional "I". Of the others, the one with the longest history; between equally old ones the HUF one, then the first letter. On 2026-12-19 that picks 64 of the 68 funds: 50 in HUF, 11 in EUR, 3 in USD. The other four are new and have no priced retail series yet. Taking the HUF series whenever there is one would cut *OTP Közép-Európai* from 2005 to 2022.
- **Currency:** prices are stored as published and converted with MNB's rate of the day, so a switch to the fund's own currency can come later.
- **Admin only**, the page and its endpoints. OTP's legal notice (https://www.otpalapkezelo.hu/hu/jogi-nyilatkozat) allows only personal use without their written permission, so ask them (`levelek@otpalap.hu`) before opening it to another role. For the same reason, and because this repository is public, never commit their data, not even as test data.
- **A comparison, not advice:** the page says that past performance doesn't guarantee future returns.

### Sources (checked 2026-12-19)

**OTP Alapkezelő**, the JSON API behind their own price pages: `https://www.otpalapkezelo.hu/apps3/fund-assets/api`. It is undocumented, so it can change without notice. Their `robots.txt` blocks nothing.
- Send `Accept-Language: hu` with every request: without it `fund-details` and `risk-indicator` answer 400.
- `/exchange-rate/init`: every series (120) with its ISIN, name, type, currency, start date, latest price and the fund's net asset value. The fund and its series letter are only in the name (`... "A" sorozat`).
- `/yield-graph/data/{isin}?type=ASSET_PRICE&start-date=yyyy-MM-dd&end-date=yyyy-MM-dd`: daily prices, the whole history in one answer (30 years: 316 KB in 0.3 s).
  - A few dates come twice with the same price (two per fund in 2024), so the import has to accept that.
  - Most funds' latest price is two or three days old.
- `/fund-details/{isin}`: all series of the fund, with the official risk level (1-7), the recommended holding period and the payout time.
- `/yield/risk-indicator/{isin}` and `/yield/retrospective-yields/{isin}`: OTP's own volatility, Sharpe ratio, largest fall and yields at the last month's end, to check ours against.
- **Leave their CSV download alone:** it is behind a CAPTCHA, so they don't want it automated.

**MNB exchange rates:** the SOAP service at `http://www.mnb.hu/arfolyamok.asmx` (`GetExchangeRates`; HTTPS answers 404), made for programs. The rates have a decimal comma and a `unit` to divide by. ([documentation](https://www.mnb.hu/letoltes/documentation-on-the-mnb-s-web-service-on-current-and-historic-exchange-rates.pdf))

**KSH inflation:** table 1.2.1.2, https://www.ksh.hu/stadat_files/ara/hu/ara0040.csv (Windows-1250, semicolons, decimal commas). Its second block has the month-on-month index (*Előző hónap = 100,0%*), which chains into a price level.
- It starts in January 2017, so a 10-year window already lacks a month. Keep every month once read, and enter the older ones once by hand.

**Fees** are only in the key information PDFs (`KBI_*.pdf`) linked from each fund's page. They rarely change: fill them in by hand once, with the date, and check them once a year.

### Figures

Calculated from the stored prices by static methods in `Backend/Tools/`, with their types in `Communication/`.
- **Yield:** this year, 1, 3, 5 and 10 years and since launch, yearly above one year, and the same after inflation.
- **Risk:** volatility, the largest fall and how long the recovery took, the worst 12 months, and the official risk level.
- **Yield for the risk:** the Sharpe ratio, with *OTP Prémium Pénzpiaci Alap* (prices from 2013-09-25) as the cash it is measured against, and the Calmar ratio (yield divided by the largest fall).
- **Holding periods:** every 1, 3 and 5-year period in the fund's history: how often it lost money, and the worst, the median and the best result.
- **Correlation** between each pair of funds.
- A period longer than the fund's history shows "n/a". Of the 64 funds, 56 have 3 years, 47 have 5 and 36 have 10.

**Volatility uses weekly returns:** every overlapping 5-price-day return, times the square root of 52. One fixed weekday a week is too noisy: *OTP Prémium Kiegyensúlyozott* gave 3.9% to 5.0% for the same year, depending on the day.

**Checking against OTP's figures** (tried 2026-12-19, at the end of November):
- Yields and largest falls of *OTP Prémium Kiegyensúlyozott* matched for 1, 3, 5 and 10 years (within 0.01).
- OTP's volatility is the daily one, times the square root of 250 (within 0.06 on three funds), although their tooltip says weekly. So calculate that too, for the check only.
- Our Sharpe ratio comes out higher than theirs: they measure against a higher cash yield.

### Backend

- **Schema, scripts only** (the owner publishes and re-scaffolds; the names are settled in the scripts). About 200,000 price rows at the start, and 16,000 more a year.
  - the fund: ISIN (unique), name, type, currency, start date, risk level, holding period, payout time, net asset value, the fee and when it was checked, and whether OTP still lists it
  - its prices: one per fund and day, `DECIMAL(19, 8)`
  - the exchange rates and the monthly inflation
  - the update runs: start, end, result.
- **The requests** go through an `HttpClient` behind an interface, so no test reaches the network. Reading the answers is static methods, tested on made-up ones.
- **An update** reads the fund list, each fund's details and its prices since the last stored day, going two weeks back for corrections, then MNB and KSH. That is about 130 requests, two seconds apart: about five minutes. The first one takes the whole histories with the same number of requests.
  - It sends a general client name, without personal details.
  - An answer in an unexpected form changes nothing in the database: the fund is skipped and logged, and several in a row end the run as failed.
  - A 403 or 429 ends the run at once.
- **Weekly:** a `BackgroundService` on a `PeriodicTimer`, like the companion's `FirewallRuleUpdater`, checks at startup and every hour whether the last successful update is over 7 days old. After a failed run it waits a day. Because it goes by age, an app pool that was asleep or restarted just catches up.
- **By hand:** a `POST` starts the same update and returns at once, and a second endpoint tells the progress. One update runs at a time, and a new one can't start within an hour of the last; both hold for the weekly one too.
- **The results** are calculated after each update and on the first request after a start, and kept in memory. They need no table.

### Page

`/funds`, under *Manage*. It isn't in the Lobby mockup, so it is mocked up there first.
- **Yield against risk:** a scatter plot with a dot per fund, and a 1, 3, 5 and 10-year switch.
- **A sortable table** of all the figures, with a filter by fund type.
- **Two to four funds side by side:** their holding periods and their falls over time.
- **The correlation grid.**
- **The status line:** the latest price's date, the last update and its result, *Update now*, and the progress while one runs.
- The charts are our own SVG components in the theme's colors, so the CSP needs no change. Take a library from npm only if they turn out to need more, such as zooming.

### Steps

1. The schema scripts.
2. The sources, the update and the first download.
3. The figures, checked against OTP's on a few funds of different types.
4. The weekly update, the endpoints and their tests.
5. The fees.
6. The mockup, then the page.

**On the live server**, before the first update: it must reach all three sources. The first should print the risk level, 3, and the other two 200.
```powershell
(Invoke-RestMethod "https://www.otpalapkezelo.hu/apps3/fund-assets/api/fund-details/HU0000705025" -Headers @{ "Accept-Language" = "hu" })[0].risk
(Invoke-WebRequest "http://www.mnb.hu/arfolyamok.asmx?wsdl" -UseBasicParsing).StatusCode
(Invoke-WebRequest "https://www.ksh.hu/stadat_files/ara/hu/ara0040.csv" -UseBasicParsing).StatusCode
```

### Later, perhaps

- **OTP's real estate fund.** A sister company runs it, so it isn't in this API. Its price follows valuations, which makes its volatility look too low.
- **Government retail bonds** (MÁP Plusz, PMÁP, Fix MÁP) as a yardstick: their yields have to be modeled.
- **Closed funds**, from BAMOSZ's CSV export (https://www.bamosz.hu/en/letoltesek, with *Show inactives*). They matter for judging OTP's record, not for choosing between funds on sale. The same export is the fallback if OTP's API goes away.
- **Reading the fees from the PDFs.**

## Minor improvements

- **The publish profile repeats the target framework** (noted 2026-12-08). `Backend/Properties/PublishProfiles/FolderProfile.pubxml` has its own `<TargetFramework>net11.0</TargetFramework>`, which is how it kept publishing `net10.0` for two weeks after the move to `net11.0` (section 3). Without the line, the profile would take the project's version.
  - Visual Studio's publish dialog writes the property, so after removing it, edit the profile once in the dialog and check whether it comes back. If it does, keep it and update it with every .NET upgrade.
  - The dialog's other properties (`LastUsedPlatform`, `ProjectGuid`, `_TargetId`, `ExcludeApp_Data` and the rest) stay, and so does the profile's `SelfContained`.
  - `<SelfContained>false</SelfContained>` in `Backend.csproj` and `Tests.csproj` has been the default with a runtime identifier since .NET 8, so there it only says framework-dependent explicitly. It can stay for that.

## Feature ideas

- **More against password guessing:** an account lockout or a CAPTCHA after repeated failed logins, and a cooldown in the login form (only a convenience; the backend's rate limit is what counts). The rate limit counts every request per IP, in memory, which is fine for one server.
