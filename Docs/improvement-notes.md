# Improvement notes

Open work, kept so it can be picked up later. Items are removed once they are applied; the git history has the earlier work. Known issues left as they are are in `known-issues.md`, and decisions and code facts in `decisions.md`. Last brought up to date 2026-12-27.

## 1. After the go-live

The redesign is built, and the site is live since 2026-12-27, at https://www.kecske-projects.hu. What shows up there is fixed first; the points on the code in section 2 come after that (the owner, 2026-12-25).

What is set on the server by hand, and how, is in `Deployment/Server-Setup.txt` of the `Build` repository, for a reinstall too. Only what is still to do is here.

### The first opening after a restart is slow (the owner, 2026-12-27)

After a recycle of the app pool the site loads noticeably longer once, whatever the size of the folder. That is the backend's first use: .NET compiles the code as it is needed, and the first query sets up EF and the connection to SQL Server. On the dev PC it takes 1.3 seconds together. What can be done, the simplest first:
- **No recycling by the clock.** IIS recycles an app pool every 29 hours by itself, so this happens nearly every day. IIS Manager > *Application Pools* > the pool > *Recycling...* > untick *Regular time intervals (in minutes)*. Then only a deploy or a restart of the server is left. Add it to `Server-Setup.txt` once it is set.
- **See whether the backend starts before the first visitor,** as it is set up to. Recycle the pool, open no page for a minute, and look into the Event Viewer (*Windows Logs* > *Application*, source *IIS AspNetCore Module V2*) for "started successfully" at the time of the recycling. That the pool's process runs proves nothing: `AlwaysRunning` starts it with or without the backend.
- **The backend compiled ahead** (`PublishReadyToRun`, one line): 0.85 instead of 1.3 seconds on the dev PC, for 14 MB more to publish.

### To try in the browsers

- **The CSP is enforced from the next deploy of the frontend on (2026-12-27).** Until then the live site only reported, and its only message was the player's request for a font from Google. Tried before with the built site in headless Firefox and Chrome: every page, a video, a sound, styled subtitles, a picture, a text, an upload and a download, and only the font was refused. After the deploy, play a film, upload a file and download one with the console open. If something is refused, name the header `Content-Security-Policy-Report-Only` again in `frontend-web.config`.
- **Chrome's Lighthouse** on each page, and any other error in the console.
- **Real devices:** an iPhone (from iOS 17), an Android phone and Windows, in Chrome and Firefox, after the CSP is enforced. So far the owner uses Firefox on Windows, and has seen the login on a phone.
  - *The page:* `fonts.html` (`Frontend/UI-Test/v3/`) on each. In a long list, scroll fast and check that the rows keep up.
  - *The player:* several audio and subtitle tracks, styled subtitles with fonts inside, HEVC, and a large file. Headless Firefox couldn't decode HEVC: it said *Format Unsupported*, and played the film after *Try Software Decoding*. See whether a real window, which has the graphics card, plays it at once. See also whether the sound goes on in a hidden tab, where Movi starts a worker from a `blob:`.
  - *On an iPhone* fullscreen only fills the browser's window, with its bars: Safari lets nothing but `<video>` do more there, and Movi draws on a canvas (its issue #24).
  - *Uploads:* several files at once, one of them over 100 MB. Drag files from the Explorer over a folder's page and out of the window again: the sign has to go. Drag a picture of the page itself: the sign must not come. On a phone, lock the screen during an upload and see whether it goes on afterwards.
  - *Real phone photos:* only made-up ones were tried (2026-12-21). A portrait one should show its size upright. An iPhone's HEIC is stored as tiles, which ffprobe may list as streams of their own, so its size could come out as one tile's (512 × 512). The whole picture's size would then be in `-show_stream_groups`.

### In the first weeks

- **Dynamic IP Restrictions**, so one address can't send too many requests at once. The role service for it is installed. The site > *IP Address and Domain Restrictions* > *Edit Dynamic Restriction Settings*: 200 requests at once, 1000 in 10,000 ms, and *Enable Logging Only Mode*. Use the site for a week: open large folders, play films, upload. If IIS's log has no line of ours with the status 403 and the substatus 501 or 502, turn the logging mode off; otherwise raise the numbers.
- **HSTS for a year.** The header now sets a day (`max-age=86400`). After a week without trouble (from 2027-01-03 on), set `max-age=31536000` in `frontend-web.config` and deploy again. The certificate has to renew by itself before that, as nobody can click past the warning about an expired one. Check: `curl.exe -sI https://www.kecske-projects.hu/ | findstr /i strict`.
- **RDP from outside.** The Firewall page works on the server (2026-12-27). The router passes on the visitors' own addresses (IIS's logs, 2026-12-26), so the whitelist sees who connects.
  1. On the router, forward a high port (49152 to 65535) to port 3389 of the server, TCP only. The server's own port stays 3389, so the firewall rules fit. Don't write the port down here, as this repository is public. Connect with `address:port`.
  2. Check from a PC outside, such as on a phone's hotspot: `Test-NetConnection <address> -Port <port>` says `TcpTestSucceeded : False` before the hotspot's address is allowed on the Firewall page, and `True` after.

## 2. The frontend

