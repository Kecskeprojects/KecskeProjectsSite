# Improvement notes

Open work, kept so it can be picked up later. Items are removed once they are applied; the git history has the earlier work. Known issues left as they are are in `known-issues.md`, and decisions and code facts in `decisions.md`. Last brought up to date 2026-12-20.

## 1. Security (from the review of 2026-11-30)

- **Turn the CSP on, after the next deploy (2026-12-01).** `frontend-web.config` (the `Build` repository) gives the page the security headers and the CSP, the CSP still as `Content-Security-Policy-Report-Only`, so the browser only reports what it would block. After the deploy, use every page on the live site (log in, register, reset a password, a folder with an upload and a download, Security) with the DevTools console open; with no CSP messages there but the video player's (its font from Google, which the CSP is to stop, and those of *In a hidden tab* in section 2), rename the header to `Content-Security-Policy` and deploy again. Since 2026-12-23 it allows only the page's own address, and what the video player needs. Checked locally that day with the policy enforced: a folder and the viewer, with pictures, videos and sounds. The live headers, from any machine:
  ```powershell
  (Invoke-WebRequest -Uri "https://www.kecske-projects.hu/" -Method Head -UseBasicParsing).Headers
  ```
- **Password rules (needs a decision first).** `CredentialsData` allows 6–100 characters; the review suggested at least 12 with upper and lower case, a digit and a symbol. `LoginData` derives from `CredentialsData` too (checked 2026-11-30), so stricter rules there would also refuse logins with existing shorter passwords: put them on `RegisterData` and `ResetPasswordData`, where a password is set, as validation attributes (a custom one for the kinds of characters). `[ApiController]` then refuses a bad password before the action runs, and `Program.InvalidModelStateResponse` sends the message, which the frontend shows. The frontend repeats the rules in the register and reset windows: the shortest length in `Constants.MinPasswordLength`, the rest as the password field's `validation` callback. Optional: a strength meter, a list of common passwords, a Have I Been Pwned check.
- **Input validation in the frontend** (a former code TODO in `Frontend/src/components/input/InputBase.tsx`). No form has a `validation` callback yet; a field's callback follows typing since 2026-11-27. Match the backend's limits (`CredentialsData`: user name 1–200 characters, password 6–100 or the new rules; the TODO suggested a 50-character name), file names at most 255, and a reasonable `maxlength` on every text field: HTML5 attributes (`required`, `maxlength`, `pattern`) first, then validation that shows errors before submit. The login, register and reset windows have the HTML5 attributes since 2026-12-19 (the lengths are in `Constants.ts`). The backend checks anyway; this is for the user. Two of the review's points don't apply as written (2026-11-30): accounts have no e-mail address, and there is no file size limit to check before an upload: a file goes in chunks of `EnvironmentTools.getFileSizeLimit()`, each under the backend's request limit.

## 2. The Lobby redesign (planned with the owner 2026-12-17)

The React frontend is to be rebuilt in the look of the v3 *Lobby* mockup (`Frontend/UI-Test/v3/lobby/`, chosen 2026-12-13). `Frontend/UI-Test/v3/README.md` has the design brief, the compatibility requirement (iPhone from iOS 17, Android and Windows, in Chrome and Firefox) and *Carrying it to React* (CSS layout, components, fonts, themes). This section is the implementation plan; the alternatives turned down on the way are in `decisions.md` (*The redesign*).

Work page by page: each step brings a page together with the backend endpoints it needs and their tests. Every step ends with `npm run build`, `npm test` and `dotnet test` passing, leaves the site deployable, and is a commit of its own. Remove a step from here once it is done. Schema changes stop at the `Database/` scripts: the owner publishes them and re-scaffolds, and `KecskeDatabaseContextScaffoldTests` fails until then.

### Where the React app differs from the mockup

