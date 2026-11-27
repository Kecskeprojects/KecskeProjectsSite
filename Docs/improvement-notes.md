# Improvement notes

Findings from code-quality investigations, kept so the work can be picked up later. Nothing here has been applied yet unless marked done. Security items with their own write-up are tracked in `SECURITY_RECOMMENDATIONS.md`; this file only adds new findings and points there.

## 1. Bugs and security findings (found and fixed 2026-11-15)

Found while writing `CLAUDE.md`. **All done** (not committed at the time of writing); kept here as a record.

### Security (done)

- **Upload file name not sanitized (path traversal).** `HandleFileReadAsync` wrote to `Path.Combine(fullPath, fileName)` with the client's `fileName`, so `..\..\x.txt` or an absolute name (`C:\x.txt`) could write anywhere the app pool can. Now resolved through `FileTools.GetFilePathInDirectory`, which accepts only a plain file name that stays directly inside the target folder (400 otherwise). The folder check in `GetFullPathIfValid` now uses `FileTools.IsSameOrInsideDirectory` instead of searching the relative path for `..`, so it also catches a path on another drive and no longer rejects folder names such as `a..b`. Checked against the real code with traversal, drive-letter, sibling-prefix (`Videos` / `Videos2`) and dotted-folder cases.
- **Exception messages sent to the client.** `ErrorLoggingFilterAttribute` returned any exception's message. Now only `ApiException` (`Communication/Internal/ApiException.cs`) messages and status codes reach the client; everything else is logged and returns a generic 500. The filter also logged `Response.StatusCode` (always 200 at that point); it now logs the real one.
- **Wrong status codes for file errors.** No access to a category is now 403, a missing or escaping path 404, an existing file on a new upload 409, a bad path or file name 400, and `GetSingle` returns 404 for a missing file. Because file-access denials are now 403, the frontend no longer redirects to the login page on 403 (`BaseService`); see `SECURITY_RECOMMENDATIONS.md` section 9.
- **Hidden and system files were downloadable** through `GetSingle` if their hash was known, although the listing skipped them. `GetFileRoute` now skips them too.
- **Open items in `SECURITY_RECOMMENDATIONS.md`:** CSP in `frontend-web.config` (1F), frontend display of error messages (7), clearing the user context on 401 (9), frontend input validation (3), password policy (8), CSRF decision (4).

### Bugs (done)

- **Registration rejected names that are substrings of existing ones** (`Contains` instead of equality in `AccountService.RegisterAsync`). The redundant second password hash was removed.
- **Firewall IP matching by substring.** Expiring `1.2.3.4` also removed `11.2.3.45`. `FirewallTools` now compares the address part before `/` exactly (Windows reports `1.2.3.4/255.255.255.255`) and rebuilds the list instead of string-replacing `*`.
- **Notifications lost the last queued item** (`slice(1, length - 1)`), and two notifications raised before a re-render overwrote each other. `Notification` now uses functional state updates. The `alert` fallback in `LogTools` printed `[object Object]`; it now shows the message.
- **Wrong logger categories** in `FileController`, `FileDirectoryController`, `SecurityController` and `FirewallApiService`.
- **`AccountResource.Roles` exposed EF `Role` entities** and was always empty. It is now a `List<string>` of role names (Mapster mapping in `MappingConfiguration`), and `GetUsersAsync` loads the roles, ordered by user name.
- **Dots removed from folder names.** `relativePath.Replace(".", "")` turned a folder `v1.2` into `v12`, breaking its links. `FileTools.GetClientSubPath` now only handles the `.` that `Path.GetRelativePath` returns for the folder itself, and uses `/` separators.
- **Misleading error message** for an empty path in `FileStorageTargetPathDetails`.

## 2. Build, tooling and linting (investigated 2026-11-15)

### Backend can't be built with the .NET CLI (done 2026-11-25)

`Backend.csproj` used a `COMReference` to `NetFwTypeLib`, and `ResolveComReference` only runs on Visual Studio's .NET Framework MSBuild (`dotnet build` failed with MSB4803). This blocked CI, `dotnet run` and `dotnet test`. The options were late binding through `dynamic`, hand-written `[ComImport]` interfaces, Microsoft's CsWin32 source generator, or calling `netsh` / `Set-NetFirewallRule` as a process.

