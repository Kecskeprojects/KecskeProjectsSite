# Improvement notes

Open work, findings and ideas, kept so the work can be picked up later. Last brought up to date 2026-11-30, when the security review (`SECURITY_RECOMMENDATIONS.md`) was merged in: its open items are section 1, its decisions are at the end. An item is removed once it is applied; the git history keeps what was done and how.

## 1. Security

- **Security headers and a CSP for the page (critical; in the `Build` repository, the owner's).** `SecurityHeadersMiddleware` puts five headers on every backend response, but the page itself (`index.html` and the built scripts) comes from IIS with `Build/Deployment/Config-Production/frontend-web.config`, which has only the SPA's rewrite rule (checked 2026-11-30). The page is what another site would frame, so `X-Frame-Options: DENY` matters most there, and a CSP works only on the page, which is why the backend sends none. Add this next to the rewrite rule, with `https://BACKEND-DOMAIN` replaced by the backend's origin (`VITE_BACKEND_URL` without `/api`; it is another origin than the page, so `'self'` doesn't cover it):
  ```xml
  <system.webServer>
  	<httpProtocol>
  		<customHeaders>
  			<add name="Content-Security-Policy" value="default-src 'self'; script-src 'self' cdn.jsdelivr.net; style-src 'self' cdn.jsdelivr.net 'unsafe-inline'; img-src 'self' data: https://BACKEND-DOMAIN; media-src https://BACKEND-DOMAIN; connect-src 'self' https://BACKEND-DOMAIN; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" />
  			<add name="X-Content-Type-Options" value="nosniff" />
  			<add name="X-Frame-Options" value="DENY" />
  			<add name="X-XSS-Protection" value="0" />
  			<add name="Referrer-Policy" value="strict-origin-when-cross-origin" />
  			<add name="Permissions-Policy" value="geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=()" />
  		</customHeaders>
  	</httpProtocol>
  </system.webServer>
  ```
  - The CSP's parts: scripts only from the site and jsDelivr (Bootstrap; `index.html` has no inline script). Styles also `'unsafe-inline'`, because Bootstrap and react-icons set inline `style` attributes; CSS can't run code, so that is a small risk. Images from `data:` and the backend (`File/GetSingle`). `media-src` for the videos `DirectoryTest` plays from the backend, which `default-src 'self'` would block. `connect-src` for the API calls, without which every request fails. No plugins and no injected `<base>`. `frame-ancestors 'none'` is `DENY` in CSP form, and works only as a header, not in a `<meta>` tag.
  - Roll-out: send it as `Content-Security-Policy-Report-Only` first, use every page (log in, the file browser with a video, Security), look for violations in the DevTools console, then rename it to `Content-Security-Policy`. `npm run dev` doesn't use this file.
  - Check on the live site, from any machine (it lists the response headers, IIS's server-wide ones too):
    ```powershell
    (Invoke-WebRequest -Uri "https://www.kecske-projects.hu/" -Method Head -UseBasicParsing).Headers
    ```
- **Password rules (needs a decision first).** `CredentialsData` allows 6–100 characters; the review suggested at least 12 with upper and lower case, a digit and a symbol. `LoginData` derives from `CredentialsData` too (checked 2026-11-30), so stricter rules there would also refuse logins with existing shorter passwords: put them on `RegisterData` and `ResetPasswordData`, where a password is set, as validation attributes (a custom one for the kinds of characters). `[ApiController]` then refuses a bad password before the action runs, and `Program.InvalidModelStateResponse` sends the message, which the frontend shows. The frontend repeats the rules as the password field's `validation` callback in the register and reset windows (section 5). Optional: a strength meter, a list of common passwords, a Have I Been Pwned check.
- **Input validation in the frontend** (a former code TODO in `Frontend/src/components/input/InputBase.tsx`). No form has a `validation` callback yet; a field's callback follows typing since 2026-11-27. Match the backend's limits (`CredentialsData`: user name 1–200 characters, password 6–100 or the new rules; the TODO suggested a 50-character name), file names at most 255, and a reasonable `maxlength` on every text field: HTML5 attributes (`required`, `maxlength`, `pattern`) first, then validation that shows errors before submit. The backend checks anyway; this is for the user. Two of the review's points don't apply as written (2026-11-30): accounts have no e-mail address, and there is no file size limit to check before an upload, because `EnvironmentTools.getFileSizeLimit()` is the chunk size (but see section 4 on the chunks).
- **CORS allows more than the API uses (found 2026-11-30).** `ConfigureCors` allows `DELETE`, which no endpoint has (they are GET, POST and PUT), and the `Authorization` header, which nothing sends (the login is a cookie). Only the frontend's origins are allowed at all, so this is hardening: `WithMethods("GET", "POST", "PUT")` and `WithHeaders("Content-Type")`, with `DELETE` back once a delete endpoint exists (section 4). `CorsTests` doesn't yet check that a preflight asking for another header is refused.
- **Rate limiting, possible additions (not planned).** The limit counts every request per IP, in memory, which is fine for one server. Not there: a log entry for a refused request (`OnRateLimitRejected` only writes the 429), an account lockout or a CAPTCHA after repeated failures, and a cooldown in the login form (only a convenience; the backend's limit is what counts).

## 2. Build, tooling and linting

- **The deploy publishes the Debug build (found 2026-11-30).** `Build/Deployment/backend-deploy.cmd` runs the MSBuild publish without `/p:Configuration=Release`, so it builds and ships Debug: the published `Backend.dll` is byte-identical to the one in `bin/Debug` (`obj/Release/.../PubTmp` is only a folder name the profile picks). Nothing behaves differently, since there is no Debug-only code and the settings follow `Environment`, but the code runs unoptimized. Fix, in the `Build` repository (the owner's): add `/p:Configuration=Release` to that MSBuild line; checked: the publish then ships the Release build.

## 3. Tests

The setup is in CLAUDE.md ("Tests", and the frontend commands). Coverage measured 2026-11-27: backend 93.5% of lines and 89.8% of branches without the generated OpenAPI code, frontend 83.3% and 67.5% (2026-11-30). The React Compiler runs in the component tests again since 2026-11-30, and the report counts its memo checks as branches: without it the frontend is at 84.2% and 84.5%. To compare with older numbers, or to measure without the compiler (vite.config.ts would leave it out when coverage runs), decide which number the report should show.
- **Unused members** found by the coverage report (2026-11-27, still unused 2026-11-30); delete or use them:
  - Frontend: `BaseService.Put` and `Delete`, and `RoleEnum.ts`.
  - Backend: `AddFileLogger(Action<FileLoggerConfiguration>)` and the `GenericResponse<T>(string, bool)` constructor.
  - DatabaseORM: `GenericRepository`'s `AddAsync(ICollection)`, `RemoveAsync(TEntity)`, `RemoveAsync(predicate)` and `UpdateAsync(ICollection)`, and `MapperUtilities`' `IEnumerable` and array `Map` overloads. The repository ones may be worth keeping for pagination (section 4).
- **`AdjustableTimeProvider`** (`Tests/Common/Tools/`, the hand-moved clock of the cookie tests) could be replaced by `FakeTimeProvider`, which the firewall watcher's tests use: it does the same and moves timers too.
- **`Home` and `DirectoryTest`** have no tests, because both are test pages that will be rebuilt (section 5); test them then. `FirewallRuleService` and `RdpConnectionService` stay untested on purpose: they only call into Windows, and running them edits the firewall.

## 4. Backend

- **Leftover partial uploads (found 2026-11-25).** A hidden `<name>.partial` file whose upload is never restarted stays until the same name is uploaded again. A cleanup of old `.partial` files, or a delete endpoint, would remove them.
- **Upload requests are most likely too big for the live server (found 2026-11-30, untested there).** The production `.env` sets `VITE_MAX_FILE_UPLOAD_SIZE_IN_GB` to 0.5, so a file up to 0.5 GB goes in one request and a bigger one in requests of 0.5 GB. By default ASP.NET Core refuses a request body over 30,000,000 bytes (about 28.6 MB; `MaxRequestBodySize`), and so does IIS's request filtering (`maxAllowedContentLength`); nothing in the code raises the first (`Upload` has no `[RequestSizeLimit]`), and `backend-web.config` doesn't raise the second. So every upload over about 28.6 MB should fail. The development chunk (0.02 GB, about 21.5 MB) stays under the limit, so it works locally. Fix: a chunk size under the limit in `.env.production` (the `Build` repository; smaller chunks also mean less to send again after a failed one), or raise both limits for the upload (`[RequestSizeLimit]` on `Upload`, and `maxAllowedContentLength` in `backend-web.config`). Check on the server: upload a 50 MB file on the live site's test page and see whether it arrives.
- **Pagination for `GetListAsync`** (a former code TODO in `DatabaseORM/Repository/GenericRepository.cs`; wanted, decided 2026-11-26): not implemented yet.
- **Concurrency** (a former code TODO in `GenericRepository.cs`, https://learn.microsoft.com/en-us/ef/core/saving/concurrency; worth doing, decided 2026-11-26):
  - Whitelisting and the expiry run go one at a time through a static `SemaphoreSlim` in `FirewallApiService`, which covers one process. During an IIS overlapped recycle the old and the new worker process run side by side for a moment, so a whitelisting in one could meet an expiry run in the other. "Disable Overlapped Recycle" on the app pool would close it, at the cost of a short pause in requests during a recycle. (`UQ_PermittedIpAddress_IpAddress` already stops two rows for one address across processes, once it is published.)
  - Account updates (login time, secret key, password reset) change different columns, and EF writes only the changed ones, so they don't overwrite each other. Two secret-key requests at once leave only the last key valid. The tool here is a `rowversion` column (scaffolded as a concurrency token), with `DbUpdateConcurrencyException` mapped to `ConflictException` (409). Not started.
- **Internal models and repository** (the bot's rule, 2026-11-25): DB services take plain data and return resources only, and the bot makes its repositories, models and concrete services `internal`, so callers can only go through the services. Here the services are public and derive from `GenericService<TEntity>`, so an internal entity makes their base class less accessible than they are (CS0060). It needs public service interfaces with internal implementations, as in the bot, or services that hold the repository instead of deriving from a generic base. If the repository becomes internal, the tests need `InternalsVisibleTo` for the test project and for `DynamicProxyGenAssembly2` (NSubstitute's proxies).
- **IPv6:** the whitelist is IPv4-only (`varchar(15)`, `StringTools.ValidateIPv4`). `IPAddress.TryParse` plus a wider column would allow IPv6 if the server gets IPv6 clients.

## 5. Unfinished frontend features

- **Pages for endpoints that have none:** a register page (`AccountService.Register` exists), a reset password page (`ResetPassword`; a wrong key gives 400 and an unknown name 404), and an admin user list (`GetUsers`, `GenerateNewSecretKey`) with a way to approve registrations, which currently needs a manual DB update. A category list (`FileDirectory/GetCategories`) for navigation.
- **The file browser:** `DirectoryTest` is the file browser in test form, and uploads go to a hard-coded `testFolder` (also in `Home`). Neither page shows `Upload`'s result, and a failed chunk isn't retried. `Frontend/UI-Test/multimedia-repo-ui/` is a design mock-up for the real page (dark theme, drag-and-drop upload, media player).
- **Closing edit windows** (a former code TODO in `Frontend/src/components/window/EditWindowBase.tsx`): `hasCloseFunctionality` and the close behavior itself are not implemented.
- **Replace the images** (a former code TODO in `Frontend/index.html`): the Open Graph image and the icons (`public/img/logo192.png`, `logo512.png`) are still Create React App's default React logo.

## 6. Docs

- **A README.** This repository has none. The bot's covers what the project is, the requirements, the external files, the build, run and test commands, and pointers to CLAUDE.md and the docs. Here it would name what the server needs (IIS with the ASP.NET Core Hosting Bundle, SQL Server, and the rights the backend needs to edit firewall rules), and say that `Build/` is a separate private repository, without its contents.

## 7. CI/CD

There is none (no `.github/workflows/`). The plan from the Discord bot (not started there either): GitHub Actions on a Windows runner that builds the projects (warnings are errors since 2026-11-30, so the build alone checks the analyzers) and runs `dotnet format --verify-no-changes`, the BOM check and the tests.
- Open: whether the runner image has LocalDB, which the `Integration/Database` tests need. GitHub advises against self-hosted runners for public repositories, because a pull request from a fork could run code on the machine.
- The frontend's `npm run build` (type check, lint with zero warnings, bundle; since 2026-11-30) and `npm test` could run on Linux: git tracks one `services/` folder since 2026-11-30 (it had a `Services/` too, which a case-sensitive file system would have kept apart). The backend builds with `dotnet build`, the solution doesn't (the SSDT project, section 8); whether the backend builds on a Linux runner is untested.
- The deploy script in `Build/` could switch from VS MSBuild to `dotnet publish`, but it works as it is. A publish in CI would have caught the publish profile that targeted `net10.0` for two weeks after the move to `net11.0` (fixed 2026-11-30).

## 8. `Database/` as an SDK-style SQL project

Investigated in the bot 2026-11-19; `Database.sqlproj` is in the same original SSDT format.
- The `Microsoft.Build.Sql` SDK lets `dotnet build` make the dacpac, for CI and for test databases with the real schema, triggers included, and lets `dotnet build` build the whole solution (now MSB4278).
- Visual Studio 2026 can't open SDK-style SQL projects. SSMS 22.4 and later can, through the Database DevOps workload (preview, no table designer), and so can VS Code's SQL Database Projects extension.
- Revisit when Visual Studio supports them. The conversion steps and the tool details are in the bot's notes.

## Left as they are (owner's decisions)

- **CSRF: `SameSite=Strict` is the protection (2026-11-30).** The login cookie is `SameSite=Strict` in production (`Program.ConfigureCookieAuthentication`; the pipeline tests check it), so a browser never sends it with a request another site starts, which is what a CSRF attack needs. The page and the backend are on one site (subdomains of one domain count as the same site), or the login itself wouldn't work under `Strict`. Development uses `SameSite=None`, so a local frontend on another port can log in; that only affects the developer's own browser. No double-submit token, and not `[ValidateAntiForgeryToken]`, which is made for MVC forms. Reopen this if the backend ever has to accept requests from another site.
- **Bootstrap stays on jsDelivr, with SRI (2026-11-30).** The `integrity` hashes make the browser refuse a changed file, so a compromised CDN could leave the page without Bootstrap but couldn't run its own code there, and the CSP (section 1) will allow scripts only from the site and jsDelivr. Bundling Bootstrap from npm would remove the dependency; revisit if the CDN has a security incident or the site starts handling sensitive data.
- **No sanitizer for messages from the backend (checked 2026-11-30).** `Notification` renders messages as JSX text, which React escapes, nothing in `Frontend/src/` uses `innerHTML`, `dangerouslySetInnerHTML` or `insertAdjacentHTML`, and the backend sends only messages written for the user (`ErrorLoggingFilterAttribute`). A pattern-based sanitizer would be the weaker defense: escaping covers every case, a pattern list only the ones it names.

- **Logout only deletes the browser's cookie (2026-11-27).** The cookie is self-contained, so a copy taken before the logout stays valid: the login lasts `AuthenticationConstants.LoginLifetime` (5 days) and slides, so a copy that keeps being used never expires, and an unused one ends 2.5 to 5 days after its last request. Without "Remember me" it is a browser-session cookie, which the owner's browser drops on closing, but a copy doesn't care either way. Ways to revoke it, if that changes:
  - An in-memory session store (`CookieAuthenticationOptions.SessionStore`, an `ITicketStore` over `IMemoryCache`): the cookie holds only a session key, and logout removes the session. No schema change, but every app pool recycle and deploy logs everyone out.
  - A database column on `Account` (for example `SessionsValidFromUtc`), set at logout and checked in `OnValidatePrincipal` against the cookie's issue time: survives restarts, and a logout ends the account's sessions on every device. Needs the column published and re-scaffolded first, and a query per request (or a short cache).
  - An in-memory list of logged-out sessions until their expiry: a restart forgets the list, so a copied cookie works again after one.
- **Analyzer rules that stay off, as in the Discord bot** (reasons in its `docs/decisions.md`; 2026-11-30): CA2007 (`ConfigureAwait`), CA1031 (catching `Exception`), CA1062 (nullable covers it), CA1307, CA1820, and `Microsoft.VisualStudio.Threading.Analyzers`.
- **No memory caching in `GenericRepository`** (a former code TODO in `GenericRepository.cs`, https://learn.microsoft.com/en-us/aspnet/core/performance/caching/memory; decided 2026-11-26): the tables hold a handful of rows, and clearing the cache when roles or approvals change would take more code than the queries it saves. Reconsider when the database grows.
- **`FileStorageService` stays one class (2026-11-26):** `FileController` derives from `ApiControllerBase<FileStorageService>`, which takes one service, so a split into path resolution, listing and upload would also split or work around the controller's base class.
