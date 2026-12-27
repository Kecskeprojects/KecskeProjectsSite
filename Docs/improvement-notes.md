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

## 6. Investment fund comparison

The page is built (2026-12-27); its decisions, sources and figures are in `decisions.md`.

What could still be added:

- **The day and each fund's fall at the mouse,** in the chart of the falls: about 40 lines.
- **The growth over time** as a third chart, from the prices the page has: about 30 lines.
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