**Done:** a further option, with no code change. The interop assembly that Visual Studio generated from the `COMReference` (`obj/Debug/net11.0/Interop.NetFwTypeLib.dll`, 22 KB) is checked in as `Backend/Libraries/Interop.NetFwTypeLib.dll`, and `Backend.csproj` references it with `EmbedInteropTypes`, as the `COMReference` did. It holds the whole type library (19 interfaces, 9 enums), so it only needs regenerating if Windows adds an interface the backend should use; `Backend/Libraries/README.md` next to it says how.
- `dotnet build Backend/Backend.csproj` and Visual Studio's MSBuild both build with 0 warnings, and `dotnet format` now loads the project.
- `Backend.dll` embeds the same three interfaces as before and references no interop assembly. Neither the build output nor a `dotnet publish` contains the DLL, so the server needs nothing new.
- The runtime is unchanged, checked without running the backend (a local run edits this PC's firewall). The previous commit and this change were built with Visual Studio's MSBuild in the same scratch folder. The two `Backend.dll` files have the same size and differ only in the PE timestamp, the module ID (MVID) and the PDB ID and checksum, 72 bytes in all, so the code and metadata are the same. The old `COMReference` build changed those IDs on every rebuild anyway, because it generated the interop DLL again each time; the new build gives the same bytes every time.
- Tried the same day and dropped:
  - Hand-written `[ComImport]` dispatch interfaces (`InterfaceIsIDispatch`, so calls go by `DispId` and member order doesn't matter). A scratch probe matched the generated types on all 649 rules of the dev PC, but every new member would need its `DispId` looked up by hand, which isn't maintainable.
  - Moving the `COMReference` into a separate class library: `dotnet build` still fails with MSB4803, now in the library, because it builds referenced projects with the same MSBuild.
  - CsWin32 wasn't tried.
- The whole solution still fails in `dotnet build`, because of the SSDT `Database.sqlproj` (MSB4278; see "`Database/` as an SDK-style SQL project" in section 6).
- Open: `.github/workflows/` (still empty) could now get a backend build, plus `npm run build` and `npm run lint` for the frontend (section 6, "CI/CD"). The deploy script in `Build/` could switch to `dotnet publish`, but it works as it is.

### Analyzers

The Discord bot's linting findings apply here too:
- There is no `Directory.Build.props`. The root `.editorconfig` exists since 2026-11-25. Besides the generated-code, line ending and charset settings it holds one analyzer rule, IDE0305 off (below). Both C# projects build with 0 warnings at the default analysis level; a trial with `-p:AnalysisLevel=latest-recommended -p:EnforceCodeStyleInBuild=true` hasn't been run yet.
- Recommended setup: `Directory.Build.props` with `<AnalysisLevel>latest-recommended</AnalysisLevel>` and `<EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>`, a root `.editorconfig` that silences the unwanted rules (most culture rules), `dotnet format`, and `TreatWarningsAsErrors` only once at zero warnings. Nullable is already enabled in both projects. The bot's final setup, and which culture rules it kept on, are in section 6 ("Linting", 2026-11-24).
- **Done 2026-11-25:** `DatabaseORM/.editorconfig` had `root = true`, so a repo-root `.editorconfig` would not have applied inside `DatabaseORM/`, and its `[/KecskeDatabaseContext.cs]` section missed the file, which is at `Context/KecskeDatabaseContext.cs`. Its sections moved to a new root `.editorconfig` with the corrected path, and the nested file is gone. The models are no longer marked as generated code (section 6, "Issues present now").
- **Spreads around LINQ chains (done 2026-11-25).** Seven `[.. ]` collection expressions wrapped LINQ chains or a `Split`, such as `[.. expiredEntries.Select(entry => entry.IpAddress)]`. All seven were rewritten: `.ToList()` / `.ToHashSet()` at the end of the chain or the `Split`, or `RemoveAll` / `Add` where a local list was only filtered. Where they came from: IDE0305 ("use collection expression for fluent") is on by default as an info suggestion, and Visual Studio's Code Cleanup applies it. The history shows it: `ClaimsPrincipalTools`' `.Select(x => x.Value).ToList()` became a spread in the "cleanup" commit 450c521 (2025-07-15), went back to `.ToList()` in 7a98ade and became a spread again in 5a0153e (2026-02-28). Later code, including Claude's, followed the files' style. No repository rule asked for it. IDE0305 is now off in the root `.editorconfig`, and CLAUDE.md has the rule.
- `DatabaseORM/GlobalSuppressions.cs` targets `~T:DatabaseORM.KecskeDatabaseContext` for IDE0290, but the class is `DatabaseORM.Context.KecskeDatabaseContext`, so the suppression doesn't apply. Since 2026-11-25 the context is marked as generated code, which the IDE analyzers skip, so the suppression can simply be removed.

### Frontend lint (`npm run lint`: 51 errors, 1 warning)

- 23 × `no-undef` in `UI-Test/multimedia-repo-ui/js/app.js`. The config only gives `.ts`/`.tsx` files browser globals. Add `UI-Test` to `globalIgnores`.
- 26 × `@typescript-eslint/no-explicit-any`, mostly in `BackendServiceTools`, `ConvertTools`, `LogTools`, `BaseService` and the models' constructors. Replace with `unknown` plus narrowing, or typed response interfaces.
- `react-hooks/immutability` in `Notification.tsx`: overwriting `LogTools.setNotification` during render. A small notification store (or a context with an `addNotification` function, or `useSyncExternalStore`) would replace the monkey patch.
- `react-hooks/set-state-in-effect` in `DirectoryTest.tsx` and `react-hooks/exhaustive-deps` in `App.tsx`.

### Other tooling

- **Duplicate folder casing:** git tracks both `Frontend/src/Services/` (`AccountService.ts`, `BaseService.ts`) and `Frontend/src/services/`. On a case-sensitive file system (Linux CI) the `./services/...` imports of the first two would break. Fix with `git mv` to the lowercase folder.
- `Frontend/.vscode/launch.json` and `tasks.json` still start Create React App (`npm start`, port 3000). Update them for Vite (`npm run dev`, port 5173) or delete them.
- `Backend/.config/dotnet-tools.json` pins `dotnet-ef` 10.0.0 while EF Core is 11.0.0. Update it, or remove it if scaffolding stays in the Package Manager Console.
- **`[SupportedOSPlatform("windows")]` everywhere (noted 2026-11-27, not investigated).** The backend and the tests target plain `net11.0`, which counts as every OS, so the platform analyzer (CA1416) wants every caller of a Windows-only type marked too. 18 files carry the attribute: `FirewallTools`, `FirewallApiService`, `FirewallRuleExpirationWatcher`, `SecurityController`, `Program`, `SecurityHeadersMiddleware` (which touches nothing Windows-only), and 12 test classes, mostly because they call `Program`. Options to look into:
  - Target `net11.0-windows` in `Backend.csproj`, and in `Tests.csproj`, which then has to match. The whole assembly counts as Windows-only, so no type needs the attribute. Check that the VS MSBuild publish (`FolderProfile.pubxml`), IIS hosting and the OpenAPI document generation are unaffected.
  - Or one assembly-level `[assembly: SupportedOSPlatform("windows")]` per project, which keeps the plain TFM.
  - Either way, remove the type attributes afterwards, and the CLAUDE.md rule that asks for them on new firewall types.

## 3. Test project (started 2026-11-26)

`Tests/Tests.csproj` exists since 2026-11-26 (setup in CLAUDE.md, "Tests"). It has 284 tests, all passing; the frontend's 91 Vitest tests are in `Frontend/tests` (fifth to ninth batch).

First batch (2026-11-26):
- **Path handling (done):** `FileStorageTargetPathDetails` (separators, query, missing folder or hash), `FileTools.GetFullPathIfValid` (403, 404, the traversal cases from section 1: `..` out of the category, into a sibling sharing its prefix, out of the base folder), `GetFilePathInDirectory` (separators, `..`, drive letters, invalid characters), `IsSameOrInsideDirectory`, `GetClientSubPath` (dots in folder names) and `IsVisible`.
- **`StringTools.ValidateIPv4` (done):** the forms the firewall rejects (leading zeros, signs, spaces) and non-addresses.
- **`FileUploadTools.WriteUploadChunkAsync` (done):** the 16 cases of the 2026-11-25 scratch check (section 4, "Chunked uploads").

Second batch (2026-11-26):
- **`EncryptionTools` (done):** the known MD5 of "abc", and the same hash for a path in another case, accented letters included.
- **`ClaimsPrincipalTools` (done):** the claims round trip, the roles counting for `IsInRole`, and no account for an anonymous or unauthenticated identity. `CreateAccountClaimsPricipal` is now `CreateAccountClaimsPrincipal`, and the class is `static`.
- **Mapster (done):** `MappingConfiguration.RegisterMappings` takes the config to register into (`DatabaseStartup` passes the global one), so the tests use their own. One registers every mapping with `RequireDestinationMemberSource`, and one proves that setting throws for a member without a source. The others check the values, role names included.
- **The container (done):** `Program.ConfigureServices` is internal and now also holds the logging, controller and OpenAPI registrations that were in `Main`. A test builds the app with `ValidateOnBuild` and `ValidateScopes` without starting it, and a second proves a missing dependency fails the build.
- **Found, and fixed 2026-11-27:** `EncryptionTools.GetMD5HashHexString` lower-cased with the current culture (`ToLower()`). Under a Turkish or Azeri culture "I" becomes "ı", so every identifier would have changed if the server's culture did. It now uses `ToLowerInvariant()` and `Convert.ToHexStringLower`; for Hungarian and English cultures the hashes are the same as before, and they aren't stored anywhere. A test hashes under tr-TR, hu-HU and en-US; it failed on the old code for tr-TR.

Third batch (2026-11-26):
- **`FirewallTools.AddIpAddress` / `RemoveExpiredIpAddresses` (done)** against a substitute `INetFwRule`: exact matching (the substring bug: expiring `1.2.3.4` keeps `11.2.3.45` and `21.2.3.4`), entries with and without the mask or with spaces, the `127.0.0.1` placeholder for an emptied rule, no rewrite when the address is already there, and `*` replaced on add. The test project references the interop DLL itself (embedded, so it is the same type as in `Backend.dll`), and NSubstitute proxies the COM interface without a hand-written fake.

Fourth batch (2026-11-26):
- **The DB services (done)** over a substitute repository. `GenericRepository<T>` is now behind `IGenericRepository<T>` (`DatabaseORM/Interface/Repository/`, as in the bot; public here, because the services that take it are), and `RepositoryFakes.HasRows` (adapted from the bot) answers from rows.
  - `AccountService`: registration (trimmed name, unapproved, hashed secrets, taken name 409), login (roles, trimming, wrong password, unapproved, unknown name), password reset (right and wrong key, unknown name), a new secret key replacing the old one, the last login time, and the user list by name. The hashes are real, so the password and the key are checked for real.
  - `FileDirectoryService`: access by role, the open (role-less) folders, an account without roles, and the accessible folder list.
  - `PermittedIpAddressService`: a new address, a renewed one (no second row), expiry at or before the given time, and the removal keeping an address whitelisted again since it was read (the race fixed earlier today).
  - Not covered by these fakes: the case-insensitive collation and a missing `Include`. Integration tests on LocalDB would cover them, but they create and drop databases there, so they need the owner's go-ahead first.

Fifth batch, the frontend (2026-11-26):
- **Vitest (done):** `vitest` 5.1.2 (supports Vite 8 and Node 26) as a dev dependency, and `npm test` (`vitest run`). 22 tests in `Frontend/tests/`, which mirrors `src/`; `tsconfig.test.json` makes `tsc -b` type-check them:
  - `tools/BackendServiceTools.test.ts`: `BuildQuery` keeps `0` and `false`, leaves out missing and empty values and functions, encodes strings and objects; `BuildWithTargetPath` encodes each folder and drops empty segments.
  - `tools/FileTools.test.ts`: `getBlobChunksByLimit` (chunks and a remainder that join back into the file, no empty last chunk, a small file as it is, an empty file sent once), `getFileData`, and `getFileUploadData` putting the file name first.
  - `models/UserData.test.ts`: the constructor, `hasRole` and `hasRoles` (nothing required, any match, none, and an empty list, which allows nobody).
  - `services/FileService.test.ts`: the download URL (below) and the required identifier.
- **Download URLs had a double slash (found and fixed 2026-11-26).** `FileService.GetSingleFileEndpoint` passed the action as `/File/GetSingle/`, so the URLs read `/File/GetSingle//Videos/...`, which worked only because the backend trims the leading separator of the target path. The action is now `/File/GetSingle`.
- **Left as they are (owner's decision, 2026-11-26):** `npm audit` reports 7 moderate advisories, all from `minimatch` under `typescript-eslint` (lint tooling, dev only, not in the build). They were there before Vitest; `npm audit fix` would update `typescript-eslint`.

Sixth batch, what needed no code change (2026-11-27):
- **`ErrorLoggingFilterAttribute` (done):** an `ApiException` keeps its status and message, each `ServiceException` subclass maps to 404, 409 or 400 (an unmapped one to 400), and any other exception becomes a 500 with the generic message, also when its own message holds SQL or a path. Always JSON.
- **`IConfiguration.IsProduction` (done):** a missing, empty or blank `Environment` counts as Production; `Development`, `Dev` and `Test` don't (below).
- **`CustomCookieAuthenticationEvents` (done):** 401 and 403 with a camelCase `GenericResponse` (text in `error`) and no `Location` header.
- **`SecurityHeadersMiddleware` (done):** each header and its value, no CSP (that belongs to `frontend-web.config`), and the rest of the pipeline called once.
- **The DbContext model (done), built without a database:** every `DateTime` and `DateTime?` property is read as UTC and written unchanged, the four hand-written many-to-many navigations go through `AccountRole` / `FileDirectoryRole`, and the collation is `SQL_Latin1_General_CP1_CI_AS` (only the design-time model keeps it: `GetService<IDesignTimeModel>()`). A re-scaffold that loses `KecskeDatabaseContext_Extended.cs` fails these.
- **`FileStorageService` (done)** on a temp folder, with a real `FileDirectoryService` over fake rows: the file and folder listings (visible entries only, the identifier, the `SubPath`, UTC times, MB and GB sizes), 403 without a role and a role-less category open to everyone, downloads by hash (in any case; a hidden file's hash gives nothing), and the multipart upload as a browser sends it (quoted part names): a whole file, two chunks, the file before its name, two files, no file, a name with a path, and no role (both write nothing).
- **Frontend (done):** `EnvironmentTools` (the chunk size, rejecting empty, `0` and non-numbers; the backend URL; the production mode, with `vi.stubEnv`), `ConvertTools.ConvertListToType` (an empty list for a missing or non-list content), and the `FileData` / `DirectoryData` constructors with the file types by extension.
- **Found by these tests and fixed (2026-11-27):**
  - `IsProduction` compared `Environment` case-sensitively with `Production`, so a typo such as `production` or `Prod` counted as Development: Swagger on, `SameSite=None` cookies, sensitive-data logging, and firewall rules with the `[DEBUG] ` prefix. That was fail-open. Now only `Development`, `Dev` or `Test` (any case, trimmed; `EnvironmentConstants`) turn the production settings off, and every other value counts as Production. Tests: the three names in several cases, and `production`, `Prod`, `Staging`, `Developement`, `Testing` as Production.
  - `FileData.ts` picked the type by a case-sensitive `switch`, so `.MP4` or `.JPG` (common from cameras and phones) was Unknown instead of Video or Image. It now switches on the lower-cased extension; `Extension` keeps the original.
  - `FileData` and `DirectoryData` typed `CreatedAtUtc` as `Date` but held the JSON string. They now build a `Date` from it (`new Date(data.createdAtUtc)`, UTC, since the backend's value ends in `Z`). Nothing in the frontend read it yet.

Seventh batch, the HTTP side (2026-11-27):
- **The backend pipeline in memory (done).** `Program.Main`'s middleware moved into an internal `ConfigurePipeline`, and `Tests/Common/Tools/TestBackend` runs `ConfigureServices` and `ConfigurePipeline` on a `Microsoft.AspNetCore.TestHost` server (setup in CLAUDE.md, "Tests"). `WebApplicationFactory` (`Microsoft.AspNetCore.Mvc.Testing`, the package planned first) was dropped: it applies test configuration only while the app is built, but `ConfigureServices` reads the connection string and `Environment` before that, so the developer's `appsettings.json` would have been read. 22 tests in `Tests/Integration/Pipeline/`:
  - Authentication: a JSON 401 when not logged in; a login answering with the account and an `HttpOnly`, `Secure`, `SameSite=Strict` cookie (`SameSite=None` in development); a wrong password without a cookie; a JSON 403 for a missing role that keeps the login; an admin's request served.
  - Rate limiting: the request over the limit answers 429 with `Retry-After` and the CORS header, which proves the limiter runs after CORS; `GetLoggedInAccount` (`[DisableRateLimiting]`) is never limited.
  - CORS: the frontend's origin gets the headers with credentials, another origin gets none, and the preflight allows the method and is cached for 10 minutes.
  - Responses: the security headers on a 200, a 404 and a 401; `/` in production; no OpenAPI document in production, one in development; a `ServiceException` (taken name, 409) reaching the client as JSON.
  - Files: a whole download, a range request answering 206 with `Content-Range`, a hidden file's 404, and a 403 with `FileTools`' message for a missing role.
- **Frontend `BaseService` (done)**, through the real axios with an in-memory adapter: the URL, query and `withCredentials`; the leading slash; a 401 showing the error and going to `/login?expired=true`; no notification or redirect for a 401 from the login state check; the error but no redirect for a failed login; a 403 showing the error and keeping the page; no answer; an error before the request.
- **Found by these tests and fixed (2026-11-27):**
  - **Validation errors never reached the user.** A form that fails its attributes (for example a password under 6 characters at registration, or a name over 200) is answered by `[ApiController]`'s automatic 400, which was a `ProblemDetails` (`application/problem+json`, with `errors` and `title`), not a `GenericResponse`. `BaseService` shows `response.error`, which was missing, so the user saw nothing. Found with a probe through `TestBackend`. Now `ConfigureApiBehaviorOptions` sets `InvalidModelStateResponseFactory` to `Program.InvalidModelStateResponse`, a 400 `GenericResponse` with the distinct messages joined by spaces in `error`. Tests: a short password gives its message as JSON and adds no account; two invalid fields give both messages.
  - **A backend that didn't answer showed nothing.** When a request got no response (the backend down or unreachable), `BaseService` returned `undefined` without a notification, so the page silently stayed empty, and `Security.tsx`, which reads `result.message` without `?.`, threw. Now it shows `BaseService.NoResponseError` ("The server can't be reached. Please try again later.") and returns it as the `error`. The test checks the notification and the returned error.

Eighth batch, what was left without new code or packages (2026-11-27):
- **Frontend `FileService` (done)**, through the shared `tests/mocks/AxiosMock.ts` (moved out of `BaseService.test.ts`): `Upload` sends a small file in one request with its name before the file part, a larger one in chunks that each start where the previous ended, every file from offset 0 (the side of the 2026-11-25 bug the backend tests couldn't see), stops at a refused chunk or no answer and names the file, sends an empty file once, and sends nothing without a file; `GetFileData` / `GetDirectoryData` ask for the right URL, build the models, and give an empty list when refused.
- **The rest of the HTTP side (done)** through `TestBackend` (which got `AddCategory`, and `AddAccountAsync` returning the secret key):
  - Upload: two chunks over a real multipart body saving the file, a chunk out of order (409), no `totalSize`, a body that isn't multipart, a multipart type without a boundary (all 400), and not logged in (401, nothing written).
  - Account: the logged-in account from the cookie, logout deleting the cookie, a password reset with the right key, a wrong key (400) and a key of the wrong length (400 with the validation message), a new secret key from an admin replacing the old one, and 403 for a non-admin.
  - Listings: the categories an account may open (its roles' and the open ones), a folder's files (identifier, `SubPath`, a UTC time ending in `Z`) and folders, and a missing folder (404).
- **`FileLogger.IsEnabled` (done):** the minimum level in any case, Warning when unset, and a changed setting applying at once. The `EventId` filter writes to the static `FileLoggerLogStorage`, which other tests running at the same time fill too, so it stays untested.
- **Found:**
  - **A typo in `Logging:FileLogger:MinLogLevel` broke every request (fixed 2026-11-27).** `FileLogger.IsEnabled` parsed the setting on each call with `EnumTools.ParseEnum`, which throws for an unknown name, so every log call threw, and with it the request that logged. Now `FileLoggerConfiguration.ParsedMinLogLevel` parses it (any case; null for no level's name), `FileLogger` falls back to `DefaultMinLogLevel` (`Warning`), and `FileLoggerProvider` logs a warning each time the settings load with an unknown name. Tests: the parsing, the fallback, and a login with `MinLogLevel = "Warnig"` answering 401 through `TestBackend` (it failed on the old code). `EnumTools` has no callers left.
  - **Logout only deletes the browser's cookie (left as it is: owner's decision, 2026-11-27).** The cookie is self-contained, so a copy of it taken before the logout stays valid. How long was checked on 2026-11-27 with a hand-moved clock (now `AuthenticationTests`): the login lasts `AuthenticationConstants.LoginLifetime` (a day when checked, 5 days since 2026-11-27, the owner's choice), and a request in the second half of it reissues it for the whole time again, so a copy that keeps being used never expires; only an unused one ends, 2.5 to 5 days after its last request. Without "Remember me" (added 2026-11-27, the owner's choice: `LoginData.RememberMe` makes the cookie persistent, with an `expires` date at the end of the lifetime) the cookie is a browser-session cookie (no `expires`), so the owner's own browser drops it on closing, but a copy doesn't care either way. This is how cookie authentication works without a server-side check. The ways to revoke it:
    - An in-memory session store (`CookieAuthenticationOptions.SessionStore`, an `ITicketStore` over `IMemoryCache`): the cookie holds only a session key, and logout removes the session. No schema change, but every app pool recycle and deploy logs everyone out.
    - A database column on `Account` (for example `SessionsValidFromUtc`), set at logout and checked in `OnValidatePrincipal` against the cookie's issue time: survives restarts, and a logout ends the account's sessions on every device. Needs the column published and re-scaffolded before the code can use it, and a query per request (or a short cache).
    - An in-memory list of logged-out sessions until their expiry: sessions survive restarts, but a restart forgets the list, so a copied cookie works again after one.

Ninth batch, the frontend's remaining services and LogTools (2026-11-27):
- **`AccountService` (done):** the logged-in user built from the account, and an empty one for a 401 without a message or a redirect; the login posting the form and building the user, and a wrong password giving an empty user with the error shown and no redirect; `Register` posting the form and returning the secret key; `Logout`.
- **`SecurityService` (done):** the typed address as the `address` query value, and none for an empty or missing one, so the backend whitelists the caller's address.
- **`LogTools` (done):** `DebugLog` writes the header and the message between separators outside production and nothing in production; the three `set...Notification` methods pass the text on with their type; the fallback `setNotification` shows an `alert` and skips a message without text or type.

Next:
- The route guards (`LoginChecker`, `RoleChecker`, `ComponentRoleChecker`), the notification queue (`Notification.tsx`), `EditWindowBase` (submitting the form, the message or error it shows), `InputBase` (hidden, disabled, validation) and the `Login` page (the redirect when logged in, the expired message once), which need React Testing Library and jsdom (new packages).
- LocalDB integration tests for the DB services (the collation and the `Include`s), with the owner's go-ahead, because they create and drop databases.
- `FirewallApiService`, the watcher and `SecurityController`, once the COM calls are behind an interface (below). The watcher's `PeriodicTimer` needs `FakeTimeProvider` (`Microsoft.Extensions.TimeProvider.Testing`), since `AdjustableTimeProvider` moves only `GetUtcNow`, not timers.
- The `EventId` filter and `FileLoggerBackgroundService`, once `FileLoggerLogStorage` is an instance from DI instead of a static class that every test fills at the same time.
- Coverage reports would replace this list with measured gaps: `@vitest/coverage-v8` for the frontend (commands in `Frontend/tests/vitest-commands.txt`) and `Microsoft.Testing.Extensions.CodeCoverage` for `dotnet test --coverage`.
- `EnumTools` has no callers since the logger fix: delete it rather than test it.

Blocker for the rest: the static COM calls in `FirewallTools` (put them behind an interface). The other blocker, `DateTime.UtcNow` in `PermittedIpAddressService`, is gone since 2026-11-25: the service takes the time from `FirewallApiService`, which injects `TimeProvider` (section 6, "Clock and culture"), so expiry can be tested with `FakeTimeProvider`. The bot's test project setup, layout and DB test helpers are in section 6, "Tests".

## 4. Backend structure (partly done)

- **`DatabaseActionResult` replaced (done 2026-11-15).** Services return plain values and throw `ServiceException` subclasses, which `ErrorLoggingFilter` maps to status codes. The `switch` in each action and `GenericService`'s pass-through query methods are gone. Behaviour changes: an unknown account in `ResetPassword` / `GenerateNewSecretKey` gives 404 (was 428), a wrong reset key gives 400 (was 401, which would make the frontend redirect to the login page), and "0 rows affected" is no longer reported as a failure. Built with 0 warnings, not yet tried against a running backend.
- **`FileStorageService` cleanup (a former code TODO, done 2026-11-26).** The TODO asked for more methods, more logging and error handling:
  - The repeated listing loop is gone (2026-11-25): `GetFilesInDirectory`, `GetDirectoriesInDirectory` and `GetFileRoute` enumerate with `DirectoryInfo` and share `FileTools.IsVisible`.
  - The upload was rewritten (section 4, "Chunked uploads"): one file per request, clear 400s and 409s, a log line per chunk and per finished file. The file writing moved to `FileUploadTools` (2026-11-26), split into steps.
  - `HandleMetadataAsync`'s one-case `switch` is a single comparison (2026-11-26), which also clears the file's whitespace finding.
  - Not done: a split into several classes (path resolution, listing, upload). The class is about 160 lines, and `FileController` derives from `ApiControllerBase<FileStorageService>`, which takes one service, so a split would also split or work around the controller's base class.
- **Chunked uploads (found and done 2026-11-25):**
  - Only the first chunk of the first file was ever saved. The controller returned "Success!" through `ContentResult`, so it arrived in `content` (since the generic response object came in, 13a86ad, 2025-11-24), and `FileService.Upload` treated any `message` other than "Success!" as an error. It stopped after the first request, and its callers ignore its result, so a larger file was silently cut off. It now checks `error`.
  - `isNewFile` was set to `false` after the first chunk and never back for the next file, so a later file whose name existed would have been appended to. That never happened only because of the bug above.
  - `BackendServiceTools.BuildQuery` dropped every falsy value (`if (value)`), so `0` and `false` were never sent; `isNewFile=false` only worked because it is the backend's default. Now only undefined, null and empty values are left out.
  - A failed upload left a visible, partial file that blocked a new upload with 409 and could only be deleted on the server.
  - Now each chunk carries `offset` and `totalSize`, and `FileUploadTools.WriteUploadChunkAsync` (split into steps and moved out of `FileTools` 2026-11-26) writes into a hidden `<name>.partial` file, appends only where it ends, renames it once complete, and lets an upload at offset 0 replace a left-behind partial file. A visible file that happens to be called `<name>.partial` is never touched (409). An empty file is now sent too (it had no chunk).
  - Checked with a scratch program compiled from `FileTools.cs` against a temp folder: 16 cases (in-order chunks, hidden partial, duplicate and out-of-order chunks, restart, existing file, empty file, oversize, a visible `.partial` in the way, invalid positions); all pass again after the 2026-11-26 split. Backend and frontend build; `npm run lint` still 52. Not run end to end, because the backend can't be started locally without editing the firewall.
  - Open: a partial file whose upload is never restarted stays (hidden) until the same name is uploaded again; a cleanup of old `.partial` files, or a delete endpoint, would remove them. The frontend doesn't retry a failed chunk, and `Home` and `DirectoryTest` don't show `Upload`'s result.
- **`GenericRepository` (former code TODOs, decided 2026-11-26):**
  - `CheckQueryString` stays. In development it builds each query's SQL so it can be read in the debugger while stepping through, and production skips it. A comment on the method says so.
  - Connection resiliency (done 2026-11-26): `DatabaseStartup` calls `EnableRetryOnFailure(maxRetryCount: 3)`. Three retries wait about 4 seconds in all; the default 6, with delays up to 30 seconds, would keep a request waiting about a minute. Under a retrying strategy, a transaction the code starts itself must run inside `Database.CreateExecutionStrategy().ExecuteAsync(...)`. There are none yet.
  - Memory caching: not for now. The tables hold a handful of rows, and clearing the cache when roles or approvals change would take more code than the queries it saves. Reconsider when the database grows.
  - Pagination for `GetListAsync`: wanted, not implemented yet.
  - Concurrency handling: worth doing, partly done. Where it matters:
    - **Whitelisting and the firewall watcher (found and done 2026-11-26).** Both change the database and then the firewall rules, and a rule change rewrites the whole address list. Interleaved, they could:
      - Lose a renewal: the watcher reads an address as expired and removes it from the rules, the address is whitelisted again, then the watcher deletes its row, which it looked up by address only.
      - Leave a firewall entry without a database entry, which never expires: the same, but with the whitelisting's rule change after the watcher's.
      - Overwrite each other's address list, so an expired address comes back, again without a row.
      - Insert two rows for one new address, when two whitelistings run at once (`AddAsync` looks up, then inserts).
      - A `rowversion` can't fix these, because half of each change is in the firewall. Now a static `SemaphoreSlim` in `FirewallApiService` runs whitelistings and expiry runs one at a time, and the watcher deletes only entries that are still expired (`RemoveExpiredIPAddressesAsync`). Built with 0 warnings; not run, because a run edits the firewall.
      - Still open: the lock covers one process. During an IIS overlapped recycle the old and the new worker process run side by side for a moment, so a whitelisting in one could meet an expiry run in the other. "Disable Overlapped Recycle" on the app pool would close it, at the cost of a short pause in requests during a recycle.
      - `UQ_PermittedIpAddress_IpAddress` (added to `Database/Tables/PermittedIpAddress.sql` 2026-11-26) stops duplicate rows across processes too: the second insert fails instead. It still has to be published and the context re-scaffolded; the publish fails if the live table already holds an address twice.
    - Account updates (login time, secret key, password reset) change different columns, and EF writes only the changed ones, so they don't overwrite each other. Two secret-key requests at once leave only the last key valid. The tool here is a `rowversion` column (scaffolded as a concurrency token), with `DbUpdateConcurrencyException` mapped to `ConflictException` (409). Not started.
- **`FirewallRuleExpirationWatcher` (done 2026-11-25).** It used a `Timer` callback with sync-over-async (`GetAwaiter().GetResult()`) and a plain `bool` guard. Now a `BackgroundService` on `new PeriodicTimer(interval, timeProvider)`: one run at startup, then one per tick, never overlapping, with a `try`/`catch` per run, because an exception leaving `ExecuteAsync` stops the host. The custom `Dispose(bool)` is gone.
- **Firewall IP handling (found and done 2026-11-25):**
  - An invalid address made `AddRDPRule` return `false`, which the controller turned into a 500 "Failed to update firewall rule". It now throws an `ApiException` 400.
  - `ValidateIPv4` used `byte.TryParse`'s defaults, so `01.2.3.4`, ` 1.2.3.4` and `+1.2.3.4` passed. Windows rejects them (checked on an `HNetCfg.FWRule` object that was never added), so such an address was stored in the database and the request then ended in a 500. It now accepts only digits without leading zeros, and the controller trims the `address` parameter.
  - The caller's own address is mapped from IPv4-mapped IPv6 (`::ffff:1.2.3.4`) to IPv4, as `GetConnectedRdpAddresses` already did. Such an address, which a dual-stack listener reports for an IPv4 client, failed the IPv4 check and gave a 500.
  - `RemoveExpiredRDPRules` read the TCP connection table once per expired address (a lazy `IEnumerable` inside `Where`); `GetConnectedRdpAddresses` now returns a `HashSet`.
  - Built with 0 warnings; not run, because a run edits the firewall. Check the Security page as with section 2.
- **IPv6:** the whitelist is IPv4-only (`varchar(15)`, `ValidateIPv4`). `IPAddress.TryParse` plus a wider column would allow IPv6 if the server gets IPv6 clients.
- **Generic `BaseService` idea from the bot** is already in place here as `GenericService<T>`, and the DB layer is already its own library (`DatabaseORM`), so those bot sections don't apply.

## 5. Unfinished frontend features

The backend has endpoints without a frontend yet:
- Register page (`AccountService.Register` exists, no page), reset password page (`ResetPassword`; a wrong key gives 400 and an unknown name 404), and an admin user list (`GetUsers`, `GenerateNewSecretKey`) with a way to approve registrations, which currently needs a manual DB update.
- Category list (`FileDirectory/GetCategories`) for navigation.
- `DirectoryTest` is the file browser in test form: uploads go to a hard-coded `testFolder` (also in `Home`). `Frontend/UI-Test/multimedia-repo-ui/` is a design mock-up for the real page (dark theme, drag-and-drop upload, media player).
- `index.html` references `/img/logo192.png`, which doesn't exist in `public/img` (only `favicon.ico`); see "Former code TODOs" below.

## 6. Findings from the Discord bot's changes (investigated 2026-11-24, partly done)

Discord-Bot-3.0 had 113 commits from 2026-11-13 to 2026-11-24: analyzers with warnings as errors, nullable checking everywhere, line ending and BOM rules, the clock and outside services made replaceable, a test project, and a split of its docs. Its `DatabaseORM` is modeled on this repository's. What follows applies here and was checked against this repository on 2026-11-24. Bot commit hashes are in brackets; the details are in the bot's `CLAUDE.md` and in its `docs/` (`improvement-notes.md`, `known-issues.md`, `decisions.md`).

### Issues present now (all done 2026-11-25; one follow-up left open under the last item)

- **The scaffolded models got no nullable checking (done 2026-11-25).** Fixed as the bot did: the root `.editorconfig` doesn't mark `DatabaseORM/Model/` as generated code and turns off only IDE0005 and IDE0028 there, and CLAUDE.md ("Database changes") has the rule. Checked on a scratch copy: in a model, a `string?` no longer warns and an uninitialized `string` gets CS8618; in the context, now marked as generated code, a `string?` gets CS8669. Both projects still rebuild with 0 warnings. The backend wasn't started, and EF now reads the models' `string` properties as required, which matches the `NOT NULL` columns. What was found: `DatabaseORM/.editorconfig` marked `[/Model/**]` as `generated_code`, which also turns the nullable context off for those files. Checked with a build of a scratch copy: a `string?` property gave warning CS8669, and an uninitialized `string` property gave no CS8618.
  - The next nullable `varchar` column that is scaffolded adds a CS8669 warning for each such property.
  - EF treats every `string` property as optional. With nullable on, the scaffold writes no `.IsRequired()` (`KecskeDatabaseContext.cs` has none) and relies on the annotations instead. A database created with `EnsureCreated`, as tests would do, gets nullable columns.
  - The bot's fix [95c565a]: don't mark `Model/` as generated code, and turn off only IDE0005 and IDE0028 there (what a re-scaffold would undo). In an `Include` path through an optional navigation, write `!` (EF only reads the path). Do it together with the root `.editorconfig` in section 2.
- **Line endings (done 2026-11-25).** Fixed as the bot did: `* text=auto eol=crlf` in `.gitattributes`, `end_of_line = crlf` in the root `.editorconfig`, the 15 files below converted with `unix2dos -q`, and the rule in CLAUDE.md ("Line endings and encoding"). Checked: `git ls-files --eol` shows every tracked text file as CRLF, the mixed files have no doubled CR, the conversion shows only as modified files with an empty diff, and `npm run lint` still reports 52 problems. Edit keeps CRLF in an existing file, also in the lines it adds. What was found: `git ls-files --eol` showed 12 tracked text files as LF in the working copy and 3 as mixed; the other 148 were CRLF.
  - LF: `.gitattributes`, `.gitignore`, `Backend/Constants/RateLimitPolicies.cs`, `Backend/Middleware/SecurityHeadersMiddleware.cs`, `Backend/Program.cs`, `CLAUDE.md`, `DatabaseORM/Repository/GenericRepository.cs`, `DatabaseORM/Tools/Extensions/IConfigurationExtensions.cs`, both files in `Docs/`, `Frontend/src/components/input/InputBase.tsx` and `Frontend/src/components/window/EditWindowBase.tsx`.
  - Mixed: `Backend/HostedServices/FirewallRuleExpirationWatcher.cs`, `Backend/Tools/FirewallTools.cs` and `LICENSE`.
  - The cause, found in the bot: Claude's Write tool and Git Bash `sed -i`, `awk` and redirects write LF, while Visual Studio, EF scaffolding and SSDT write CRLF. `.gitattributes` here is `* text=auto` without `eol`, so each git client's own settings decide the checkout.
  - The bot's fix [6176c49]: `* text=auto eol=crlf` in `.gitattributes` (the repository keeps storing LF) and `end_of_line = crlf` in the root `.editorconfig`, so `dotnet format` fixes every LF line and Prettier and Visual Studio write CRLF. Then run `unix2dos -q` on the files above. Its CLAUDE.md tells Claude to use Edit for existing files and `sed -b` in Git Bash, and to check with `git ls-files --eol`. A change of line endings only shows as modified with an empty diff.
- **BOMs (done 2026-11-25).** Fixed as the bot did, with the `charset` sections in the root `.editorconfig`. They also cover `.pubxml` and `.refactorlog`, which Visual Studio created with a BOM, and the hand-written `Model/*_Extended.cs` partials, which have one unlike the scaffolded models next to them. The 9 files got their BOM with `unix2dos -q -m` (a first-line-only change), and CLAUDE.md ("Line endings and encoding") has the rule and the check command. Checked: the check command reports nothing, every file is still CRLF, and `dotnet format whitespace --folder --verify-no-changes` reported CHARSET for exactly these 9 files before and for none after. What was found: 9 hand-written C# files had no UTF-8 BOM, while the other 69 C#, project, solution and SQL files had one: `Backend/Program.cs`, `Backend/Constants/RateLimitPolicies.cs`, `Backend/Middleware/SecurityHeadersMiddleware.cs`, `Backend/Communication/Internal/ApiException.cs`, the four files in `DatabaseORM/Communication/Exceptions/` and `DatabaseORM/Tools/Extensions/IConfigurationExtensions.cs`.
  - Same cause: Write creates a file without a BOM unless its content starts with U+FEFF.
  - The scaffolded `Model/*.cs` and `KecskeDatabaseContext.cs` have none because EF Core 11 writes none. They should stay that way, so a re-scaffold doesn't change them.
  - The frontend, Markdown and config files have none either. The one exception is `Backend/Properties/PublishProfiles/FolderProfile.pubxml`, which Visual Studio created with a BOM.
  - The bot's rule [483c1fa]: the BOM follows the tool that creates each kind of file. `charset = utf-8-bom` for C#, project, solution, SQL and `.props` files (here also `.pubxml`), and `utf-8` for the scaffolded files and everything else. `dotnet format` enforces it for C#. The bot's CLAUDE.md has a one-line Git Bash check of every tracked file against the rule; its patterns would need this repository's paths.
- **Dates read from the database weren't marked as UTC (done 2026-11-25).** `KecskeDatabaseContext_Extended.cs` now overrides `ConfigureConventions` with a value converter for every `DateTime` property, which marks values read as UTC and writes them as they are. It covers `DateTime?` too. Every `DateTime` column holds UTC (`*OnUtc` columns filled by `GETUTCDATE()` defaults, triggers or `DateTime.UtcNow`), and CLAUDE.md now says new ones must. Checked with a throwaway console app on a temporary LocalDB database: `CreatedOnUtc`, `ModifiedOnUtc` and `LastLoginOnUtc` came back as `Utc` with unchanged values, the JSON ended them in `Z`, and the `ExpiresOnUtc` comparison in `GetExpiredIPAddressesAsync` still worked. What was found: SQL Server returns them with `DateTimeKind.Unspecified`. In the bot this showed reminders one or two hours early on a machine not set to UTC [7546d1a].
  - Here `AccountResource.LastLoginOnUtc`, `CreatedOnUtc` and `ModifiedOnUtc` would be serialized without a `Z`, and the browser's `new Date(...)` reads such a value as local time.
  - Nothing shows them yet; the admin user list in section 5 would.
  - `FileData` and `DirectoryData` are fine: `FileStorageService` fills them with `ToUniversalTime()`.
- **The `Account` entity, with its password hash, left DatabaseORM (done 2026-11-25).** `AccountService.ValidateLoginAsync(username, password)` replaces `FindByUserNameAsync`. It checks the name, the approval and the password, and returns a `LoggedInAccount` with the role names (a new Mapster mapping and a `Map` helper in `GenericService`) or null. `AuthorizationCookieManager` and `ClaimsPrincipalTools.CreateAccountClaimsPricipal` work from that, `PasswordHasherTools` is `internal`, and the backend uses no `DatabaseORM.Model` type any more. Checked in the same LocalDB app: the right password (name trimmed, other case) gives the account with its roles, while an unapproved registration, a wrong password or an unknown name gives null. The backend wasn't started, so the cookie sign-in itself wasn't tried. What was found: `FindByUserNameAsync` returned the EF `Account`, and `AuthorizationCookieManager` checked the password against it in the backend.
  - The bot's rule [d3a5442]: DB services take plain data and return resources only. Its repositories, models and concrete services are `internal`, so callers can only go through the services.
  - **Still open:** making the models and `GenericRepository` `internal` here. The services are public and derive from `GenericService<TEntity>`, so an internal entity makes their base class less accessible than they are (CS0060). It needs public service interfaces with internal implementations, as in the bot, or services that hold the repository instead of deriving from a generic base.

### Linting (adds to section 2, "Analyzers")

The bot reached zero warnings and turned on `TreatWarningsAsErrors` on 2026-11-16. Its files are a template for the plan in section 2:
- **`Directory.Build.props`** (repo root):
  - `AnalysisLevel` `latest-recommended` and `EnforceCodeStyleInBuild`.
  - `GenerateDocumentationFile` with `NoWarn` CS1591: the build reports IDE0005 (unnecessary usings) only with the documentation file on.
  - `TreatWarningsAsErrors`, with `WarningsNotAsErrors` NU1901–NU1904, so a newly published package vulnerability doesn't block unrelated work.
  - `Microsoft.CodeAnalysis.BannedApiAnalyzers` reading a root `BannedSymbols.txt` (warning RS0030).
- **Root `.editorconfig`:** the formatting options that differ from the .NET defaults, every IDE style (`category-Style`) and `category-CodeQuality` rule as a warning, IDE0010/IDE0072 (populate switch) as suggestions, and IDE0045/IDE0046 off: an `if`/`else` that only assigns or returns may stay one, and ternaries are for simple value choices. Every silenced rule has its reason as a comment. **Here, keep IDE0305 off:** `category-Style` as a warning would make it a warning, so every `.Where(...).ToList()` would have to become a spread. The bot suppressed it only in its three app projects' `GlobalSuppressions.cs` (since 2025, "Decreases readability when it mostly suggests it to .ToList() LINQ method calls"), so its tests got 39 of its 42 spreads around LINQ calls. Since 2026-11-25 the bot's `.editorconfig` turns IDE0305 off for every project, the three suppressions are gone, and rewriting the spreads is open work in its `docs/improvement-notes.md`.
- **Silenced rules whose reasons hold here too** (this replaces section 2's "silences ... most culture rules"):
  - CA1304/CA1311: lowercasing differs from the invariant culture only under Turkish, Azerbaijani and Lithuanian. This covers `EncryptionTools`' `ToLower()`.
  - CA1305 with only integer `ToString`/`Parse` excluded. It stays on for `double`, `DateTime` and `string.Format`, where hu-HU differs.
  - CA1716.
- **Rules the bot tried and decided against,** with the reasons in its `docs/decisions.md`: CA2007 (`ConfigureAwait`), CA1031 (catching `Exception`), CA1062 (nullable covers it), CA1307, CA1820, and `Microsoft.VisualStudio.Threading.Analyzers`.
- **Rules it added on top of `latest-recommended`,** worth it here too: CA2000 and CA1063 (disposal), CA1508, CA1052, CA1851 and CA2234. CA2000 would look at the upload streams in `FileStorageService`. CA1063 would have reported `FirewallRuleExpirationWatcher`'s public `Dispose(bool)`, which the `BackgroundService` rewrite removed (section 4). The bot also seals internal classes that nothing derives from (CA1852).
- **Naming needs a decision** before IDE1006 is a warning. Here `_loggers`, `_next` and `_onChangeToken` have a `_` prefix and the other private fields don't, and static readonly fields are PascalCase (`LogMessages`, `DefaultJsonSerializeOption`). The bot's rule: camelCase without a prefix for every private field, static and readonly ones included, and PascalCase for private constants.
- **EF and `StringComparison`:** `DatabaseORM/GlobalSuppressions.cs` here suppresses only CA1862, for all of DatabaseORM. The bot exempts CA1309, CA1310 and CA1862 for its Repository and Service namespaces, because EF translates those lambdas to SQL and can't translate `StringComparison` overloads. Expect CA1309/CA1310 here too.
- **`BannedSymbols.txt` candidate:** `T:System.Console`. `Program.cs` clears the logging providers, so console output goes nowhere; log through `ILogger`.
- **`dotnet format <project> --verify-no-changes`** for each project. It also reports IDE0001 and IDE0002, which the build doesn't. It loads `Backend.csproj` since the `COMReference` is gone (section 2, 2026-11-25). `dotnet format whitespace . --folder` doesn't load projects, so it works for both (used 2026-11-25 for the BOM check; it found 12 WHITESPACE problems in `Backend/` and `DatabaseORM/`, not looked at yet).
- **CLAUDE.md notes about Claude's tools (done 2026-11-25),** in "Line endings and encoding": Write writes LF and no BOM, `unix2dos -q -m` adds both to a new file, and Windows PowerShell 5.1's `Set-Content` and `Add-Content` without `-Encoding` write ANSI (windows-1250 on the dev PC, checked), which corrupts non-ASCII text. The bot's note also names `Out-File`, which in Windows PowerShell 5.1 writes UTF-16 by default, not ANSI.

### Clock and culture

- **The clock** (replaces the `TimeProvider` blocker in section 3). The bot's rule [0cb837f]: if a test would need to know the time to know the right answer (comparisons, expiry, scheduling), the code doesn't read the system clock.
  - Classes created by DI inject `TimeProvider` (`TimeProvider.System`, registered at startup) and read it once per operation.
  - DB services and static helpers take the time from their caller as a parameter, so DatabaseORM has no `TimeProvider` and reads no clock for its logic.
  - A wait that is part of the logic goes through the `TimeProvider`: `Task.Delay(delay, timeProvider)`, or here `new PeriodicTimer(interval, timeProvider)`, which fits the `BackgroundService` rewrite of `FirewallRuleExpirationWatcher` in section 4.
  - Where a time is only recorded (`LastLoginOnUtc`, log entries, log file names), `DateTime.UtcNow` stays.
  - Here (done 2026-11-25; the rule is in CLAUDE.md, "Clock"): `PermittedIpAddressService.AddAsync` takes the expiry and `GetExpiredIPAddressesAsync` the current time from `FirewallApiService`, which injects `TimeProvider`, and the watcher waits on a `PeriodicTimer` with the same `TimeProvider`. `AccountService.UpdateLastLoginAsync` keeps `DateTime.UtcNow`.
- **Culture.** The bot sorted two lists with the default comparer, so their order followed the machine's culture: hu-HU sorts "cs" after "c" [d1f630e]. Nothing here sorts strings in C# today (the queries sort in SQL Server with the collation), so this is a rule for new code: an in-memory sort of names passes its comparer explicitly, and numbers and dates sent to clients don't depend on the server's culture. CA1305 catches most such formatting, but not values in interpolated strings.

### Tests (adds to section 3)

The bot's test project [bdebf0b and later]; its CLAUDE.md "Tests" section has the details.
- **Packages:** `xunit.v3` with `xunit.runner.visualstudio` (an xUnit v3 test project is an `Exe`), NSubstitute, `Microsoft.Extensions.TimeProvider.Testing` (`FakeTimeProvider`) and `Microsoft.NET.Test.Sdk`, with global usings for `Xunit` and `NSubstitute` in the project file.
  - A root `global.json` with `"test": { "runner": "Microsoft.Testing.Platform" }`, which xUnit v3 needs for `dotnet test` on the .NET 10+ SDK.
  - For the API, `Microsoft.AspNetCore.Mvc.Testing` (`WebApplicationFactory<Program>`) would do what the bot's `TestHost` does. This is a suggestion, not from the bot.
- **Former blocker (gone 2026-11-25):** a test project that referenced `Backend.csproj` would have failed in `dotnet test` with MSB4803, like `dotnet build`. The `COMReference` is now a checked-in interop DLL (section 2), so a test project can reference both projects and run in `dotnet test`.
- **Layout:**
  - `Unit/<Project>/` mirrors each project's folders: a test of `Backend/Tools/FileTools.cs` is `Unit/Backend/Tools/FileToolsTests.cs`.
  - `Integration/<theme>/` runs real services together, and `Mocks/` holds the fakes, grouped by what they replace.
  - `Common/Constants/` holds the shared IDs and values, `Common/Builders/` the entities built from them, and `Common/Tools/` the helpers.
  - Test names are `Method_Situation_Outcome`. Namespaces follow the folders, so don't name a theme folder after a type the tests use: the folder's namespace hides the type.
- **DB services, two ways:**
  - Unit tests over substitute repositories. In the bot, `HasRows(...)` (`Mocks/Database/RepositoryFakes.cs`) makes a repository answer from a list of rows by running the service's own predicate on them, and `Fails()` makes every call throw. They can't catch a missing `Include`, and their string comparisons are case-sensitive. Here this needs an `IGenericRepository<T>`, because `GenericRepository<T>` is a concrete class without virtual methods. If the repository becomes internal, the tests need `InternalsVisibleTo` for the test project and for `DynamicProxyGenAssembly2` (NSubstitute's proxies).
  - Integration tests on LocalDB. In the bot, a `LocalDatabase` class fixture gives each test class a database of its own on `(localdb)\MSSQLLocalDB`. The fixture creates it with `EnsureCreated`, seeds the lookup rows from the SSDT post-deployment script, empties every table with `ResetAsync` before each test and drops the database at the end. Here `EnsureCreated` creates no triggers. Its column nullability is right since the models' nullable fix: on 2026-11-25 the script it would run (`GenerateCreateScript`) made every string and binary column `NOT NULL`, as in `Database/Tables`.
  - The bot's LocalDB tips: a killed run leaves its databases behind, so list them with `sqlcmd` and drop them. If `MSSQLLocalDB` doesn't start after a LocalDB upgrade, run `sqllocaldb delete MSSQLLocalDB`, then `sqllocaldb create MSSQLLocalDB`.
- **Cheap tests worth copying:**
  - Every registration can be resolved: build the container with `ValidateOnBuild = true` (`Integration/Container/ServiceRegistrationTests.cs` in the bot).
  - Mapster: compile each resource mapping with `RequireDestinationMemberSource = true`, so a resource member that is neither mapped nor ignored fails the test. Mapster leaves such a member empty without an error. Here `MappingConfiguration.RegisterMappings` configures the global `TypeAdapterConfig`, so the test needs a config of its own or `TypeAdapterConfig.GlobalSettings`.
  - `CultureScope` (`Common/Tools/` in the bot): runs part of a test under hu-HU, to check that the output doesn't depend on the machine.
- **Interfaces only where a test or a second class needs one** [bb5b065]. This applies when `FirewallTools`' COM calls go behind an interface.
- **What not to test:** the bot decided against testing its CLI processes, the real Discord connection, live external APIs and its window (its `docs/decisions.md`). The counterparts here are the real Windows Firewall and IIS.

### Docs and workflow

- **Docs layout, a decision for the owner.** The bot split its notes on 2026-11-24 [ca3bd10]:
  - `improvement-notes.md` holds open work only, and an item is deleted once applied; the git history keeps it.
  - `known-issues.md` lists what is left as it is on purpose.
  - `decisions.md` lists ideas decided against and code facts.
  - Each file starts with "Last brought up to date" and a date.
  - This differs from the personal rule to mark items done, and section 1 here is a record of done work. Choose one way for both repositories, and update the personal rule if the split wins.
- **A README.** This repository has none. The bot's, rewritten on 2026-11-24, covers what the project is, the requirements, the external files, the build, run and test commands, and pointers to CLAUDE.md and the docs. Here it would name what the server needs (IIS with the ASP.NET Core Hosting Bundle, SQL Server, and the rights the backend needs to edit firewall rules), and say that `Build/` is a separate private repository, without its contents.
- **CI/CD** (bot notes section 6, not started there either). The plan there: GitHub Actions on a Windows runner that builds the projects and runs `dotnet format --verify-no-changes`, the BOM check and the tests. Whether the runner image has LocalDB is open. GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine. Here the frontend's `npm run build` and `npm run lint` could run on Linux once the `Services/` / `services/` casing is fixed (section 2). The backend builds with `dotnet build` since 2026-11-25 (section 2); whether it also builds on a Linux runner is untested.
- **`Database/` as an SDK-style SQL project** (bot notes section 5, investigated 2026-11-19). `Database/Database.sqlproj` is in the same original SSDT format as the bot's `MainDB`, so the investigation applies as it is:
  - The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included.
  - Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
  - Revisit when Visual Studio supports them. The conversion steps and the tool details are in the bot's notes.

### What doesn't carry over

- The bot's DB services catch exceptions and return `null` or an enum. The `ServiceException` approach here (section 4) is newer and stays.
- The bot decided against a generic service base with query methods, as was done here (section 4).
- The packages DatabaseORM shares with the bot have the same versions (EF Core 11.0.0, Mapster 10.0.14).

## Former code TODOs

The `TODO` comments were removed from the code on 2026-11-15; this list is now where they are tracked. Don't add new `TODO` comments to the code, add the item here instead.

- **`FileStorageService` cleanup** (`Backend/ApiServices/FileStorageService.cs`): better readability and maintainability, split into more methods, more logging and error handling. Done 2026-11-26, see section 4.
- **`GenericRepository`** (`DatabaseORM/Repository/GenericRepository.cs`), decided 2026-11-26, see section 4:
  - memory caching (https://learn.microsoft.com/en-us/aspnet/core/performance/caching/memory): not for now,
  - pagination for `GetListAsync`: open,
  - concurrency conflict handling (https://learn.microsoft.com/en-us/ef/core/saving/concurrency): open,
  - connection resiliency (https://learn.microsoft.com/en-us/ef/core/miscellaneous/connection-resiliency): done 2026-11-26.
- **Replace the images** (`Frontend/index.html`): the Open Graph image and icons; `logo192.png` is missing (section 5).
- **Frontend input validation** (`Frontend/src/components/input/InputBase.tsx`): email format, password strength, file size before upload (`EnvironmentTools.getFileSizeLimit()`), and length limits (username max 50 characters, file names max 255, a reasonable `maxlength` on every text field). Use HTML5 attributes (`pattern`, `maxlength`, `required`) first, then JavaScript validation that shows errors before submit. Details in `SECURITY_RECOMMENDATIONS.md` sections 3 and 8.
- **Closing edit windows** (`Frontend/src/components/window/EditWindowBase.tsx`): `hasCloseFunctionality` and the close behavior itself are not implemented.
