# Improvement notes

Open work, findings and ideas, kept so the work can be picked up later. Last brought up to date 2026-11-27. An item is removed once it is applied; the git history keeps what was done and how. Security items with their own write-up are in `SECURITY_RECOMMENDATIONS.md`; this file only points there.

## 1. Security

Open in `SECURITY_RECOMMENDATIONS.md` (checked 2026-11-30): the security headers and the CSP for the page itself in `frontend-web.config` (1; the CDN's CSP part, 5D, comes with it), frontend input validation (3; see section 5), and the password policy (8), which needs a decision on the rules first.

## 2. Build, tooling and linting

### Frontend lint and packages (`npm run lint`: 50 errors, 1 warning, checked 2026-11-27)

- **`npm audit`: 7 moderate advisories** (brought back from the decisions below on 2026-11-30), all from `minimatch` under `typescript-eslint` (lint tooling, dev only, not in the build). `typescript-eslint` 8.74.0, inside the `^8.45.0` range, fixes them, so a plain `npm audit fix` without `--force` does. Decided 2026-11-30: apply it.
- 23 × `no-undef` in `UI-Test/multimedia-repo-ui/js/app.js`. The config only gives `.ts`/`.tsx` files browser globals. Add `UI-Test` to `globalIgnores`.
- 25 × `@typescript-eslint/no-explicit-any`, mostly in `BackendServiceTools`, `ConvertTools`, `LogTools`, `BaseService`, the form interfaces and the models' constructors. Replace with `unknown` plus narrowing, or typed response interfaces.
- `react-hooks/immutability` in `Notification.tsx`: overwriting `LogTools.setNotification` during render. A small notification store (or a context with an `addNotification` function, or `useSyncExternalStore`) would replace the monkey patch, and the tests' `restoreSetNotification()` with it.
- `react-hooks/set-state-in-effect` in `DirectoryTest.tsx` and `react-hooks/exhaustive-deps` in `App.tsx`.

### Other tooling

- **Duplicate folder casing:** git tracks both `Frontend/src/Services/` (`AccountService.ts`, `BaseService.ts`) and `Frontend/src/services/` (`FileService.ts`, `SecurityService.ts`). On a case-sensitive file system (Linux CI) the `./services/...` imports of the first two would break. Fix with `git mv` to the lowercase folder.
- `Frontend/.vscode/launch.json` and `tasks.json` still start Create React App (`npm start`, port 3000). Decided 2026-11-30: update them for Vite (`npm run dev`, port 5173), for debugging the frontend from VS Code.
- `Backend/.config/dotnet-tools.json` pins `dotnet-ef` 10.0.0 while EF Core is 11.0.0. Update it, or remove it if scaffolding stays in the Package Manager Console.
- **`[SupportedOSPlatform("windows")]` everywhere (noted 2026-11-27, not investigated).** The backend and the tests target plain `net11.0`, which counts as every OS, so the platform analyzer (CA1416) wants every caller of a Windows-only type marked too. 26 files carry the attribute: `FirewallTools`, `FirewallApiService`, `FirewallRuleExpirationWatcher`, `SecurityController`, `Program`, `SecurityHeadersMiddleware` (which touches nothing Windows-only), `IFirewallRuleService`, `FirewallRuleService`, `RdpConnectionService`, and 17 test files, mostly because they call `Program`. Options to look into:
  - Target `net11.0-windows` in `Backend.csproj`, and in `Tests.csproj`, which then has to match. The whole assembly counts as Windows-only, so no type needs the attribute. Check that the VS MSBuild publish (`FolderProfile.pubxml`), IIS hosting and the OpenAPI document generation are unaffected.
  - Or one assembly-level `[assembly: SupportedOSPlatform("windows")]` per project, which keeps the plain TFM.
  - Either way, remove the type attributes afterwards, and the CLAUDE.md rule that asks for them on new firewall types.

## 3. Tests

The setup is in CLAUDE.md ("Tests", and the frontend commands). Coverage measured 2026-11-27: backend 93.5% of lines and 89.8% of branches without the generated OpenAPI code, frontend 83.7% and 80.2%.
- **Unused members** found by the coverage report (2026-11-27); delete or use them:
  - Frontend: `BaseService.Put` and `Delete`, and `RoleEnum.ts`.
  - Backend: `AddFileLogger(Action<FileLoggerConfiguration>)` and the `GenericResponse<T>(string, bool)` constructor.
  - DatabaseORM: `GenericRepository`'s `AddAsync(ICollection)`, `RemoveAsync(TEntity)`, `RemoveAsync(predicate)` and `UpdateAsync(ICollection)`, and `MapperUtilities`' `IEnumerable` and array `Map` overloads. The repository ones may be worth keeping for pagination (section 4).
- **`AdjustableTimeProvider`** (`Tests/Common/Tools/`, the hand-moved clock of the cookie tests) could be replaced by `FakeTimeProvider`, which the firewall watcher's tests use: it does the same and moves timers too.
- **`Home` and `DirectoryTest`** have no tests, because both are test pages that will be rebuilt (section 5); test them then. `FirewallRuleService` and `RdpConnectionService` stay untested on purpose: they only call into Windows, and running them edits the firewall.

## 4. Backend

- **Leftover partial uploads (found 2026-11-25).** A hidden `<name>.partial` file whose upload is never restarted stays until the same name is uploaded again. A cleanup of old `.partial` files, or a delete endpoint, would remove them.
- **Pagination for `GetListAsync`** (a former code TODO in `DatabaseORM/Repository/GenericRepository.cs`; wanted, decided 2026-11-26): not implemented yet.
- **Concurrency** (a former code TODO in `GenericRepository.cs`, https://learn.microsoft.com/en-us/ef/core/saving/concurrency; worth doing, decided 2026-11-26):
  - Whitelisting and the expiry run go one at a time through a static `SemaphoreSlim` in `FirewallApiService`, which covers one process. During an IIS overlapped recycle the old and the new worker process run side by side for a moment, so a whitelisting in one could meet an expiry run in the other. "Disable Overlapped Recycle" on the app pool would close it, at the cost of a short pause in requests during a recycle. (`UQ_PermittedIpAddress_IpAddress` already stops two rows for one address across processes, once it is published.)
  - Account updates (login time, secret key, password reset) change different columns, and EF writes only the changed ones, so they don't overwrite each other. Two secret-key requests at once leave only the last key valid. The tool here is a `rowversion` column (scaffolded as a concurrency token), with `DbUpdateConcurrencyException` mapped to `ConflictException` (409). Not started.
- **Internal models and repository** (the bot's rule, 2026-11-25): DB services take plain data and return resources only, and the bot makes its repositories, models and concrete services `internal`, so callers can only go through the services. Here the services are public and derive from `GenericService<TEntity>`, so an internal entity makes their base class less accessible than they are (CS0060). It needs public service interfaces with internal implementations, as in the bot, or services that hold the repository instead of deriving from a generic base. If the repository becomes internal, the tests need `InternalsVisibleTo` for the test project and for `DynamicProxyGenAssembly2` (NSubstitute's proxies).
- **IPv6:** the whitelist is IPv4-only (`varchar(15)`, `StringTools.ValidateIPv4`). `IPAddress.TryParse` plus a wider column would allow IPv6 if the server gets IPv6 clients.

## 5. Unfinished frontend features

- **Pages for endpoints that have none:** a register page (`AccountService.Register` exists), a reset password page (`ResetPassword`; a wrong key gives 400 and an unknown name 404), and an admin user list (`GetUsers`, `GenerateNewSecretKey`) with a way to approve registrations, which currently needs a manual DB update. A category list (`FileDirectory/GetCategories`) for navigation.
- **The file browser:** `DirectoryTest` is the file browser in test form, and uploads go to a hard-coded `testFolder` (also in `Home`). Neither page shows `Upload`'s result, and a failed chunk isn't retried. `Frontend/UI-Test/multimedia-repo-ui/` is a design mock-up for the real page (dark theme, drag-and-drop upload, media player).
- **Input validation** (a former code TODO in `Frontend/src/components/input/InputBase.tsx`; `SECURITY_RECOMMENDATIONS.md` sections 3 and 8): email format, password strength, file size before upload (`EnvironmentTools.getFileSizeLimit()`), and length limits matching the backend's (`CredentialsData`: user name 1–200 characters, password 6–100; the TODO suggested a 50-character name), file names max 255, and a reasonable `maxlength` on every text field. Use HTML5 attributes (`pattern`, `maxlength`, `required`) first, then validation that shows errors before submit. A field's `validation` callback follows typing since 2026-11-27.
- **Closing edit windows** (a former code TODO in `Frontend/src/components/window/EditWindowBase.tsx`): `hasCloseFunctionality` and the close behavior itself are not implemented.
- **Replace the images** (a former code TODO in `Frontend/index.html`): the Open Graph image and the icons (`public/img/logo192.png`, `logo512.png`) are still Create React App's default React logo.

## 6. Docs

- **A README.** This repository has none. The bot's covers what the project is, the requirements, the external files, the build, run and test commands, and pointers to CLAUDE.md and the docs. Here it would name what the server needs (IIS with the ASP.NET Core Hosting Bundle, SQL Server, and the rights the backend needs to edit firewall rules), and say that `Build/` is a separate private repository, without its contents.

## 7. CI/CD

There is none (no `.github/workflows/`). The plan from the Discord bot (not started there either): GitHub Actions on a Windows runner that builds the projects (warnings are errors since 2026-11-30, so the build alone checks the analyzers) and runs `dotnet format --verify-no-changes`, the BOM check and the tests.
- Open: whether the runner image has LocalDB, which the `Integration/Database` tests need. GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine.
- The frontend's `npm run build`, `npm test` and `npm run lint` could run on Linux once the `Services/` / `services/` casing is fixed (section 2). The backend builds with `dotnet build`, the solution doesn't (the SSDT project, section 8); whether the backend builds on a Linux runner is untested.
- The deploy script in `Build/` could switch from VS MSBuild to `dotnet publish`, but it works as it is. A publish in CI would have caught the publish profile that targeted `net10.0` for two weeks after the move to `net11.0` (fixed 2026-11-30).

## 8. `Database/` as an SDK-style SQL project

Investigated in the bot 2026-11-19; `Database.sqlproj` is in the same original SSDT format.
- The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included, and lets `dotnet build` build the whole solution (now MSB4278).
- Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
- Revisit when Visual Studio supports them. The conversion steps and the tool details are in the bot's notes.

## Left as they are (owner's decisions)

- **Logout only deletes the browser's cookie (2026-11-27).** The cookie is self-contained, so a copy taken before the logout stays valid: the login lasts `AuthenticationConstants.LoginLifetime` (5 days) and slides, so a copy that keeps being used never expires, and an unused one ends 2.5 to 5 days after its last request. Without "Remember me" it is a browser-session cookie, which the owner's browser drops on closing, but a copy doesn't care either way. Ways to revoke it, if that changes:
  - An in-memory session store (`CookieAuthenticationOptions.SessionStore`, an `ITicketStore` over `IMemoryCache`): the cookie holds only a session key, and logout removes the session. No schema change, but every app pool recycle and deploy logs everyone out.
  - A database column on `Account` (for example `SessionsValidFromUtc`), set at logout and checked in `OnValidatePrincipal` against the cookie's issue time: survives restarts, and a logout ends the account's sessions on every device. Needs the column published and re-scaffolded first, and a query per request (or a short cache).
  - An in-memory list of logged-out sessions until their expiry: a restart forgets the list, so a copied cookie works again after one.
- **Analyzer rules that stay off, as in the Discord bot** (reasons in its `docs/decisions.md`; 2026-11-30): CA2007 (`ConfigureAwait`), CA1031 (catching `Exception`), CA1062 (nullable covers it), CA1307, CA1820, and `Microsoft.VisualStudio.Threading.Analyzers`.
- **No memory caching in `GenericRepository`** (a former code TODO in `GenericRepository.cs`, https://learn.microsoft.com/en-us/aspnet/core/performance/caching/memory; decided 2026-11-26): the tables hold a handful of rows, and clearing the cache when roles or approvals change would take more code than the queries it saves. Reconsider when the database grows.
- **`FileStorageService` stays one class (2026-11-26):** `FileController` derives from `ApiControllerBase<FileStorageService>`, which takes one service, so a split into path resolution, listing and upload would also split or work around the controller's base class.