- **No pages and no pager.** A list is one long page, which draws what is near the screen (*Decisions*).
- **The banner** of a file directory keeps its gradient, crumbs, name, item count and *Upload*, but not the blurred picture behind them.
- **People** is called *User accounts*, in the sidebar and in the route.
- **Whitelist** becomes *Firewall*, with two tabs: the whitelist and a blocklist.
- **The order and the layout** of a list are kept on the device, not in the address. The order can also be reversed.
- **Categories** are the first-level file directories with a row (*Decisions*), and a page to manage the rows is added (mocked up first, its title on the screen included).
- **The viewer** plays video and audio through a player library with its own controls, and *Up next* lists the next 20 files, not the whole folder.
- *Design notes* isn't ported.

### Routes

- `/login`, `/register`, `/reset-password`.
- `/files/*`: `/files` is *Categories*, and `/` redirects there.
- Admin only: `/user-accounts`, `/firewall/whitelist`, `/firewall/blocklist`, `/file-directories`.
- `/profile?section=account|security|appearance`.
- IIS must send these paths to `index.html` (a rewrite in `frontend-web.config`, in `Build`): check that a deep link such as `/user-accounts` opens.

### Decisions

**File directories and their rows.** The base file directory will be a whole drive, with much that has nothing to do with the site.
- A `FileDirectory` row holds a `Path` relative to the base file directory (`/` separators) and its roles through `FileDirectoryRole`. Its own name on the disk is shown.
- On the first level, only what has a row is visible: those are the categories. A row without roles is open to every logged-in user.
- A deeper file directory may have a row too. Rows narrow access: an account must pass every row on the path. Without a row, it is as open as the one it is in.
- Admin sees everything under a row, whatever its roles.
- Rows are keyed by path, so renaming a restricted folder by hand lifts its restriction. The page for them lists the rows whose folder is gone, to point them at the new name or delete them.
- Roles stay database rows: only *Admin* is in code (`RoleEnum.ts`, `RoleConstants`). There is no roles page; the pages offer the roles that exist.

**Lists are sent whole, and drawn while scrolling** (built, `CLAUDE.md` describes it, `decisions.md` has the reasons). What later steps still need:
- The lists of accounts, addresses and file directory rows are a `List` too: their data types implement `IListItem`.
- Whether the accounts come whole, as `GetUsers` sends them now, or in parts is decided in step 10. Parts need offsets in `GenericRepository`, the items and the total. This replaces the former "Pagination for `GetListAsync`" item (a former code TODO in `DatabaseORM/Repository/GenericRepository.cs`, wanted since 2026-11-26).

**Thumbnails and media facts come from ffmpeg.**
- ffmpeg and ffprobe run from a folder named by a new config key. The owner puts them there, on the server and on the dev PC; they aren't bundled with the app. Source: https://www.gyan.dev/ffmpeg/builds/ (`ffmpeg-release-essentials.zip`, 9.1 of 2026-11-20, with a `.sha256` next to it). It is the Windows build page ffmpeg.org links to, and the Discord bot's 6.1 came from there.
- ffmpeg makes the thumbnails of videos and images, in one size (rows, cards, *Up next*). ffprobe gives the video lengths, photo sizes and tracks.
- Both sit behind an interface in `SystemServices/`, so tests never start a process. Building the arguments and reading ffprobe's JSON are static methods with tests.
- Thumbnails are cached in one hidden `.thumbnails` folder at the root of the base file directory. It has no row, so it is never listed or served. It has the same folders as the base file directory, with each thumbnail named after its file (`a.mp4.jpg`).
- They are made when they are first asked for (the page only asks for those near the screen), with a cap on how many ffmpeg processes run at once. Until a thumbnail is ready, the frontend shows the type tile. A category keeps its letter tile (`decisions.md`). The entries of files that are gone stay (`decisions.md`).
- Timed 2026-12-21 on the dev PC with ffmpeg 9.1: ffprobe takes 50–90 ms, a thumbnail 60–400 ms and 6–17 KB (a 1080p H.264 film of 5 GB, a 12 MP photo, a made-up 4K HEVC video).

