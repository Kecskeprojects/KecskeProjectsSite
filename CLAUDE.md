# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository. General workflow rules (no implicit branches or worktrees, the 300-line limit for this file) are in the owner's personal `~/.claude/CLAUDE.md`.

## Overview

Kecske Projects (`kecske-projects.hu`) is a personal site for sharing media and files. It is a React SPA plus an ASP.NET Core Web API on SQL Server, both hosted on IIS on a Windows server. Features:

- Cookie login with roles. New accounts can register but can't log in until `Account.IsRegistrationApproved` is set (there is no UI for that yet).
- Browsing, streaming/downloading and chunked uploading of files in role-restricted directories under one base folder on the server.
- An admin-only page that whitelists an IP address for RDP by editing **Windows Firewall** rules; the whitelist expires after a configured time.

## Solution layout

- `Backend/`: ASP.NET Core Web API (`net11.0`, nullable on, Windows-only because of the firewall code).
- `DatabaseORM/`: class library with the EF Core context, scaffolded models, a generic repository/service layer and Mapster mappings. The backend references it.
- `Database/`: SSDT `.sqlproj`, the **source of truth for the schema**. It builds and publishes only from Visual Studio.
- `Frontend/`: React 19 + TypeScript + Vite. `Frontend/UI-Test/` holds static HTML/JS mockups, not part of the app: `multimedia-repo-ui/` (v1, set aside), `v2/` (three directions; Theater was chosen) and `v3/` (four takes on Theater; Lobby was chosen), whose `README.md` is the current brief for mockup work.
- `Tests/`: xUnit v3 tests for the backend and DatabaseORM (see Tests).
- `Docs/`: three files. New entries go in the matching one, not in this file (the code has no `TODO` comments):
  - `improvement-notes.md`: open work only; an item is removed once it is applied.
  - `known-issues.md`: what is known not to work quite right but is left as it is.
  - `decisions.md`: ideas decided against, and code facts (why something looks the way it does, so it isn't "fixed").
- `README.md`: the short overview: requirements, configuration, commands.
- `Build/`: **a separate private git repository**, ignored by this one. It holds the deployment scripts and the real config files (see Configuration). Never copy its contents into this repository.
- `Directory.Build.props` (repo root, for the `.csproj` projects): `AnalysisLevel` `latest-recommended`, code style enforced in the build, and **warnings as errors** (except the NuGet audit warnings NU1901-NU1904). The documentation file is generated only so the build reports unnecessary usings (IDE0005); it stays out of the publish. `BannedSymbols.txt` lists the APIs the build rejects (RS0030), such as `System.Console`.
- `.editorconfig` (repo root, the only one): the formatting and code-style choices (the owner's Visual Studio settings, as in the Discord bot: a space after a cast, file-scoped namespaces, every IDE style rule a warning), the naming rule (private fields camelCase without a prefix, static and readonly ones included; constants PascalCase), the CA rules added or silenced, each with its reason, path-specific settings such as which files are generated code, and a section for the tests. IDE0305 is off: a LINQ chain ends in `.ToList()` / `.ToArray()` / `.ToHashSet()`, not inside a spread (`[.. items.Where(...)]`), which is only for a plain conversion (`[.. someArray]`). Put new sections there; a nested `.editorconfig` must not set `root = true`, or the root file stops applying below it. A suppression elsewhere has a written justification: the projects' `GlobalSuppressions.cs`, or a `[SuppressMessage]` on the member.

There is no CI: the repository has no `.github/workflows/`.

## Commands

Build the backend (it also builds `DatabaseORM`) with the .NET CLI. Build the project, not `KecskeProjectsSite.slnx`: the solution holds the SSDT `Database.sqlproj`, which fails in `dotnet build` with MSB4278.

```bash
dotnet build Backend/Backend.csproj
```

Visual Studio's MSBuild builds it too, and the deploy script uses it. Run the backend from Visual Studio (`https` profile: `https://localhost:7129`). Warnings are errors, so a new one stops the build: fix it, or silence it with a written reason (see `.editorconfig` above). `dotnet format <project> --verify-no-changes` checks the formatting and code style of each project, including rules the build doesn't report (IDE0001, IDE0002).

Run the tests (this builds the backend too):

```bash
dotnet test --project Tests/Tests.csproj
```

Backend coverage: the first command writes `TestResults/coverage.cobertura.xml` (git-ignored); the second turns it into `TestResults/coverage-report/index.html` and `Summary.txt`, leaving out the generated OpenAPI code. ReportGenerator is a local tool in the root `dotnet-tools.json`, with `dotnet-ef` at EF's version (`dotnet tool restore` once on a new machine; scaffolding is done with the Package Manager Console command anyway).

```bash
dotnet test --project Tests/Tests.csproj --coverage --coverage-output-format cobertura --coverage-output coverage.cobertura.xml
```

```bash
dotnet reportgenerator -reports:TestResults/coverage.cobertura.xml -targetdir:TestResults/coverage-report "-reporttypes:Html;TextSummary" "-classfilters:-Microsoft.AspNetCore.OpenApi.Generated*;-System.Runtime.CompilerServices*"
```

Frontend (run inside `Frontend/`):

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run test:coverage
```

`build` runs `tsc -b`, then `lint`, then `vite build`, so a type error or any lint problem, a warning included, stops it and with it the deploy; the dev server and Vitest strip the types and run neither check. `test` runs the Vitest tests once (`vitest run`), in Node, except the component tests (`*.test.tsx`), whose first line `// @vitest-environment jsdom` gives them a browser-like page; `test:coverage` does the same with coverage over every file in `src/` (`@vitest/coverage-v8`, kept at vitest's version), with the HTML report in `Frontend/coverage/` (git-ignored); `Frontend/tests/vitest-commands.txt` lists the commands and flags (one file or test, watch mode, coverage, debugging), so keep it current when the setup changes. Every test lives in `Frontend/tests/`, which mirrors `src/` (`tests/tools/FileTools.test.ts` tests `src/tools/FileTools.ts`), with shared fakes in `tests/mocks/` and shared helpers in `tests/common/`; never put test files in `src/`. They import `describe` / `it` / `expect` / `vi` from `vitest` (no globals). `tsconfig.test.json` (referenced from `tsconfig.json`) makes `tsc -b` type-check them, and ESLint lints them. A test that reads a CSS file reads it from disk (`node:fs`), because Vitest gives an empty string for an imported one. A test that needs a `VITE_` setting replaces its `EnvironmentTools` getter with `vi.spyOn`, so the result doesn't depend on the local `.env`. Requests run through the real axios with `axios.defaults.adapter` replaced by one that answers in memory (`tests/mocks/AxiosMock.ts`: `answer` per request, `answerEveryRequestWith`, the recorded `requests`, `restoreAxios` in `afterEach`), so nothing reaches the network. A file whose code sends requests calls `setUpFakeBackend()` (`tests/common/FakeBackend.ts`) once at the top: requests go to `backendUrl`, `DebugLog` is silent, and the axios fake and every spy are undone after each test (not `use...`: the React hooks lint rule would take it for a hook). `catchNotifications()` (`tests/common/Notifications.ts`) replaces LogTools' three message methods with silent spies. Components are rendered with React Testing Library (`@testing-library/react`, `/user-event`) and found by label, role or text, as a user sees them; without globals it doesn't clean up by itself, so each file has `afterEach(cleanup)`. `tests/common/Rendering.tsx` has `renderAt(path, routes, user)` (a `MemoryRouter` with the user as state in `UserContext`, and the current path in the `location` test id) and `loggedInUser(...roles)`. A test whose code raises notifications calls `clearNotifications()` afterwards, because the `NotificationStore` keeps them for the whole file. `lint` (`eslint . --max-warnings 0`, then `prettier --check src/css`) checks the CSS formatting with Prettier, which reads the root `.editorconfig` and is used for the CSS only (`npx prettier --write src/css` fixes it), and runs ESLint's recommended rules, typescript-eslint's `strictTypeChecked` and `stylisticTypeChecked` (with the compiler's types, through the tsconfigs), React Hooks (the React Compiler's rules included) and React Refresh, and skips the generated `dist` and `coverage` folders and the `UI-Test` mock-up. `eslint.config.js` is this side's `.editorconfig`: every rule changed from those sets is there with its reason (static classes allowed, `Array<T>`, arrow shorthand for void calls, empty arrow functions, numbers in template strings, `this: void`; `unbound-method` off in the tests). A rule switched off in the code needs `// eslint-disable-next-line rule-name -- reason`, and one that no longer disables anything is an error. A static method passed on as a callback declares `this: void`. `Frontend/.vscode/` starts `npm run dev` and debugs the page in Chrome (F5, Vite's port 5173).

## Configuration

`appsettings*.json` and `.env*` are git-ignored. `Build/Deployment/copy-dev-config.cmd` copies the development versions into place (`Backend/appsettings.json`, `Frontend/.env`, the SSDT publish profiles and `update-scaffold.txt`).

Backend keys (constants in `DatabaseORM/Constants/ConfigurationKeys.cs`):

| Key | Use |
|---|---|
| `ConnectionStrings:DatabaseConnection` | SQL Server; the app throws at startup if missing |
| `Environment` | **This, not `ASPNETCORE_ENVIRONMENT`, decides** via `IConfiguration.IsProduction()`. Only `Development`, `Dev` or `Test` (any case, `EnvironmentConstants`) turn the production settings off; `Production`, any other value, a typo or no value counts as Production (fail safe) |
| `FrontendDomains` | String array, the CORS origins |
| `BaseFileDirectory` | Root folder of the shared files |
| `RDPAccessExpirationMinutes` | How long a whitelisted IP stays in the firewall rule |
| `LogPath` | Log folder, relative to the app folder if not absolute (default `log`) |
| `Logging:FileLogger:MinLogLevel`, `EventId` | File logger settings (`EventId` 0 = all). A `MinLogLevel` that is no level's name falls back to `Warning`, and the provider logs that once |

Production vs development: Production gets `SameSite=Strict` cookies (the CSRF protection), no Swagger, no EF sensitive-data logging, a 5-minute firewall cleanup interval (1 minute in dev), and firewall rule names without the `[DEBUG] ` prefix. In development Swagger UI is served with the OpenAPI document at `/openapi/v1.json`.

Frontend `.env` keys: `VITE_BACKEND_URL` (the backend base URL **including `/api`**, because the frontend calls routes like `/Account/Login`) and `VITE_MAX_FILE_UPLOAD_SIZE_IN_GB` (the upload **chunk** size, see Files). `src/vite-env.d.ts` declares them (as optional strings), and reading an undeclared key doesn't compile.

## Deployment

`Build/Deployment/Deploy-All.cmd` runs three scripts: `copy-db-patches.cmd` (copies `Database/Patches`), `backend-deploy.cmd` (VS MSBuild publish of the Release build with `FolderProfile.pubxml`, then the production `appsettings.json` and `backend-web.config`), and `frontend-deploy.cmd` (`npm run build` with `.env.production`, then `frontend-web.config`). The output lands in `Build/Backend`, `Build/Frontend` and `Build/Database`. `frontend-web.config` gives the page its security headers and the CSP (Report-Only until it is checked on the live site), in a `<location>` that child applications don't inherit, so the backend under `/api` keeps only its own. `backend-web.config` sets IIS's request limit (`maxAllowedContentLength`, 100 MB), which is the upload limit (see Files). The backend and the tests build and publish framework-dependent for `win-x64` (`RuntimeIdentifier` in their `.csproj`, with the output still in `bin/<configuration>/net11.0`), so the server must be 64-bit Windows with a 64-bit app pool: the SQL Server driver's Windows files sit next to `Backend.dll`, with no `runtimes` folder, and `SatelliteResourceLanguages` (`Directory.Build.props`) leaves out the packages' translated messages.

## Backend architecture

**Pipeline order in `Program.ConfigurePipeline` matters:** `SecurityHeadersMiddleware` → `UseCors` → `UseRateLimiter` (must come after CORS, or 429 responses lack CORS headers and the browser hides them) → HTTPS redirection → authentication → authorization → controllers. The pipeline tests (`Tests/Integration/Pipeline/`) check this order. `SecurityHeadersMiddleware` puts `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy` and `Permissions-Policy` on every response, but no CSP: that works only on the page, which IIS serves (`frontend-web.config`). `Main` only builds, calls `ConfigureServices` and `ConfigurePipeline`, and runs. `ConfigureServices` clears the logging providers, so all logging goes to the file logger.

**Controllers:**
- Each has `[ApiController]`, `[ErrorLoggingFilter]` and `[Route("api/[controller]/[action]")]`, and derives from `ApiControllerBase<TService>`, which provides `service`, `Logger`, `LoggedInAccount` and the result helpers.
- Return through `ContentResult(data)`, `MessageResult(text)` or `ErrorResult(status, text)`. Every response body is a `GenericResponse` (`{ error, message, content }`, camelCase), which the frontend reads as `ResponseObject`. That includes `[ApiController]`'s automatic 400 for a form failing its validation attributes: `Program.InvalidModelStateResponse` puts the messages into `error` instead of a `ProblemDetails`.
- `ErrorLoggingFilter` handles unhandled exceptions. **Only an `ApiException` (`Communication/Internal/`) or a DatabaseORM `ServiceException` reaches the client**, with its message and a status code (the `ApiException`'s own, or the one `GetClientStatusCode` maps the `ServiceException` to). Any other exception is logged and becomes a 500 with a generic message, so internal details don't leak. In the backend, throw `ApiException` for errors the user should read (400/403/404/409). Services throw `ServiceException`s, so actions use service results directly without checking them.
- Controllers: `Account` (login, logout, register, reset password, users, secret key), `File` (list, download, upload), `FileDirectory` (accessible categories), `Security` (firewall whitelist).

**Authentication:** cookie auth (`HttpOnly`, `Secure`). Without "Remember me" it is a browser-session cookie (no `expires`, gone when the browser closes); with it (`LoginData.RememberMe`, passed to `SignIn` as `IsPersistent`) the cookie gets an `expires` date at the end of the login's lifetime, which each renewal moves on. The login inside it lasts `AuthenticationConstants.LoginLifetime` (5 days) and slides: a request in the second half of that time reissues it for the whole time again, so an idle login ends 2.5 to 5 days after the last request. The sliding tests in `AuthenticationTests` are built on the constant. `CustomCookieAuthenticationEvents` returns JSON 401/403 instead of redirecting. Roles are `ClaimTypes.Role` claims built in `ClaimsPrincipalTools`, so use `[Authorize(Roles = "Admin")]`. Resources expose roles as names (`List<string>`), never as `Role` entities. Passwords and reset keys are hashed with ASP.NET Identity's `PasswordHasher` and stored as `varbinary`. The login is checked in `AccountService.ValidateLoginAsync`, which returns a `LoggedInAccount` (or null), so the `Account` entity and its hashes never reach the backend (`PasswordHasherTools` is internal). Registration returns a secret key (a GUID) that is the only way to reset the password.

**Rate limiting:** policy `RateLimitPolicies.Authentication` (5 requests/minute per IP) is applied to the whole `AccountController`. Actions used in normal browsing or behind a login opt out with `[DisableRateLimiting]`. Rejections return 429 with `Retry-After` and a `GenericResponse`, and each is logged as a warning (category `Backend.RateLimiting`) with the method, path and address.

**Files (`FileStorageService`, `FileTools`, `FileUploadTools`, `FileStorageTargetPathDetails`):**
- Paths are `{category}/{sub/folders}`. The first segment must match a `FileDirectory.RelativePath` row, and the account needs one of its roles (a directory with no roles is open to every logged-in user). The resolved path must stay inside the category folder (`FileTools.IsSameOrInsideDirectory`); no access gives 403, a missing or escaping path 404.
- An uploaded file's name comes from the client: always resolve it with `FileTools.GetFilePathInDirectory`, which rejects anything but a plain file name.
- `SubPath` values sent to the frontend use `/` separators (`FileTools.GetClientSubPath`).
- Files are identified by the MD5 of their full path, lower-cased with the invariant culture (`EncryptionTools`); `GetSingle/{path}/{hash}` serves them with range support, so videos stream.
- Hidden and system files and folders are skipped, in listings and downloads (`FileTools.IsVisible`).
- Uploads are streamed with `MultipartReader` (`[DisableFormValueModelBinding]`), one chunk of one file per request, with the `fileName` form field before the file part. The frontend slices files into chunks of `VITE_MAX_FILE_UPLOAD_SIZE_IN_GB` and sends each with the `offset` and `totalSize` query parameters. `FileUploadTools.WriteUploadChunkAsync` writes the chunks to a **hidden `<name>.partial` file** (so unfinished uploads are never listed or served), appends a chunk only where that file ends (409 otherwise), and gives it the real name once `totalSize` bytes have arrived. A chunk at offset 0 starts over and replaces a partial file left by a failed upload; an existing file gives 409.
- `PartialUploadCleanupService` (a `BackgroundService` on a `PeriodicTimer`, catching errors per run) deletes the hidden `.partial` files under the base folder that nobody has written to for a day, at startup and then every hour (`UploadConstants`, `FileUploadTools.DeleteAbandonedPartialUploads`). A visible file with that suffix wasn't made by an upload and stays.
- `Upload` has `[DisableRequestSizeLimit]`: under IIS, ASP.NET Core otherwise refuses a body over 30,000,000 bytes whatever the web.config allows. So IIS's `maxAllowedContentLength` is the only limit, and the chunk size must stay under it with room for the multipart framing (production: 100 MB and 0.09 GB). Locally (Kestrel) the upload has no limit.

**Firewall (`FirewallApiService`, `FirewallTools`, `FirewallRuleExpirationWatcher`, `SystemServices/`):** whitelisted IPs are stored in `PermittedIpAddress` (one row per address, `UQ_PermittedIpAddress_IpAddress`) with an expiry and added to the inbound rules "RDP Whitelist TCP" / "RDP Whitelist UDP" (port 3389) through the `HNetCfg` COM API; the rules are created if missing. Only `SystemServices/` calls into Windows: `FirewallRuleService` (find or create the two rules and run a change on each) and `RdpConnectionService` (the open TCP connections), singletons behind `Interface/SystemServices/` so the tests replace them. What a change does to a rule, a new rule's settings and which connections are RDP ones are static `FirewallTools` methods, tested on substitute rules. A change is a `WhitelistRuleChange`, not a `Func<INetFwRule, bool>`: the interop types are embedded per assembly, and a generic over one can't cross into the tests (CS1769). The COM types come from `Backend/Libraries/Interop.NetFwTypeLib.dll`, which is checked in because a `COMReference` builds only with Visual Studio's MSBuild (MSB4803 in `dotnet build`). It holds the whole type library, so any firewall interface or member can be used without a new file; `Backend/Libraries/README.md` says how to regenerate it. The database entry is written before the firewall rule, because expiry works from the database. A static `SemaphoreSlim` in `FirewallApiService` runs whitelistings and expiry runs one at a time (in one process), so neither undoes the other halfway; keep every new database-plus-firewall change inside it. The watcher (a `BackgroundService` on a `PeriodicTimer`, catching errors per run) removes expired IPs, except those with an open RDP connection; an empty rule falls back to `127.0.0.1`. Only an address in the form Windows accepts gets in (`StringTools.ValidateIPv4`: no leading zeros, signs or spaces); anything else is a 400. **Running the backend locally edits this PC's real firewall** (with `[DEBUG] ` rule names) and needs admin rights.

**Logging:** `FileLogger` puts entries into `FileLoggerLogStorage`, a DI singleton over a `Channel` (registered by `AddFileLogger`; adding never throws), and `FileLoggerBackgroundService` reads it with `await foreach` and appends each entry to `Backend-Log-yyyy-MM-dd.txt` (the UTC day from `TimeProvider`). It tries a write three times; an entry that still fails is dropped and counted, and the count goes into the file with the next entry that gets through. Never queue a write failure as a log entry: on a disk that stays unwritable that loops and fills the memory. The project suppresses CA2254, CA1873 and CA1848 (`Backend/GlobalSuppressions.cs`), so interpolated log messages are accepted.

**Clock:** where the right result depends on the time (expiry, comparisons, scheduling), code doesn't read `DateTime.UtcNow`. Classes created by DI inject `TimeProvider` (registered as `TimeProvider.System` in `Program.cs`) and read it once per operation, and a wait goes through it too (`new PeriodicTimer(interval, timeProvider)`). DatabaseORM services take the time from their caller as a parameter (`PermittedIpAddressService`). `DateTime.UtcNow` stays where a time is only recorded (`LastLoginOnUtc`, log entries).

**Culture:** the analyzers (CA1305, CA1309, CA1310) reject formatting and string comparisons that depend on the machine's culture. An in-memory sort of names passes its comparer explicitly (hu-HU, the dev PC's culture, sorts "cs" after "c"); the queries sort in SQL Server with the collation.

**Windows-only code:** the backend and the tests are Windows-only as a whole: each `.csproj` adds `[assembly: SupportedOSPlatform("windows")]`, so no type needs the attribute. DatabaseORM has none, so the platform analyzer (CA1416) still stops it from using a Windows-only API.

## DatabaseORM

- `DatabaseStartup.ConfigureDatabaseServices` registers the DbContext, `IGenericRepository<>` (`Interface/Repository/`, implemented by `GenericRepository<>`) and the services. **Register every new service there**, with its interface: `AddScoped<IAccountService, AccountService>()`. Services are scoped, and take the repository interface, so tests can give them fake rows. The repository, its interface, `GenericService` and the services are `internal` (visible to `Tests` and NSubstitute's `DynamicProxyGenAssembly2`), and the backend uses the services through their public interfaces in `Interface/Service/`, as in the Discord bot. The models and the context stay public, as scaffolded.
- The context retries transient SQL errors (`EnableRetryOnFailure`, 3 retries), so a transaction started in code must run inside `Database.CreateExecutionStrategy().ExecuteAsync(...)`. `GenericRepository.CheckQueryString` builds each query's SQL in development only, to read in the debugger while stepping through; keep it.
- Services derive from the abstract `GenericService<TEntity>`, which only holds the `repository` and the `MapList` / `Map` helpers; services query through the repository. They return plain values (null or an empty list when nothing matches). For outcomes the user should read they throw a `ServiceException` subclass from `Communication/Exceptions/` (`NotFoundException` 404, `ConflictException` 409, `InvalidSecretException` 400; mapped in the backend's `ErrorLoggingFilterAttribute`, where an unmapped subclass becomes 400), documented with `<exception>` comments. Database errors stay ordinary exceptions and become a 500.
- Controllers get `*Resource` types (`Communication/Resource/`) through `MapList` (or `Map` for one), which use Mapster. Add a `config.NewConfig<,>().Compile()` line in `MappingConfiguration.RegisterMappings(config)` (`Mapping/MappingProfiles/SimpleMapper.cs`) for every new mapping; `DatabaseStartup` passes `TypeAdapterConfig.GlobalSettings`, which `Adapt` uses. A test registers them with `RequireDestinationMemberSource`, so every resource member needs a source (mapped, or `.Ignore`d with a comment). **Services never return EF entities**: the backend uses no `DatabaseORM.Model` type, so a check that needs an entity (such as the password) happens in the service.
- `KecskeDatabaseContext_Extended.cs` marks every `DateTime` read from the database as UTC (`ConfigureConventions`), because SQL Server's `datetime` comes back as `DateTimeKind.Unspecified`, which JSON writes without a `Z` and the browser reads as local time. So every `DateTime` column must hold UTC (the `*OnUtc` columns, filled by `GETUTCDATE()` or `DateTime.UtcNow`).
- The context sets the `SQL_Latin1_General_CP1_CI_AS` collation, so string comparisons in queries are case-insensitive. EF can't translate `StringComparison` overloads (CA1862 is suppressed for that reason), so a query compares strings with `==`: `.Equals(text)` gets CA1309, which wants an overload EF can't translate either.
- The many-to-many navigations (`Account.Roles`, `FileDirectory.Roles`, `Role.Accounts`, `Role.FileDirectories`) are hand-written in the `*_Extended.cs` partial files and `KecskeDatabaseContext_Extended.cs`, because the join tables have a `CreatedOnUtc` column and the scaffolder doesn't create skip navigations for them.

## Database changes

The schema is **database-first**:
1. Edit `Database/Tables/*.sql` (the `Triggers/` keep `ModifiedOnUtc` up to date; add one for each new table that has that column).
2. Publish with SSDT (profiles `Local_Debug` / `Local_Release`, copied from `Build`). Keep deployed patch scripts in `Database/Patches/Deployed/`. The Debug post-deployment script inserts test data from `Database/TestInserts/` (git-ignored).
3. Re-scaffold with the `Scaffold-DbContext` command in `update-scaffold.txt` (Package Manager Console). It overwrites `Model/` and `Context/KecskeDatabaseContext.cs` (`-f`), so put customizations in `*_Extended.cs` partials, never in the generated files. The root `.editorconfig` marks the context as generated code but **not the models**: with nullable on, the scaffold writes `?` for nullable columns and optional navigations instead of `.IsRequired()`, so EF and the compiler need the models nullable-checked (only IDE0005 and IDE0028 are off there). In an `Include` path through an optional navigation, write `!` (EF only reads the path). `KecskeDatabaseContextScaffoldTests` compares the model's unique indexes and triggers with the `.sql` scripts, so the tests fail between a script change and the re-scaffold.
4. Update the matching resource, Mapster mapping and service.

## Tests

- `Tests/Tests.csproj` (xUnit v3, `net11.0`) references the backend, and through it DatabaseORM. The root `global.json` opts `dotnet test` into Microsoft.Testing.Platform, which xUnit v3 needs on the .NET 10+ SDK. Packages: xUnit v3 and NSubstitute, at the Discord bot's versions, `Microsoft.AspNetCore.TestHost` at the framework's version, `Microsoft.Testing.Extensions.CodeCoverage` (for `--coverage`) and `Microsoft.Extensions.TimeProvider.Testing` (`FakeTimeProvider`, the tests' only clock: its time and timers move only when the test moves it, so a test whose code waits on it, such as the watcher's `PeriodicTimer` or the log writer's retries, moves it while it waits); add another only when a test needs it. The project also references `Backend/Libraries/Interop.NetFwTypeLib.dll` (embedded, like the backend), so a test can pass in a substitute `INetFwRule` (`Mocks/Firewall/FirewallFakes`). The compiler embeds only the interop members an assembly uses, and the substitute is made from the test assembly's copy, so a backend call to a member no test touches fails with `MissingMethodException`; read that member in a test.
- `Unit/<Project>/` mirrors the project's folders: a test of `Backend/Tools/FileTools.cs` is `Unit/Backend/Tools/FileToolsTests.cs`. `Common/Tools/` holds the helpers, such as `TemporaryDirectory` (an empty temp folder per test, deleted on `Dispose`; `CreateFile` makes a file with given attributes and last write time).
- Test names are `Method_Situation_Outcome`. Namespaces follow the folders, so inside `Tests.Unit.Backend.*` a qualified `Backend.X` means the test folder; use `using` directives.
- Nothing touches the real firewall, IIS, or the dev or live database. Tests that need files use a `TemporaryDirectory`.
- **DB services** are tested over a substitute `IGenericRepository<T>`: `HasRows(...)` (`Mocks/Database/RepositoryFakes`) makes it answer from a list of rows by running the service's own predicate on them, and adds and removes change that list; `FindsRowsBy(...)` adds `FindByIdAsync`. Unlike SQL Server, string comparisons there are case-sensitive and every navigation a row has set counts as loaded.
- **What only SQL Server shows** (the case-insensitive collation, the `Include`s, the constraints and triggers, whether EF can translate a query) is tested in `Integration/Database/` on throwaway LocalDB databases: `Common/Tools/LocalDatabase` is a class fixture that creates `KecskeTests_<guid>` on `(localdb)\MSSQLLocalDB` from the EF model, adds the triggers from the SSDT scripts (`Tests.csproj` copies `Database/Tables` and `Database/Triggers` next to the tests; `DatabaseProjectScripts` reads them), empties it with `ResetAsync` before each test, and drops it at the end. Its services come from `DatabaseStartup` (`NewScope()`), so the real repository and retry strategy run. The dev PC needs a working `MSSQLLocalDB`; a killed run leaves its database behind (`sqlcmd -S "(localdb)\MSSQLLocalDB" -Q "SELECT name FROM sys.databases WHERE name LIKE 'KecskeTests[_]%'"`, then `DROP DATABASE`).
- A test class that maps through Mapster's global settings (any service using `Map` / `MapList`, and the container test) joins `[Collection(MapsterGlobalSettingsCollection.Name)]`, so those classes never run at the same time.
- `Integration/Container/ServiceRegistrationTests` builds the app's container with `ValidateOnBuild` and `ValidateScopes`, without starting anything. It calls `Program.ConfigureServices`, which is internal (the backend's `InternalsVisibleTo` names `Tests`) and holds every registration, logging and controllers included: register new services there, not in `Main`.
- `Integration/Pipeline/` sends HTTP requests through the real services and middleware on an in-memory server: `Common/Tools/TestBackend` calls `ConfigureServices` and `ConfigurePipeline` (internal too; put new middleware there) on a TestHost server, with its own configuration from the start, fake repositories (`Accounts`, `FileDirectories`, `PermittedIpAddresses`), a temp base folder (`Files`), no hosted services, and substitute system services (`FirewallRules` changes `TcpRule` and `UdpRule`; `RdpConnections` has none), so nothing reaches the firewall or a database. `StartAsync`'s `remoteIpAddress` sets the caller's address, which TestServer leaves empty. `AddAccountAsync` registers and approves an account (IDs 1, 2, ... in order) and returns its secret key, `AddCategory` adds a category folder and its row, `CreateLoggedInClientAsync` logs in and sends the cookie back, `Endpoints` lists the routes with their metadata (TestServer has no request size limit, so a test reads an action's limit there), and `TakeLogEntries` returns the log entries so far (Warning and above). `StartAsync` takes extra `settings` and a `timeProvider` (a `FakeTimeProvider`), which the cookie's expiry uses too. Not `WebApplicationFactory`: it applies test configuration only when the app is built, after `ConfigureServices` has read the connection string and `Environment`.

## Frontend architecture

- **The redesign target is the v3 *Lobby* mockup** (`Frontend/UI-Test/v3/lobby/`, chosen 2026-12-13): the pages are to be rebuilt in its look, and the other mockups are reference only. `Frontend/UI-Test/v3/README.md` has the brief, the compatibility requirement (iPhone, Android and Windows, in Chrome and Firefox) and *Carrying it to React* (CSS layout, fonts, themes, components). The implementation plan, with where the app differs from the mockup, is section 2 of `Docs/improvement-notes.md`.
- React 19 with the **React Compiler**, so don't add `useMemo` / `useCallback` by hand: `babel-plugin-react-compiler`, run by `@rolldown/plugin-babel` with plugin-react's `reactCompilerPreset` in `vite.config.ts` (plugin-react 6 has no `babel` option). It compiles the component tests too (jsdom), not the Node ones. `tsconfig.node.json` type-checks `vite.config.ts`. React Router 7, axios, react-icons.
- **CSS** is plain files in `src/css/`, all imported by `main.tsx`, in order, and by nothing else; nothing loads from another site. `variables.css` declares every custom property (sizes, fonts, colors) and no other file does; `base.css` has the reset and the element defaults. `App.css`, `Login.css` and `Notification.css` are the old pages' and go with the redesign. Each rule spans several lines, one property per line.
- **Themes:** a theme is a `[data-theme]` block with eight colors in `variables.css`, which works out the rest from them, and an entry in `utilities/Themes.ts` (a test keeps the two in step). `ThemeStore` (`utilities/`, outside React like the `NotificationStore`) keeps the choice in `localStorage` and puts `data-theme` and `data-scheme` on `<html>`; `main.tsx` applies it before the first render. Nothing on the page calls `ThemeStore.set` yet: the theme list comes with the redesign's frame.
- `services/*Service.ts` are static classes on top of `BaseService`, which sends every request `withCredentials`, builds query strings and path segments through `BackendServiceTools` (URI-encoded), and handles errors: a 401 redirects to `/login?expired=true`, while a 403 only shows the error and keeps the user logged in. A request without a response shows `BaseService.NoResponseError` and returns it as the `error`, so a caller always gets an object back: a `ResponseObject` instance built from the JSON, so `instanceof` tells an answer from a model a service built out of one. Its methods take the content's JSON shape as a type (`BaseService.Get<IAccountJson>(...)`; `unknown` without one), from the `interface/I*Json.ts` interfaces that mirror the backend's classes. No `any`: use `unknown` and narrow it.
- `models/` are classes that copy the camelCase JSON (their `I*Json` interface) into PascalCase properties in their constructor (e.g. `UserData`); `ConvertTools.ConvertListToType` builds them from lists.
- Auth state is the `UserContext` (`utilities/Contexts.ts`), loaded once in `App.tsx` from `GetLoggedInAccount`. Route guards: `LoginChecker` (logged in), `RoleChecker` (route needs a role), `ComponentRoleChecker` (hides a component).
- Notifications: `LogTools.setNotification` puts each message in the `NotificationStore` (`utilities/`), a queue outside React that drops an empty or already waiting message, and the `Notification` route component reads it with `useSyncExternalStore` and shows the first until its fade-out animation ends. A message raised before the component is on the page waits for it. Call `LogTools.setErrorNotification` / `setSuccessNotification` / `setInfoNotification`, which number the messages (the id is the shown message's React key, so it must be unique). A `.catch` hands its error to `LogTools.setCaughtErrorNotification` (`(error: unknown) => ...`), which shows an `Error`'s message, a thrown text, or a general message for anything else. `Notification` shows a message as JSX text, which React escapes: never render text from the backend as HTML. `LogTools.DebugLog` logs only outside production; give it objects as they are, not in a template string.
- Forms are described as data: an `IWindowDescription` (e.g. `LoginWindowDescription.ts`) rendered by `EditWindowBase`, with inputs from `components/input/InputDefinitions/`. `EditWindowBase` submits `new FormData(form)`, so a checkbox (`CheckboxInput`, whose `value` is `"true"`) sends `true` when checked and nothing otherwise, which binds to a `bool`; the browser's default `"on"` wouldn't. `InputBase` gives each input its name as its `id`, which the label's `htmlFor` points at, so names must be unique on a page. `EditWindowBase` keeps the entered values as state (`editedItem`, a checkbox as `"true"` or `""`), so a field's `validation` / `isHidden` / `isDisabled` callbacks follow typing. After a submit it shows only a response's success message, or "Server error!" for an empty one; errors are `BaseService`'s to show.
- Pages: `Login`, `Home`, `DirectoryTest` (the file browser at `/files/*`, still a test page that uploads to `testFolder`) and `Security` (admin).

## Line endings and encoding

- **Line endings are CRLF** in the working copy (`.gitattributes` `* text=auto eol=crlf`, `.editorconfig` `end_of_line = crlf`), whatever a git client's own `core.autocrlf` says; the repository stores LF. A change of line endings only shows as a modified file with an empty diff.
- Claude's Write tool and Git Bash `sed -i`, `awk` and redirects write LF. Use Edit for existing files and `sed -b` in Bash, and run `unix2dos -q <file>` on anything written another way. Check with `git ls-files --eol | grep -v 'w/crlf\|w/-text'`, which lists every tracked text file that isn't CRLF (no output means all are).
- **The UTF-8 BOM follows the tool that creates each kind of file** (`charset` in `.editorconfig`):
  - With a BOM: C#, project, SQL, `.props`, `.pubxml` and `.refactorlog` files, as Visual Studio and SSDT write them, including the hand-written `*_Extended.cs` partials in `DatabaseORM/Model/`.
  - Without one: the EF-scaffolded `DatabaseORM/Model/` files and `KecskeDatabaseContext.cs` (EF Core 11 writes none), the `.slnx` (Visual Studio writes none), and everything else (the frontend, Markdown, JSON, txt and config files).
  - Claude's Edit and Write tools keep an existing BOM, but Write creates a file without one. After creating a file that needs one, run `unix2dos -q -m <file>`, which adds a single BOM and CRLF and changes nothing on a second run.
  - Never write repository files with Windows PowerShell 5.1's `Set-Content` or `Add-Content` without `-Encoding`: they write ANSI (windows-1250 on the dev PC), which corrupts non-ASCII text.
  - Check every tracked text file against the rule (Git Bash; no output means all match; keep its patterns in step with the `charset` sections):

```bash
git ls-files --eol | grep -v 'i/-text' | cut -f2 | while IFS= read -r f; do case "$f" in DatabaseORM/Model/*_Extended.cs) want=bom;; DatabaseORM/Model/*|DatabaseORM/Context/KecskeDatabaseContext.cs) want=none;; *.cs|*.csproj|*.sqlproj|*.sql|*.props|*.pubxml|*.refactorlog) want=bom;; *) want=none;; esac; [ "$(head -c3 "$f" | od -An -tx1 | tr -d ' \n')" = efbbbf ] && has=bom || has=none; [ "$want" = "$has" ] || echo "expected $want, has $has: $f"; done
```

## Gotchas

- The backend's IP handling is IPv4-only (`StringTools.ValidateIPv4`, `varchar(15)` column).
