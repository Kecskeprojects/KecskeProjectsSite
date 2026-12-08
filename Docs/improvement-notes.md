# Improvement notes

Open work, kept so it can be picked up later. Items are removed once they are applied; the git history has the earlier work. Known issues left as they are are in `known-issues.md`, and decisions and code facts in `decisions.md`. Last brought up to date 2026-12-01.

## 1. Security (from the review of 2026-11-30)

- **Turn the CSP on, after the next deploy (2026-12-01).** `frontend-web.config` (the `Build` repository) gives the page the security headers and the CSP, the CSP still as `Content-Security-Policy-Report-Only`, so the browser only reports what it would block. After the deploy, use every page on the live site (log in, the file browser with a video, Security) with the DevTools console open; with no CSP messages there, rename the header to `Content-Security-Policy` and deploy again. Checked locally 2026-12-01 with the policy enforced, on a build that calls the development backend's address: the login page, Bootstrap from jsDelivr, the API call, and an image and a video from the backend's origin pass, while an inline script and another origin's image and video are blocked. The pages behind the login weren't covered. The live headers, from any machine:
  ```powershell
  (Invoke-WebRequest -Uri "https://www.kecske-projects.hu/" -Method Head -UseBasicParsing).Headers
  ```
- **Password rules (needs a decision first).** `CredentialsData` allows 6–100 characters; the review suggested at least 12 with upper and lower case, a digit and a symbol. `LoginData` derives from `CredentialsData` too (checked 2026-11-30), so stricter rules there would also refuse logins with existing shorter passwords: put them on `RegisterData` and `ResetPasswordData`, where a password is set, as validation attributes (a custom one for the kinds of characters). `[ApiController]` then refuses a bad password before the action runs, and `Program.InvalidModelStateResponse` sends the message, which the frontend shows. The frontend repeats the rules as the password field's `validation` callback in the register and reset windows (section 2). Optional: a strength meter, a list of common passwords, a Have I Been Pwned check.
- **Input validation in the frontend** (a former code TODO in `Frontend/src/components/input/InputBase.tsx`). No form has a `validation` callback yet; a field's callback follows typing since 2026-11-27. Match the backend's limits (`CredentialsData`: user name 1–200 characters, password 6–100 or the new rules; the TODO suggested a 50-character name), file names at most 255, and a reasonable `maxlength` on every text field: HTML5 attributes (`required`, `maxlength`, `pattern`) first, then validation that shows errors before submit. The backend checks anyway; this is for the user. Two of the review's points don't apply as written (2026-11-30): accounts have no e-mail address, and there is no file size limit to check before an upload: a file goes in chunks of `EnvironmentTools.getFileSizeLimit()`, each under the backend's request limit.

## 2. Unfinished frontend features

- **Pages for endpoints that have none:** a register page (`AccountService.Register` exists), a reset password page (`ResetPassword`; a wrong key gives 400 and an unknown name 404), and an admin user list (`GetUsers`, `GenerateNewSecretKey`) with a way to approve registrations, which currently needs a manual DB update. A category list (`FileDirectory/GetCategories`) for navigation.
- **The file browser:** `DirectoryTest` is the file browser in test form, and uploads go to a hard-coded `testFolder` (also in `Home`). Neither page shows `Upload`'s result, and a failed chunk isn't retried. The redesign's mockups: round 2 (`Frontend/UI-Test/v2/`, 2026-12-01) chose the Theater direction, and round 3 (`Frontend/UI-Test/v3/`, 2026-12-06) shows four takes on it, waiting for the owner's choice; `v3/README.md` has the brief, and the idea of the Console look as an easter egg. v1 (`multimedia-repo-ui/`) is set aside. `Home` and `DirectoryTest` have no tests, because both will be rebuilt; test the real pages.
- **Closing edit windows** (a former code TODO in `Frontend/src/components/window/EditWindowBase.tsx`): `hasCloseFunctionality` and the close behavior itself are not implemented.
- **Replace the images** (a former code TODO in `Frontend/index.html`): the Open Graph image and the icons (`public/img/logo192.png`, `logo512.png`) are still Create React App's default React logo.

## 3. Deployment and CI/CD (not started)

There is no CI (no `.github/workflows/`). The plan from the Discord bot (not started there either): GitHub Actions on a Windows runner that builds the projects (warnings are errors since 2026-11-30, so the build alone checks the analyzers) and runs `dotnet format --verify-no-changes`, the BOM check and the tests.
- Open: whether the runner image has LocalDB, which the `Integration/Database` tests need. GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine.
- The frontend's `npm run build` (type check, lint with zero warnings, bundle; since 2026-11-30) and `npm test` could run on Linux: git tracks one `services/` folder since 2026-11-30 (it had a `Services/` too, which a case-sensitive file system would have kept apart). The backend builds with `dotnet build`, the solution doesn't (the SSDT project, section 4); whether the backend builds on a Linux runner is untested.
- The deploy script in `Build/` could switch from VS MSBuild to `dotnet publish`, but it works as it is. A publish in CI would have caught the publish profile that targeted `net10.0` for two weeks after the move to `net11.0` (fixed 2026-11-30).

## 4. `Database/` as an SDK-style SQL project (investigated in the bot 2026-11-19, not started)

`Database.sqlproj` is in the same original SSDT format as the bot's.
- The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included, and lets `dotnet build` build the whole solution (now MSB4278).
- Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
- Revisit when Visual Studio supports them. The conversion steps and the tool details are in the bot's notes.

## Minor improvements

- **Pagination for `GetListAsync`** (a former code TODO in `DatabaseORM/Repository/GenericRepository.cs`; wanted, decided 2026-11-26): not implemented yet.
- **The publish profile repeats the target framework** (noted 2026-12-08). `Backend/Properties/PublishProfiles/FolderProfile.pubxml` has its own `<TargetFramework>net11.0</TargetFramework>`, which is how it kept publishing `net10.0` for two weeks after the move to `net11.0` (section 3). Without the line, the profile would take the project's version.
  - Visual Studio's publish dialog writes the property, so after removing it, edit the profile once in the dialog and check whether it comes back. If it does, keep it and update it with every .NET upgrade.
  - The dialog's other properties (`LastUsedPlatform`, `ProjectGuid`, `_TargetId`, `ExcludeApp_Data` and the rest) stay, and so does the profile's `SelfContained`.
  - `<SelfContained>false</SelfContained>` in `Backend.csproj` and `Tests.csproj` has been the default with a runtime identifier since .NET 8, so there it only says framework-dependent explicitly. It can stay for that.

## Feature ideas

- **More against password guessing:** an account lockout or a CAPTCHA after repeated failed logins, and a cooldown in the login form (only a convenience; the backend's rate limit is what counts). The rate limit counts every request per IP, in memory, which is fine for one server.
