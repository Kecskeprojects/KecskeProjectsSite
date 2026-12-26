# Improvement notes

Open work, kept so it can be picked up later. Items are removed once they are applied; the git history has the earlier work. Known issues left as they are are in `known-issues.md`, and decisions and code facts in `decisions.md`. Last brought up to date 2026-12-26.

## 1. Security (from the reviews of 2026-11-30 and 2026-12-26)

- **Turn the CSP on, after the next deploy (2026-12-01).** `frontend-web.config` (the `Build` repository) gives the page the security headers and the CSP, the CSP still as `Content-Security-Policy-Report-Only`, so the browser only reports what it would block. After the deploy, use every page on the live site (log in, register, reset a password, a folder with an upload and a download, Firewall) with the DevTools console open; with no CSP messages there but the video player's (its font from Google, which the CSP is to stop, and those of *In a hidden tab* in section 2), rename the header to `Content-Security-Policy` and deploy again. Before that, add `worker-src 'self' blob:` and `form-action 'self'`, and `blob:` to `img-src` (2026-12-26): the player's worker for a hidden tab and its preview pictures need the two `blob:`. Don't put this off after the go-live. Since 2026-12-23 it allows only the page's own address, and what the video player needs. Checked locally that day with the policy enforced: a folder and the viewer, with pictures, videos and sounds. The live headers, from any machine:
  ```powershell
  (Invoke-WebRequest -Uri "https://www.kecske-projects.hu/" -Method Head -UseBasicParsing).Headers
  ```
- **Password rules (decided 2026-12-26: at least 12 characters where a password is set, and no rule for the kinds of characters).** `CredentialsData` allows 6–100 characters. `LoginData` derives from `CredentialsData` too (checked 2026-11-30), so stricter rules there would also refuse logins with existing shorter passwords: put them on `RegisterData` and `ResetPasswordData`, where a password is set, as validation attributes (a custom one for the kinds of characters). `[ApiController]` then refuses a bad password before the action runs, and `Program.CreateInvalidModelStateResponse` sends the message, which the frontend shows. The frontend repeats the rules in the register and reset windows: the shortest length in `Constants.MinPasswordLength`, the rest as the password field's `validation` callback. Optional: a strength meter, a list of common passwords, a Have I Been Pwned check.
- **Input validation in the frontend** (a former code TODO in `Frontend/src/components/InputBase.tsx`). No form has a `validation` callback yet; a field's callback follows typing since 2026-11-27. Match the backend's limits (`CredentialsData`: user name 1–200 characters, password 6–100 or the new rules; the TODO suggested a 50-character name), file names at most 255, and a reasonable `maxlength` on every text field: HTML5 attributes (`required`, `maxlength`, `pattern`) first, then validation that shows errors before submit. The login, register and reset windows have the HTML5 attributes since 2026-12-19 (the lengths are in `Constants.ts`). The backend checks anyway; this is for the user. Two of the review's points don't apply as written (2026-11-30): accounts have no e-mail address, and there is no file size limit to check before an upload: a file goes in chunks of `EnvironmentTools.getFileSizeLimit()`, each under the backend's request limit.

### On the server, around the go-live (the owner, 2026-12-26)

**Now, without waiting for the go-live:**
- **The server doesn't sign in to file shares on the internet.** Shares at home still work. In PowerShell as administrator, once:
  ```powershell
  New-NetFirewallRule -DisplayName 'No file sharing with the internet' -Direction Outbound -Protocol TCP -RemotePort 139,445 -RemoteAddress '1.0.0.0-9.255.255.255','11.0.0.0-172.15.255.255','172.32.0.0-192.167.255.255','192.169.0.0-223.255.255.255','2000::/3' -Action Block
  ```
  Check: `Test-NetConnection live.sysinternals.com -Port 445` says `TcpTestSucceeded : False` (it may do so without the rule too, as some internet providers block it), and a share at home still opens.