**The player: Movi Player's ready-made element** (built 2026-12-23; https://moviplayer.com/docs/, Apache-2.0, one author). Tried in headless Chrome on the dev PC with the CSP enforced: MP4 (also a film of 5 GB), MKV with several tracks, 10-bit HEVC, FLAC and MP3. Nobody has listened to the sound yet, and no phone or Firefox was tried.
- **In a hidden tab** it starts a worker from a `blob:`, which the CSP refuses, and it does without. The device test should show whether sound goes on well enough there. With several films playing at once, Chrome also reports a picture from a `data:` address (`connect-src`); they played on.
- **On an iPhone** fullscreen only fills the browser's window, with its bars: Safari lets nothing but `<video>` do more there, and Movi draws on a canvas (its issue #24).
- **Other files:** images use `<img>`, falling back to the type tile where the browser can't show the format (HEIC outside Safari). Text shows its first part. Anything else shows the type tile and *Download*. (Built 2026-12-22.)

**Accounts.**
- `RegistrationStatus` replaces `IsRegistrationApproved`: 0 waiting, 1 approved, 2 rejected, so the old column's 0 and 1 keep their meaning.
- Registration stores the address it came from (`RegistrationIpAddress`), in a column wide enough for IPv6. The IPv4-mapping code in `SecurityController.AddAddressToRule` moves into a shared tool.
- A declined registration isn't deleted. *Reject* keeps the account as Rejected; *Reject and block* also blocks its registration address.

**The blocklist.**
- It is a Windows Firewall rule that blocks all inbound traffic from its addresses, through the same COM code as the whitelist (`FirewallRuleService`, `FirewallTools`).
- The rule is created on the first block and deleted when its last address is removed. An empty address list would mean *any address* and block everyone.
- Blocks don't expire: they are against malicious registrations, which in the owner's experience mostly come from Asia. An admin removes a block on the Firewall page, and can add addresses there by hand.
- Blocking the caller's own current address is refused, because it would cut the admin off from the site and from RDP.
- The `BlockedIpAddress` table holds the address (unique), who blocked it, when, and the rejected account it came from, if any. The change runs inside the static `SemaphoreSlim` in `FirewallApiService`, like the whitelist's.
- Running the backend locally edits this PC's firewall, as the whitelist already does.

