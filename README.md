# Kecske Projects

A personal site for sharing media and files, at https://www.kecske-projects.hu (only with the `www`): a React single-page app and an ASP.NET Core Web API on SQL Server, both hosted on IIS on a Windows server. Logged-in users browse, stream, download and upload files in role-restricted folders, and an admin's pages approve accounts, and in Windows Firewall whitelist an IP address for RDP for a limited time, or block one from the server.

## Requirements

The server:

- Windows x64 with IIS, the .NET 11 Hosting Bundle (the ASP.NET Core Module) and the URL Rewrite module. The backend is an application, `api`, under the site, not a virtual directory. Its app pool must be 64-bit.
- The app pool has an idle time-out of 0 and the start mode `AlwaysRunning`, and `api` has *Preload Enabled* (the Application Initialization feature), so nobody waits for the backend to start.
- SQL Server, and SqlPackage, with which `Update-Database.cmd` of the deployment scripts makes and updates the database from `Database/`, an SSDT project.
- A scheduled task that starts `FirewallCompanion.exe` every few minutes unless it is running, with the highest privileges. It makes the Windows Firewall rules from the whitelist and the blocklist in the database, and logs to its window and to the `log` folder beside it.
- `ffmpeg.exe` and `ffprobe.exe` (the essentials build from gyan.dev) in the folder `FfmpegDirectory` names, which the app pool can run.

Development:

- The .NET 11 SDK, Node.js (a version Vite 8 supports) and Visual Studio, which builds and publishes the SSDT project.
- LocalDB (`(localdb)\MSSQLLocalDB`) for the database tests.
- Admin rights to run `FirewallCompanion`: it edits this PC's real firewall, with `[DEBUG]` rule names. The site works without it, but the Firewall pages then change only the database.
- ffmpeg as on the server, in any folder; one unpacked into the repository as `ffmpeg*` is git-ignored.

## Configuration

`Backend/appsettings.json`, `FirewallCompanion/appsettings.json` and `Frontend/.env` are git-ignored. The real ones, and the deployment scripts, are in `Build/`, a separate private repository that this one ignores. CLAUDE.md lists the keys ("Configuration").

## Build, run and test

```powershell
dotnet build Backend/Backend.csproj
dotnet test --project Tests/Tests.csproj
```

Build the backend project rather than the solution: the solution includes `Database.sqlproj`, which only builds in Visual Studio. Run the backend from Visual Studio with the `IIS Express` profile (`https://localhost:44393`), which the frontend's dev server passes `/api` on to. The database tests make throwaway LocalDB databases; nothing else in the tests reaches the network, the firewall or a database.

The frontend, inside `Frontend/`:

```powershell
npm install
npm run dev
npm run build
npm test
```

`npm run build` type-checks, lints with zero warnings allowed, checks the formatting, and bundles.

## Deployment

`Build/Deployment/Deploy-All.cmd` publishes the backend and the firewall companion, builds the frontend and the database's schema file, each with its production configuration, into `Build/Backend`, `Build/FirewallCompanion`, `Build/Frontend` and `Build/Database`.

## More

- `CLAUDE.md`: how the code is organized, its conventions, and the commands in more detail
- `Docs/improvement-notes.md`: open work
- `Docs/known-issues.md`: what is known not to work quite right, and is left as it is
- `Docs/decisions.md`: ideas decided against, and why some code looks the way it does