- **No TLS 1.0 and 1.1:** the site > *Bindings* > `https` > *Edit* > *Disable Legacy TLS*, for each `https` binding. An older Windows Server doesn't have the checkbox; then leave it, as browsers refuse both anyway.
- **Windows' own two rules for Remote Desktop leave the router out:** *Windows Defender Firewall with Advanced Security* > *Inbound Rules* > *Remote Desktop - User Mode (TCP-In)* and *(UDP-In)* > *Scope*, from `192.168.1.1-192.168.1.255` to `192.168.1.2-192.168.1.255`. Connect by the server's address at home for this, and try a second connection before closing the first.
- **The site's app pool:**
  - *Load User Profile* is *True* (IIS Manager > *Application Pools* > the pool > *Advanced Settings*), so the keys that protect the login cookie are kept in its profile. Check after the deploy: log in, recycle the pool, and reload the page: you are still logged in.
  - It isn't in the *Administrators* group (`lusrmgr.msc` > *Groups*). Only the firewall rules needed that, and the companion app will write them.
  - It can't open the folder of the database's backups, and can't write in `D:\Utilities`: the folder > *Properties* > *Security* > *Edit* > *Add*, the name `IIS AppPool\<the pool>` (with the server itself as the location), then *Deny* for *Full control* on the first and for *Write* on the second. The default rights of a drive don't keep it out.
- **SQL Server has its latest security update**, and Windows Update brings the next ones (*Settings* > *Windows Update* > *Advanced options* > *Receive updates for other Microsoft products*).
- **The role service *IP and Domain Restrictions*** is installed (used below), and `frequentHitThreshold` is 1 (*What the live server must have* in section 2).

**After the go-live:**
- **HSTS for a year.** The first deploy with the header sets a day (`max-age=86400`). After a week without trouble, set `max-age=31536000` in `frontend-web.config` and deploy again. The certificate has to renew by itself before that, as nobody can click past the warning about an expired one. Check: `curl.exe -sI https://kecske-projects.hu/ | findstr /i strict`.
- **Dynamic IP Restrictions**, so one address can't send too many requests at once. The role service is in *Server Manager* > *Add Roles and Features* > *Web Server* > *Security* > *IP and Domain Restrictions*. Then the site > *IP Address and Domain Restrictions* > *Edit Dynamic Restriction Settings*: 200 requests at once, 1000 in 10,000 ms, and *Enable Logging Only Mode*. Use the site for a week: open large folders, play films, upload. If IIS's log has no line of ours with the status 403 and the substatus 501 or 502, turn the logging mode off; otherwise raise the numbers.