**Two points on the code, to look at with the owner once the site runs well (the owner, 2026-12-26).** How each is solved isn't decided yet.
- **The constructors of the window descriptions should do as little as possible.** The fields (`inputArray`), the extra buttons and the like belong outside of them. Five of the eleven have a constructor, and each makes its `inputArray` there: `AccountWindowDescription` (its extra buttons and its title too), `AllowOwnAddressWindowDescription`, `FileDirectoryRowWindowDescription`, `RegisterWindowDescription` and `UploadWindowDescription`. Mostly it is there because a field's `startValue` comes from what is edited; for the registration that is only the code of an invite link.
- **There are far too many interfaces.** To find out: which of them have a reason. Counted 2026-12-26: 50 of the 164 files in `src/` are one. 28 of these are used by a single file, and all but one are the props of a component (`I...Props`). Eight describe the backend's JSON (`interface/json/`), nearly all of them used only by the model made from it and the service that asks for it. The rule of one interface per file (`CLAUDE.md`) makes each of them a file of its own.

**Not decided yet:**
- **A question before an extra button acts** (*New secret key*, *Reject and block*, *Stop sharing*, *Remove the restriction*): one property of the button, about 15 lines (an idea of 2026-12-26).
- **The countdown ring on the Firewall page, to look at again later (the owner, 2026-12-24).** The Lobby mockup has it beside the caller's own address (`firewall()` in `Frontend/UI-Test/v3/lobby/app.js`): a ring that empties, with the minutes left in it. The page says until when the address is allowed instead. The ring would cost about 60 lines, a timer included, and the backend would have to send `RDPAccessExpirationMinutes`.
- **To look at again later (the owner, 2026-12-23, from the review for overengineering).** Both stay for now:
  - *A video's length and a picture's size in the lists.* They cost about 250 lines, ffprobe's facts file beside each thumbnail, and the reading of those files at a folder's first listing after a start.
  - *Dropping files anywhere on a file directory's page* (`FileDrop`). Dropping them only on the upload form would save about 85 lines.

**Improvements:**
- **A seek while a very slow read still runs (investigated 2026-12-27).** Movi waits about a second for a running read, and then moves its reader although that read goes on. With reads slowed to 3.5 seconds in a test, the film stood still for up to 18 seconds, and then went on with its sound. The live site needed at most 0.8 seconds. To try: `MoviTools.keepSeeksApart` also waits until `demuxInFlight` is false.
- **The browser tests in Firefox and WebKit too** (asked for by the owner 2026-12-19, not started). They run in the installed Chrome only (`vitest.config.ts`). WebKit is the engine Safari is built on, so it is the closest to an iPhone without one, but Playwright's build isn't Safari itself: the real devices still have to be tried. Headless, both decode videos without the graphics card, so a fault of timing in the player, like the lost sound of 2026-12-27, may not show.
  - Playwright brings its own builds of both, downloaded once per PC (`npx playwright install firefox webkit`, again after each Playwright update). It can't use the installed Firefox.
  - Add `{ browser: "firefox" }` and `{ browser: "webkit" }` to `instances`. The `chrome` channel then moves from the shared launch options to the Chromium instance.
  - In WebKit, Tab may skip links, as in Safari (a setting on the Mac), so the Tab tests may need their own expectation there.
- **Validation while typing** (a former code TODO in `Frontend/src/components/InputBase.tsx`). No form has a `validation` callback yet. The login, register, reset and password forms have the browser's own checks (`required` and the lengths from `Constants.ts`), and the backend checks everything anyway; this is only for the user. To match the backend's limits: a user name of 1 to 200 characters, a password of 12 to 100 (`CredentialsData`), and a file name of at most 255.
- **Optional for passwords:** a strength meter, a list of common ones, or a Have I Been Pwned check. A password has at least 12 characters and no rule for the kinds of them (the owner, 2026-12-26).
- **`theme-color` could follow the theme** (a former code TODO in `Frontend/index.html`).

**Later:**
- Movi can go on where a film was left (its `resume` attribute, kept on the device).
- A name filter inside `List` (the owner, 2026-12-20: useful, and for now in the frontend only).
- Compressing the backend's answers: the server has no types for that (`dynamicTypes` is empty), so the list of 5,000 files goes out as 936 KB instead of 180.
- The Console look as an easter egg (v4, `Frontend/UI-Test/v3/README.md`).

## 3. Deployment and CI/CD (not started)

There is no CI (no `.github/workflows/`). The plan from the Discord bot (not started there either): GitHub Actions on a Windows runner that builds the projects (warnings are errors since 2026-11-30, so the build alone checks the analyzers) and runs `dotnet format --verify-no-changes`, the BOM check and the tests.
- Open: whether the runner image has LocalDB, which the `Integration/Database` tests need. GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine.
- The frontend's `npm run build` (type check, lint with zero warnings, bundle; since 2026-11-30) and `npm test` could run on Linux: git tracks one `services/` folder since 2026-11-30 (it had a `Services/` too, which a case-sensitive file system would have kept apart). The backend builds with `dotnet build`, the solution doesn't (the SSDT project, section 4); whether the backend builds on a Linux runner is untested.
- The deploy script in `Build/` could switch from VS MSBuild to `dotnet publish`, but it works as it is. A publish in CI would have caught the publish profile that targeted `net10.0` for two weeks after the move to `net11.0` (fixed 2026-11-30).

## 4. `Database/` as an SDK-style SQL project (investigated in the bot 2026-11-19, not started)

`Database.sqlproj` is in the same original SSDT format as the bot's.
- The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included, and lets `dotnet build` build the whole solution (now MSB4278).
- Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
- `Update-Database.cmd` stays as it is, as the new project gives a `.dacpac` too. In `database-deploy.cmd` only the build changes, to `dotnet build`. Development would be published with SqlPackage, as Visual Studio couldn't (Microsoft's docs, 2026-12-26; not tried).
- Revisit when Visual Studio supports them. The conversion steps and the tool details are in the bot's notes.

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