**Smaller points.**
- The theme is kept per device in `localStorage` and applied at the top of `main.tsx`; the CSP forbids inline scripts. The rail's folded state is kept in `localStorage` too.
- The two Firewall tabs share one page component. The whitelist adds the countdown, the caller's address and "still connected"; the blocklist adds a link to the rejected account.
- Removing an entry (an address, a file directory's row) is a `DELETE` request: `BaseService.Delete` was kept for it, and `ConfigureCors` needs the method back.
- A new secret key's button is disabled while its request runs (the double-click case in `known-issues.md`).
- New admin actions in `AccountController` opt out of its rate limit with `[DisableRateLimiting]`; a password change keeps it.

### Preparation

What a step needs before it starts.

- **Offsets for SQL lists** in `GenericRepository`, the items and the total (before step 10, if the accounts are to come in parts).
- **The page for the file directories' rows in the Lobby mockup** (before step 11). The folders of the drive (shared, restricted or missing, marked) beside the selected one's details (roles, share or unshare, point a missing row at a new name), laid out like *People*.
- **Bring `Frontend/UI-Test/v3/README.md` up to date** (any time) with *Where the React app differs from the mockup*. Its list of endpoints the backend lacks is partly out of date: `GetUsers` already returns the registration date and the last sign-in, and `AddAddressToRule` takes any address.

### Steps

Components, helpers and test fakes come with the first step that uses them, so nothing is built before a page shows it. The steps add the page files to `src/css/`, and put what several pages use in `components.css`. `Security.css` goes with the old Security page (step 9).

6. **Thumbnails and media facts** (built 2026-12-21). What is left:
   - Try real phone photos; only made-up ones were tried (2026-12-21). A portrait JPEG should show its size upright: ffprobe gives a photo's rotation on its first frame, which `FfprobeTools` reads. An iPhone's HEIC is stored as tiles, which ffprobe 7.1 and later may list as streams of their own, so its size could come out as one tile's (512 × 512). The whole picture's size would then be in `-show_stream_groups`.
   - On the server, time the first listing of a large folder after a restart: it reads a small `.json` per video or picture from `.thumbnails`. If that disk makes it slow, the facts could go in one file per file directory.
7. **Viewer.** It shows pictures and texts since 2026-12-22, and plays video and audio since 2026-12-23. What is left:
   - The device test on real files: several audio and subtitle tracks, styled subtitles with fonts inside, HEVC, a large file. On Windows in Chrome and Firefox, an iPhone and an Android phone, with the CSP enforced.
8. **Uploads** (built 2026-12-23, tried in Chrome on the dev PC against a stand-in for the backend). What is left:
   - The device test: upload several files at once, one of them over 100 MB, in Chrome and Firefox on Windows, on an iPhone and on an Android phone. Drag files from the Explorer over a folder's page and out of the window again: the sign has to go. Drag a picture of the page itself: the sign must not come. On a phone, lock the screen during an upload and see whether it goes on afterwards.
9. **Firewall page.**
   - Backend: list the whitelist (who added each address, time left, still connected) and the caller's own address, remove a whitelisted address (it may reuse the expiry path), and add, list and remove blocked addresses with the block rule.
   - Frontend: the two tabs.
10. **User accounts.**
    - Backend: registration stores its address (accounts from before have none, so *Reject and block* isn't offered for them), list the roles, approve with roles, reject, reject and block, set roles, the waiting count (the sidebar's dot), and the accounts with the Waiting, Approved, Rejected and Admins filters.
    - Frontend: the list and the selected account's details side by side, status tags, role toggles, and a new secret key shown once (`SecretKey`). The mockup's `.role-toggle` hides its checkbox with `display: none`, which takes it out of the keyboard's reach: hide it visually instead, as `.toggle` in `components.css` does.
11. **The page for the file directories' rows, as mocked up.**
    - Backend: list the drive's folders with their rows, share and unshare one on the first level, restrict a deeper one, set roles, and point a missing row at a new path or delete it.
12. **Profile.**
    - Backend: the account's own details (created, last sign-in), a password change (current and new password), and a new secret key for oneself.
    - Frontend: *Account*, *Security* and *Appearance* (the theme cards), and the sidebar's avatar becomes the link to it.

Closing edit windows (a former code TODO in `Frontend/src/components/window/EditWindowBase.tsx`) comes with the first edit window shown in a dialog: `hasCloseFunctionality` and the close behavior itself are not implemented.

### Making it simpler, before step 9 (decided with the owner 2026-12-23)

Five reviews looked for overengineering and for departures from the owner's own code of September. What follows was agreed; what stays as it is, is in `decisions.md`. A step is about 100 changed lines of code, tests and Markdown files not counted, with a commit offered after each.

- **1. Tests.** Take out those that repeat others or test the framework (about 1,200 lines): `FileStorageServiceTests` against the tools' tests, the DB services' unit tests that the LocalDB ones cover, the middleware's and cookie events' that the pipeline ones cover, and in the frontend the window descriptions', the input types' and `AccountService`'s. Share the helpers copied between the C# files (`WaitUntilAsync`, `ValueAfter`, the login request).
- **2. Thumbnails.** One lock in `ThumbnailService` in place of the queue of jobs, so a job nobody waits for never starts. A video's width and height go, with what `FfprobeTools` does only for them.
- **3. Upload chunks without the form.** The request's body is the chunk, with the file's name in the query as `GetSingle` has it. `BaseService.Post` takes a `Blob` too, and its `signal` moves to the end.
- **4. Around the uploads.** Abandoned partial files are deleted when an upload starts, without a background service. The checks for more bytes than stated and for a name taken during the last chunk go, and so does the wording of what has the name.
- **5. The file logger.** .NET's own filter in place of `MinLogLevel` and `EventId` (`Logging:FileLogger:LogLevel:Default`, which the live settings then need), and no count of the lost entries; the three tries stay.
- **6. CORS and the firewall.** CORS goes, with `FrontendDomains`: login, lists, uploads and `PUT` worked without it through the dev server, in Chrome and Firefox (tried 2026-12-23, also with the strict cookie of production). `RdpConnectionService` joins `FirewallRuleService`, and the expiry is no longer checked a second time inside the lock.
- **7. Small things in the backend.** One check of a file name in place of two (tried on 26 names), plain sets in place of `[with(...)]`, `RegistrationStatusEnum`, the stale lines of `.editorconfig`, and every log message as `$"..."`, with `ex` for a caught error.
- **8. Names in the backend.** A verb first (`CreateNoAccessException`, `GetThumbnailArguments`), and three names for the three `GetFileDirectories`.
- **9 and 10. The backend's comments:** one line, and only where the reason isn't in the code. They were 3% of the lines in September and are 13%.
- **11. Small things in the frontend.** `RoleEnum.Admin` in `App`, unused CSS variables, the `preconnect` tags, `StorageTools`' guard, the `Math.max` of the progress bars, one effect in `Notification` with the same behavior, the router's own decoding in `FileRouteTools`, and one request where the page and the sidebar ask for the same file directories.
- **12. File input, viewer, player.** `InputBase` hands over the picked files, and the upload dialog uses it, behaving as now. The viewer is dark through the CSS alone. Movi's right-click menu in one line, if a try shows that it works.
- **13. Lists.** An item's display as plain properties in place of `getRow` and `getCard`, and yes or no in place of `LayoutEnum` and `SortDirectionEnum`.
- **14. Names and places in the frontend.** CSS classes named after their components, `Thumb` out of `components/list/`, `ThemeDot` into `ThemeMenu`.
- **15. `props`** in every component, not unpacked in the signature.
- **16 and 17. The frontend's comments,** as in the backend: about 8 lines in September, 320 now.
- **18. Prettier** over `src/` at 80 characters, as the code was in September, and in the lint step.
- **19. The constants** (*Minor improvements*).

### After the work

- **Remove what is left of the old code:** the old `Security` page with its test, and `Security.css`.
- **Docs:**
  - rewrite the frontend part of `CLAUDE.md` (pages, CSS files, themes, stores, hooks, the player), keeping it under 300 lines
  - move what this section decided into `decisions.md` and remove what is done here
  - mark the v3 README as ported.
- **The CSP (section 1):** after the deploy, open every page on the live site with the console open, including those behind the login, then enforce it. With it enforced, take out `MediaPlayer`'s marker against Movi's request for a font from Google, and its test: the CSP then stops that request by itself (the owner, 2026-12-23).
- **What the live server must have.** Each step that brings one of these gives the check to run on the server:
  - the schema of 2026-12-20 (file directories, account status, blocklist), published together with the backend that uses it:
    - Make a backup first. The refactor log renames the old columns, so the rows with their roles and the approvals are kept (tried 2026-12-20 on a LocalDB database with the old schema).
    - `DisplayName` is dropped, so with *Block incremental deployment if data loss might occur* on, the publish stops before changing anything while there are `FileDirectory` rows. Turn it off, or take that check out of the generated script.
    - Check: log in as an admin, and every category is in the sidebar, now under its folder's own name. One that is missing has no folder with the name in its row's `Path`.
  - deep links reach `index.html`, also for a folder with `img` or `api` in its name (the rule was changed and tried on IIS Express 2026-12-19, not on the server yet)
  - the backend answers at the site's own address, with `www` and without: the frontend calls `/api` there since 2026-12-23. Check: `https://kecske-projects.hu/api/Account/GetLoggedInAccount` and the same with `www.` both answer with JSON in a browser, not with the site's page.
  - one login counts at both addresses (`CookieDomain` in the backend's settings since 2026-12-23). The cookie has a new name, so everybody logs in once more after the deploy. Check: log in at `https://www.kecske-projects.hu`, then open `https://kecske-projects.hu`: you are logged in there too, and after a logout at one, a reload of the other asks for the login.
  - `.wasm` is served as `application/wasm`; `frontend-web.config` sets it since 2026-12-23. Check: open a video with the DevTools' Network tab open, and look at the `Content-Type` of `movi-….wasm`.
  - `.wasm` is compressed, which saves 3.4 MB at the first video. The server compresses scripts and texts, but not `.wasm` (its list as the owner sent it, 2026-12-23). This adds it, tried on a copy of a configuration with the same list, not on the server yet; run a second time, it only gives an error: `& "$env:windir\System32\inetsrv\appcmd.exe" set config -section:system.webServer/httpCompression "/+staticTypes.[mimeType='application/wasm',enabled='True']" /commit:apphost`. IIS makes the compressed copy once a file is asked for twice within ten seconds, so check the third answer for `Content-Encoding: gzip`.
  - ffmpeg and ffprobe run from the configured folder (`D:\Utilities\ffmpeg`, holding the two files themselves, not a `bin` folder below) under the app pool's identity
  - the app pool can write `.thumbnails` and `.uploads` at the root of the base file directory
  - after a recycle of the app pool, the backend starts without a visitor. The IIS settings for it are made (2026-12-22), but it needs the site's `web.config` of the next deploy: with the one before, the HTTPS redirect may catch the preload request. IIS Express can't preload, so only the server shows it. Check: recycle it, open no page, and see whether "started successfully" was logged at that time: `Get-WinEvent -MaxEvents 3 -FilterHashtable @{LogName='Application'; ProviderName='IIS*AspNetCore Module V2'; Id=1032}`. (That the pool's process runs proves nothing: `AlwaysRunning` starts it with or without the backend.)
  - no hidden `.partial` files are left in the categories from before 2026-12-22, when unfinished uploads moved to `.uploads`: the cleanup no longer looks there, so delete them by hand
  - the block rule exists only while it holds addresses.
- **Real devices:** an iPhone, an Android phone and Windows, in Chrome and Firefox, and `fonts.html` on each. In a long list, scroll fast and check that the rows keep up.
- **Replace the images** (a former code TODO in `Frontend/index.html`): the Open Graph image and the icons (`public/img/logo192.png`, `logo512.png`) are still Create React App's default React logo. `theme-color` could follow the theme.
- **A coverage run**, updating the numbers in `decisions.md` if they changed.
- **Later:** Movi can go on where a film was left (its `resume` attribute, kept on the device), a name filter inside `List` (the owner, 2026-12-20: useful, and for now in the frontend only), compressing the backend's answers (the server has no types for that, `dynamicTypes` is empty, so the list of 5,000 files goes out as 936 KB instead of 180), and the Console look as an easter egg (v4, `Frontend/UI-Test/v3/README.md`).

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

## 5. What .NET 11 can still bring (investigated 2026-12-08, not started)

The move to `net11.0` needed no code changes beyond the publish profile, and most of .NET 11's gains (the JIT, the GC, EF's query work) come without any. These three need a step of their own. What .NET 11 has that doesn't apply here, and its new CSRF check, are in `decisions.md`.

**Check the live SQL Server first.** EF Core 11's `UseSqlServer` assumes SQL Server 2022 (compatibility level 160; EF Core 10 assumed 150), and with it writes SQL that an older server, or a database at a lower level, rejects, such as `LEAST`/`GREATEST` for `Math.Min`/`Math.Max`. The tests can't catch this, because the dev PC's LocalDB is 17.0 (SQL Server 2025). `DatabaseORM` has no `Math.Min`/`Math.Max`, so probably nothing changes. On the server (adjust the instance name):
```powershell
sqlcmd -S . -E -Q "SELECT SERVERPROPERTY('ProductVersion') AS version; SELECT name, compatibility_level FROM sys.databases WHERE database_id > 4"
```
A version of 16 or higher with the site's database at level 160 or higher needs nothing. Otherwise add `.UseCompatibilityLevel(150)` (or the database's level) next to `EnableRetryOnFailure` in `DatabaseORM/DatabaseStartup.cs`. ([EF Core 11 breaking changes](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-11.0/breaking-changes))

**OpenAPI 3.2 is the default now.** `AddOpenApi()` writes an OpenAPI 3.2 document since ASP.NET Core 11 (3.1 before), so the document Swagger UI shows in development (`/openapi/v1.json`) changed with the upgrade. Nothing else reads it (the frontend has no generated client). At the next development run, check that Swagger UI (`Swashbuckle.AspNetCore.SwaggerUI` 11.0.1) still shows the endpoints. If it doesn't, stay on 3.1 with `services.AddOpenApi(options => options.OpenApiVersion = OpenApiSpecVersion.OpenApi3_1)` in `Program.cs` (`Microsoft.OpenApi`). ([the breaking change](https://learn.microsoft.com/en-us/aspnet/core/breaking-changes/11/openapi-version-default-3-2))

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
- **Weekly:** a `BackgroundService` on a `PeriodicTimer`, like `PartialUploadCleanupService`, checks at startup and every hour whether the last successful update is over 7 days old. After a failed run it waits a day. Because it goes by age, an app pool that was asleep or restarted just catches up.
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
- **Constants and static values in the constants files** (asked for by the owner 2026-12-21, not started). Values declared in the class or component that uses them move to `Constants/` (backend) or `enum/` (frontend), as `ThumbnailService`'s file extensions did on 2026-12-21. A first grep for `private const`, `static readonly` and module-level `const` (2026-12-21) found:
  - backend: `FileLoggerBackgroundService.MaxAttempts`, `ErrorLoggingFilterAttribute.GenericErrorMessage`, `Program.RateLimitLogCategory`, `FileAccessTools.NoAccessMessage`, `FileTools.accessibleEntries`, `CustomCookieAuthenticationEvents.defaultJsonSerializeOption`, and DatabaseORM's `IConfigurationExtensions.nonProductionEnvironments` (beside `EnvironmentConstants`?)
  - frontend: `ListPart`'s `nearMargin`, `ThemeMenu`'s `gap`, `FormatTools`' `units` and `Intl` formats, `SortTools.names`
  - found since (2026-12-23): `FileLoggerBackgroundService.RetryDelay`, `FileUploadTools`' 16 MB buffer and `FirewallRuleExpirationWatcher`'s 5 and 1 minutes; in the frontend `BaseService.NoResponseError`, `LogTools.UnexpectedError`, and the names under which the device keeps a setting, which are written in three ways
  - The grep misses values written in place (numbers and texts inside the code, search patterns such as `"*"`), so the scan reads the files too.
  - To decide on the way: objects that do work rather than hold a value (the `Intl` formats, `JsonSerializerOptions`, `EnumerationOptions`), and ffmpeg's and ffprobe's flags (`MediaTools`, `FfprobeTools`), which are commented where they are used. State stays where it is: `FirewallApiService`'s lock, the stores' listeners.
- **The browser tests in Firefox and WebKit too** (asked for by the owner 2026-12-19, not started). They run in the installed Chrome only (`vitest.config.ts`). WebKit is the engine Safari is built on, so it is the closest to an iPhone without one, but Playwright's build isn't Safari itself: the real devices still have to be tried.
  - Playwright brings its own builds of both, downloaded once per PC (`npx playwright install firefox webkit`, again after each Playwright update). The installed Firefox can't be used.
  - Add `{ browser: "firefox" }` and `{ browser: "webkit" }` to `instances`. The `chrome` channel then moves from the shared launch options to the Chromium instance.
  - In WebKit, Tab may skip links, as in Safari (a setting on the Mac), so the Tab tests may need their own expectation there.

- **To look at again later (the owner, 2026-12-23, from the review for overengineering).** Both stay for now:
  - *A video's length and a picture's size in the lists.* They cost about 250 lines, ffprobe's facts file beside each thumbnail, and the reading of those files at a folder's first listing after a start.
  - *Dropping files anywhere on a file directory's page* (`FileDrop`). Dropping them only on the upload dialog would save about 85 lines.

## Feature ideas

- **More against password guessing:** an account lockout or a CAPTCHA after repeated failed logins, and a cooldown in the login form (only a convenience; the backend's rate limit is what counts). The rate limit counts every request per IP, in memory, which is fine for one server.