**After the go-live, RDP from outside**, once Windows' own two rules are changed. The router passes on the visitors' own addresses (IIS's logs, 2026-12-26), so the whitelist sees who connects.
1. On the router, forward a high port (49152 to 65535) to port 3389 of the server, TCP only. The server's own port stays 3389, so the firewall rules fit. Don't write the port down here, as this repository is public. Connect with `address:port`.
2. Check from a PC outside, such as on a phone's hotspot: `Test-NetConnection <address> -Port <port>` says `TcpTestSucceeded : False` before the hotspot's address is allowed on the Firewall page, and `True` after.

## 2. The Lobby redesign (planned with the owner 2026-12-17)

The React frontend is being rebuilt in the look of the v3 *Lobby* mockup (`Frontend/UI-Test/v3/lobby/`, chosen 2026-12-13). The frame, the login pages, the library, the viewer, the uploads, the Firewall pages and the user accounts are built, and `CLAUDE.md` describes them. `Frontend/UI-Test/v3/README.md` has the design brief and the compatibility requirement (iPhone from iOS 17, Android and Windows, in Chrome and Firefox). This section is the plan for the rest; the alternatives turned down on the way are in `decisions.md` (*The redesign*).

Work page by page: each step brings a page together with the backend endpoints it needs and their tests, and starts with a proposal (`CLAUDE.md`, *Keeping it simple*). What the plan below says of a page is the most it could have, not what has to be built. Every part of a step ends with `npm run build`, `npm test` and `dotnet test` passing, leaves the site deployable, and is a commit of its own. Remove a step from here once it is done. Schema changes stop at the `Database/` scripts: the owner publishes them and re-scaffolds, and `KecskeDatabaseContextScaffoldTests` fails until then.

### Where the React app differs from the mockup

- **No pages and no pager.** A list is one long page, which draws what is near the screen (`decisions.md`).
- **The banner** of a file directory keeps its gradient, crumbs, name, item count and *Upload*, but not the blurred picture behind them.
- **People** is called *User accounts*, in the sidebar and in the route.
- **Whitelist** becomes *Firewall*, with two tabs: the whitelist (step 9) and a blocklist (step 10).
- **The order and the layout** of a list are kept on the device, not in the address. The order can also be reversed.
- **Categories** are the first-level file directories with a row, and a page to manage the rows is added, *Shared folders* (step 11).
- **The viewer** plays video and audio through a player library with its own controls, and *Up next* lists the next 20 files, not the whole folder.
- *Design notes* isn't ported.

### Routes

- `/login`, `/register`, `/reset-password`.
- `/files/*`: `/files` is *Categories*, and `/` redirects there.
- Admin only: `/user-accounts`, `/firewall/whitelist`, `/firewall/blocklist`, `/file-directories`.
- `/profile`.

### Decisions

**The player: Movi Player** (built 2026-12-23; https://moviplayer.com/docs/, Apache-2.0, one author). Tried in headless Chrome on the dev PC with the CSP enforced: MP4 (also a film of 5 GB), MKV with several tracks, 10-bit HEVC, FLAC and MP3. In headless Firefox 162 too, against the real backend's code (2026-12-25): MP4, MKV, styled subtitles and FLAC. Nobody has listened to the sound yet, and no phone was tried. For the device test:
- **HEVC in Firefox:** the headless one couldn't decode it, so the player said *Format Unsupported*, and played the film after its *Try Software Decoding* button. See whether a real window, which has the graphics card, plays it at once.
- **In a hidden tab** it starts a worker from a `blob:`, which the CSP refuses, and it does without. The device test should show whether sound goes on well enough there. With several films playing at once, Chrome also reports a picture from a `data:` address (`connect-src`); they played on.
- **On an iPhone** fullscreen only fills the browser's window, with its bars: Safari lets nothing but `<video>` do more there, and Movi draws on a canvas (its issue #24).

**Accounts.**
- An account opens in a dialog, not beside the list as in the mockup, so it is the same on a phone (the owner, 2026-12-24). Approving, rejecting and changing the roles are one request, which saves the status and the roles.
- An admin can't change their own account there, so nobody locks themselves out: the backend refuses it with a 400.

**Smaller points.**
- Removing an entry (a file directory's row, a blocked address) is a `DELETE` request, as for a whitelisted address.
- A new secret key's button is disabled while its request runs (the double-click case in `known-issues.md`).

### Steps

Components, helpers and test fakes come with the first step that uses them, so nothing is built before a page shows it. The steps add the page files to `src/css/`, and put what several pages use in `components.css`.

6. **Thumbnails and media facts** (built 2026-12-21). What is left:
   - Try real phone photos; only made-up ones were tried (2026-12-21). A portrait JPEG should show its size upright: ffprobe gives a photo's rotation on its first frame, which `FfprobeTools` reads, also where the file keeps it beside the picture as HEIC and AVIF do (tried with a made-up AVIF, 2026-12-23). An iPhone's HEIC is stored as tiles, which ffprobe 7.1 and later may list as streams of their own, so its size could come out as one tile's (512 × 512). The whole picture's size would then be in `-show_stream_groups`.
   - On the server, time the first listing of a large folder after a restart: it reads a small `.json` per video or picture from `.thumbnails`. If that disk makes it slow, the facts could go in one file per file directory.
7. **Viewer.** It shows pictures and texts since 2026-12-22, and plays video and audio since 2026-12-23. What is left:
   - The device test on real files: several audio and subtitle tracks, styled subtitles with fonts inside, HEVC, a large file. On Windows in Chrome and Firefox, an iPhone and an Android phone, with the CSP enforced.
8. **Uploads** (built 2026-12-23, tried in Chrome on the dev PC against a stand-in for the backend). What is left:
   - The device test: upload several files at once, one of them over 100 MB, in Chrome and Firefox on Windows, on an iPhone and on an Android phone. Drag files from the Explorer over a folder's page and out of the window again: the sign has to go. Drag a picture of the page itself: the sign must not come. On a phone, lock the screen during an upload and see whether it goes on afterwards.
9. **Firewall page** (the whitelist, built 2026-12-24, tried in Chrome on the dev PC against made-up answers). What is left:
   - On the server, after the deploy: allow an address, extend it, and remove it, and look each time at the two *RDP Whitelist* rules in Windows Firewall. They exist only while an address is allowed. The removal is the site's first `DELETE` request.
10. **User accounts and the blocklist** (built 2026-12-25, tried in Chrome on the dev PC against made-up answers). What is left:
    - On the server, after the deploy: block a phone's mobile address, check that the site no longer opens there, and look at the *Server Blocklist* rule in Windows Firewall. Remove the address again: the site opens, and the rule is gone, as it exists only while it holds addresses.
    - Accounts registered before that deploy have no registration address, so *Reject and block* isn't offered for them. Try it with a new one.
11. **The page for the file directories' rows, *Shared folders*** (built 2026-12-25, tried in Chrome on the dev PC against made-up answers). What is left:
    - On the server, after the deploy: share a folder, change its roles and stop sharing it, and look each time at what an account without the Admin role sees. Rename a shared folder in the Explorer: the page lists it first, as not found.
    - On the server, before the page is used: `ForbiddenCategories` in the backend's `appsettings.json` names every first-level folder of the drive that must never be shared. Check: try to share one of them on the page, and it is refused.
12. **Profile** (built 2026-12-25, tried in Chrome and Firefox on the dev PC against the real backend's code). What is left:
    - On the server, after the deploy: change the password on the PC while a phone is signed in with the same account. The PC stays signed in, and the phone asks for the login at its next click.
    - Left out: theme cards (the sidebar has the themes), the dates of the registration and the last login, and typing the new password twice.

### After the work

**What comes next, in this order (the owner, 2026-12-25).** The steps above are built, what the independent round of checks for code improvements found is applied, and performance is measured (both 2026-12-26).
1. The points of the independent round for security flaws (settled with the owner 2026-12-26) are built in these steps. What the server needs for them is in section 1.
   1. Files: which formats ffmpeg may read, 5 GB as the largest upload and none on a drive that is 90% full (both in the settings), and Windows' mark for files from the internet.
   2. Shared folders and roles: a list of the categories that may be shared, in place of `ForbiddenCategories`, and the Admin role given only in the database.
   3. Passwords, keys and the login: at least 12 characters, a new key with every reset, more hash rounds, and a login of 14 days that doesn't slide.
   4. The registration: one code for everybody (`RegistrationCode` in the settings; without one, nobody can register), the same answers for every name, and no changes started by another site.
   5. The log: our own entries from Information up in production, the packages' from Warning, and who changed what.
   6. The Firewall page: the password for allowing an address, no exemption for an open connection, and no home addresses in the blocklist.
   7. The companion app: a console program that a scheduled task starts and keeps running, under the account and with the connection string the backend has today. It writes the firewall rules from the two tables every few seconds, so no nightly cleanup is needed.
   8. The backend without its firewall code, so its app pool needs no administrator rights.
   9. The `Build` repository: the headers, the settings (`RegistrationCode` and the categories that may be shared), and the companion app's deployment.
2. The site goes live, and what shows up there is fixed: what Chrome's Lighthouse finds, errors in the console, the CSP that is still Report-Only, and the like.
3. These notes are cleaned up, to see what is left.

The points for these steps so far:

- **Docs:** move what this section still decides into `decisions.md`, and mark the v3 README as ported.
- **The CSP (section 1):** after the deploy, open every page on the live site with the console open, including those behind the login, then enforce it. With it enforced, take out `MediaPlayer`'s marker against Movi's request for a font from Google, and its test: the CSP then stops that request by itself (the owner, 2026-12-23).
- **What the performance round left as it is (measured 2026-12-26** on the dev PC, with the production build under IIS Express). The backend answers in 1 to 6 ms, and nearly all of a first visit is the site's script, 77% of it Movi Player. None of these is worth its code now:
  - The player's script loaded by itself: a first visit would show something after 0.3 instead of 0.6 seconds at 50 Mbit/s, and after 0.8 instead of 2 on a simulated phone. From the third visit on there is hardly a difference (`decisions.md` has why it loads with the site).
  - The backend compiled ahead (`PublishReadyToRun`): the first requests after a start take 0.85 instead of 1.3 seconds together, for 14 MB more to publish. IIS is set to start the backend before a visitor comes (see below).
  - Not measured: the server's own drive, Safari on an iPhone, and the memory over a long session.
- **What the live server must have.** Each step that brings one of these gives the check to run on the server:
  - the schema of 2026-12-20 (file directories, account status, blocklist), published together with the backend that uses it:
    - Make a backup first. The refactor log renames the old columns, so the rows with their roles and the approvals are kept (tried 2026-12-20 on a LocalDB database with the old schema).
    - `DisplayName` is dropped, so with *Block incremental deployment if data loss might occur* on, the publish stops before changing anything while there are `FileDirectory` rows. Turn it off, or take that check out of the generated script.
    - Check: log in as an admin, and every category is in the sidebar, now under its folder's own name. One that is missing has no folder with the name in its row's `Path`.
  - deep links reach `index.html`, also for a folder with `img` or `api` in its name (the rule was changed and tried on IIS Express 2026-12-19, not on the server yet)
  - the backend answers at the site's own address, with `www` and without: the frontend calls `/api` there since 2026-12-23. Check: `https://kecske-projects.hu/api/Account/GetLoggedInAccount` and the same with `www.` both answer with JSON in a browser, not with the site's page.
  - one login counts at both addresses (`CookieDomain` in the backend's settings since 2026-12-23). The cookie has a new name, so everybody logs in once more after the deploy. Check: log in at `https://www.kecske-projects.hu`, then open `https://kecske-projects.hu`: you are logged in there too, and after a logout at one, a reload of the other asks for the login.
  - `.wasm` is served as `application/wasm`; `frontend-web.config` sets it since 2026-12-23. Check: open a video with the DevTools' Network tab open, and look at the `Content-Type` of `movi-….wasm`.
  - IIS compresses a file the first time it is asked for. By default it waits until a file is asked for twice within ten seconds, and forgets the copy after about a minute without a visitor. With so few visitors nearly every first visit would get the site's script whole: 4 MB instead of 1.2, and the page after 1.1 instead of 0.6 seconds at 50 Mbit/s (tried on IIS Express with the server's list, 2026-12-26). In IIS Manager, select the server itself (not the site), then *Configuration Editor*, the section `system.webServer/serverRuntime`, set `frequentHitThreshold` to 1, and *Apply*.
  - Check that, and that `.wasm` is compressed too (it is in the server's list since 2026-12-26), after two minutes without a visitor, in PowerShell on any PC. The script has about 1,170,000 bytes and Movi's file about 2,240,000 if they are compressed, and 4,035,000 and 5,650,000 if they aren't. Chrome on the dev PC can't show it: ESET unpacks the files before they reach the browser.
    ```powershell
    $site = 'https://kecske-projects.hu'
    $script = [regex]::Match((curl.exe -s "$site/login"), '/assets/index-[^"]+\.js').Value
    curl.exe -s -H "Accept-Encoding: gzip" -o NUL -w "script: %{size_download}\n" "$site$script"
    $movi = [regex]::Match((curl.exe -s "$site$script"), '/assets/movi-[\w-]+\.wasm').Value
    curl.exe -s -H "Accept-Encoding: gzip" -o NUL -w "movi: %{size_download}\n" "$site$movi"
    ```
  - browsers ask for the page each time, and keep the files with a hash in their name for a year (`frontend-web.config`, 2026-12-26). Without it, a browser showed the old page after a deploy without asking. Check: `curl.exe -sI https://kecske-projects.hu/files` has `Cache-Control: no-cache` and still `X-Frame-Options: DENY`. A browser that has the old page from before this rule may keep it for some days: Ctrl+F5 gets the new one.
  - a folder with very many videos opens in good time after a restart. The first listing reads one small file per video from `.thumbnails` (kept in memory afterwards), which could take around 5 seconds for 1,000 videos on a hard disk (an estimate, 2026-12-26). Check: recycle the app pool, and open the largest folder. If it is slow, the facts of a folder could go into one file.
  - ffmpeg and ffprobe run from the configured folder (`D:\Utilities\ffmpeg`, holding the two files themselves, not a `bin` folder below) under the app pool's identity
  - the app pool can write `.thumbnails` and `.uploads` at the root of the base file directory
  - after a recycle of the app pool, the backend starts without a visitor. The IIS settings for it are made (2026-12-22), but it needs the site's `web.config` of the next deploy: with the one before, the HTTPS redirect may catch the preload request. IIS Express can't preload, so only the server shows it. Check: recycle it, open no page, and see whether "started successfully" was logged at that time: `Get-WinEvent -MaxEvents 3 -FilterHashtable @{LogName='Application'; ProviderName='IIS*AspNetCore Module V2'; Id=1032}`. (That the pool's process runs proves nothing: `AlwaysRunning` starts it with or without the backend.)
  - no hidden `.partial` files are left in the categories from before 2026-12-22, when unfinished uploads moved to `.uploads`: the cleanup no longer looks there, so delete them by hand
- **Real devices:** an iPhone, an Android phone and Windows, in Chrome and Firefox, and `fonts.html` on each. In a long list, scroll fast and check that the rows keep up.
- **A question before an extra button acts** (*New secret key*, *Reject and block*, *Stop sharing*, *Remove the restriction*): one property of the button, about 15 lines (an idea of 2026-12-26, not decided yet).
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

The move to `net11.0` needed no code changes beyond the publish profile, and most of .NET 11's gains (the JIT, the GC, EF's query work) come without any. These two need a step of their own. What .NET 11 has that doesn't apply here, and its new CSRF check, are in `decisions.md`.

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
- **Weekly:** a `BackgroundService` on a `PeriodicTimer`, like `FirewallRuleExpirationWatcher`, checks at startup and every hour whether the last successful update is over 7 days old. After a failed run it waits a day. Because it goes by age, an app pool that was asleep or restarted just catches up.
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
- **The browser tests in Firefox and WebKit too** (asked for by the owner 2026-12-19, not started). They run in the installed Chrome only (`vitest.config.ts`). WebKit is the engine Safari is built on, so it is the closest to an iPhone without one, but Playwright's build isn't Safari itself: the real devices still have to be tried.
  - Playwright brings its own builds of both, downloaded once per PC (`npx playwright install firefox webkit`, again after each Playwright update). The installed Firefox can't be used.
  - Add `{ browser: "firefox" }` and `{ browser: "webkit" }` to `instances`. The `chrome` channel then moves from the shared launch options to the Chromium instance.
  - In WebKit, Tab may skip links, as in Safari (a setting on the Mac), so the Tab tests may need their own expectation there.

- **The countdown ring on the Firewall page, to look at again later (the owner, 2026-12-24).** The Lobby mockup has it beside the caller's own address (`firewall()` in `Frontend/UI-Test/v3/lobby/app.js`): a ring that empties, with the minutes left in it. The page says until when the address is allowed instead. The ring would cost about 60 lines, a timer included, and the backend would have to send `RDPAccessExpirationMinutes`.
- **To look at again later (the owner, 2026-12-23, from the review for overengineering).** Both stay for now:
  - *A video's length and a picture's size in the lists.* They cost about 250 lines, ffprobe's facts file beside each thumbnail, and the reading of those files at a folder's first listing after a start.
  - *Dropping files anywhere on a file directory's page* (`FileDrop`). Dropping them only on the upload form would save about 85 lines.

## Feature ideas

- **More against password guessing:** an account lockout or a CAPTCHA after repeated failed logins, and a cooldown in the login form (only a convenience; the backend's rate limit is what counts). The rate limit counts every request per IP, in memory, which is fine for one server.
