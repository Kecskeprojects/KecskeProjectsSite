# Decisions and code facts

Choices made on purpose, and facts about the code that explain why something looks the way it does, so neither comes back as an idea or a "fix". Known issues are in `known-issues.md`, open work in `improvement-notes.md`. New decisions and code facts go here. Last brought up to date 2026-12-20.

## Code facts

- **The models and the context are public (2026-12-01).** `Scaffold-DbContext -f` writes them as `public partial class`, which a partial file can't change, so internal ones would need custom EF scaffolding templates (T4). The Discord bot keeps its models public too. The repository and the services are internal, so the backend reaches the data only through the services' public interfaces.
- **The frontend's coverage counts the React Compiler's memo checks as branches (decided 2026-12-01).** Measured: backend 93.5% of lines and 89.8% of branches without the generated OpenAPI code (2026-11-27), frontend 83.3% and 67.5% (2026-11-30). Without the memo checks the frontend would be at 84.2% and 84.5%, but the report keeps counting them.
- **ASP.NET Core 11's automatic CSRF check changes nothing here (probed 2026-12-08).** It is on by default, but it only blocks requests to endpoints that require antiforgery validation, and none does: `Register`, `Login` and `ResetPassword` read `[FromForm]` without it. A throwaway pipeline test sent the login form with `Sec-Fetch-Site` missing, `same-origin`, `same-site` and `cross-site`, and with `Origin` the frontend or another site: every request got 200. The protection stays the `SameSite=Strict` cookie (the CSRF token entry under "Decided against"). ([anti-request-forgery](https://learn.microsoft.com/en-us/aspnet/core/security/anti-request-forgery))
- **A file directory's whole list is sent at once, for now (the owner, 2026-12-20).** This reverses a decision of 2026-12-17: the frontend wasn't to get all the data at once, to spare the server, the frontend and the database. Sending parts of 48 was built first, and took 44 new files: offsets, versions, an order and a cache on the server, and a list with holes in the frontend. The files don't come from the database, and the numbers are small:
  - 1,300 files are 243 KB of JSON (47 KB compressed), 5,000 are 936 KB (180 KB). Reading 5,000 files and the counts of 100 file directories took under 0.1 seconds on the dev PC; the server's drive wasn't measured.
  - Drawing is the slow part: 1,300 rows at once took 1 to 2 seconds in Chrome slowed down six times, like a phone. So `List` still draws only what is near the screen.
  - Reconsider with file directories of tens of thousands of items. The order would then go to the backend instead of to `SortTools`.
- **The folders of the site's files are called `FileDirectory` everywhere (the owner, 2026-12-20).** Only the table was, while the code said folder, directory and file directory for the same thing. *Folder* stays in the pages' texts, and *directory* in .NET's own names (`DirectoryInfo`), the log's folder and the tests' `TemporaryDirectory`.
- **`FileData` and `FileDirectoryData` are built by hand, not by Mapster (the owner, 2026-12-21).** Only the name and the dates come from the `FileInfo` or `DirectoryInfo`; the path, the roles and the count come from the request and the rows. A mapping would need Mapster's runtime parameters (found by a text key, typed `object`) and would read the drive itself. So `FileStorageService` builds each in one object initializer, where the compiler checks every member.

## Decided against

**Security (2026-11-30):**
- **A CSRF token** (double-submit, or `[ValidateAntiForgeryToken]`, which is made for MVC forms). The login cookie is `SameSite=Strict` in production (`Program.ConfigureCookieAuthentication`; the pipeline tests check it), so a browser never sends it with a request another site starts, which is what a CSRF attack needs. The page and the backend are on one site (subdomains of one domain count as the same site), or the login itself wouldn't work under `Strict`. Development uses `SameSite=None`, so a local frontend on another port can log in; that only affects the developer's own browser. Reopen this if the backend ever has to accept requests from another site.
- **A sanitizer for messages from the backend.** `Notification` renders messages as JSX text, which React escapes, nothing in `Frontend/src/` uses `innerHTML`, `dangerouslySetInnerHTML` or `insertAdjacentHTML`, and the backend sends only messages written for the user (`ErrorLoggingFilterAttribute`). A pattern-based sanitizer would be the weaker defense: escaping covers every case, a pattern list only the ones it names.

**Code and design:**
- **Deleting the members nothing uses yet (2026-12-01).** The coverage report found them unused (2026-11-27); they are kept for later use:
  - Frontend: `BaseService.Put` and `Delete`, and `RoleEnum.ts`. A `DELETE` request also needs the method back in `ConfigureCors`, which allows only GET, POST and PUT since 2026-12-01.
  - Backend: the `AddFileLogger(Action<FileLoggerConfiguration>)` overload, and the `GenericResponse<T>(string, bool)` constructor (constructors aren't inherited, so a typed response with an error or a message needs its own).
  - DatabaseORM: `GenericRepository`'s `AddAsync(ICollection)`, `RemoveAsync(TEntity)`, `RemoveAsync(predicate)` and `UpdateAsync(ICollection)`, and `MapperUtilities`' `IEnumerable` and array `Map` overloads.
- **Memory caching in `GenericRepository`** (a former code TODO in `GenericRepository.cs`, https://learn.microsoft.com/en-us/aspnet/core/performance/caching/memory; 2026-11-26): the tables hold a handful of rows, and clearing the cache when roles or approvals change would take more code than the queries it saves. Reconsider when the database grows.
- **Serving the site's own font files (the owner, 2026-12-13).** Not sustainable to keep up. The redesign uses fonts that iPhone, Android and Windows already have, or close look-alikes per platform; `Frontend/UI-Test/v3/README.md` has the stacks.
- **Splitting `FileStorageService` (2026-11-26):** `FileController` derives from `ApiControllerBase<FileStorageService>`, which takes one service, so a split into path resolution, listing and upload would also split or work around the controller's base class.

**The redesign (the owner, 2026-12-17):** the plan is section 2 of `improvement-notes.md`. Turned down on the way:
- **Converting videos to MP4 on the server.** Many files carry several audio and subtitle tracks, and serving those to `<video>` would take an MP4 per combination. A player library plays the files as they are.
- **Commenting out the player not in use.** Commented-out code isn't type-checked, linted or tested, so it breaks unnoticed when a library changes. Both adapters stay built, and a constant picks one.
- **Indexing the files in the database.** Files also arrive by hand over RDP, so an index would go stale or need a background job checking all the time. The file system is the source of truth for listings.
- **The order, the layout and the place in a list in the address or the history (the owner, 2026-12-20).** It was built: the order and the layout as `?sort=name&layout=grid`, carried on by every link to a file directory, and the list's length in the browser history's entry, so that Back returned to the same place. All of it took a hook and two tool classes of its own. The device remembers the order and the layout instead, which keeps them after a reload but not in a shared link, and every page starts at its top.
- **A component for each kind of list (the owner, 2026-12-20).** Files, accounts and addresses would each have had their own rows, cards and toolbar. There is one `List`, and the data types describe themselves to it (`IListItem`).
- **Pages with a pager.** A file directory's page is one list of file directories and files, and the viewer's *Next* would stop at a page's end. One list scrolls instead.
- **TanStack Virtual for the scrolling lists.** The React Compiler lists its `useVirtualizer` as known incompatible (its functions can't be memoized safely), so every component using it would need its own lint exception. With fixed row heights our own component is short.
- **A thumbnail folder in every file directory.** One hidden `.thumbnails` folder at the root of the base file directory is as fast, a lookup by name either way, and doesn't clutter what is seen over RDP.
- **The blurred picture in the banner.** The owner hadn't noticed it. Without it, one thumbnail size is enough.
- **Bundling ffmpeg with the app.** Current builds are over GitHub's 100 MB file limit. A config key names the folder, and the owner puts the executables there.
- **A roles page.** Only *Admin* is in code; the other roles are database rows that rarely change.
- **Deleting declined registrations.** A rejected account stays, so its registration address can be blocked.
- **Blocks that expire.** They are against malicious registrations, which in the owner's experience mostly come from Asia. An admin removes a block by hand.
- **Picking the sidebar's form in code (the owner, 2026-12-19).** The first version had a `useLayoutMode` hook over `matchMedia` and rendered a rail, a full sidebar or a top bar, with a second sidebar in a `<dialog>` as the drawer. One sidebar whose form is the CSS's needs far less code, and the browser tests check the widths.
- **`tabindex` numbers for the Tab order (2026-12-19).** A numbered element comes before everything without a number, so each new button would need one too. The order of the markup is the order of importance.

**.NET 11 features with nothing to apply (checked 2026-12-08):** what the upgrade can still bring is in `improvement-notes.md` section 5.
- C# 15's unions and `closed` hierarchies could model results such as `GenericResponse<T>`, but nothing needs them. Its collection-expression arguments have no place: the one collection built with a comparer (`FileLoggerProvider.loggers`) starts empty.
- The libraries' new LINQ joins (`FullJoin`, `Join` returning tuples) and `EqualityComparer<T>.Create`: the code has no joins or custom comparers to replace. Zstandard: there is no compression code.
- ASP.NET Core 11: Identity's `TimeProvider` support doesn't matter, because only its `PasswordHasher` is used (`PasswordHasherTools`). Async validation is for minimal APIs, and the backend uses controllers.
- EF Core 11's new features (vector search, full-text search, JSON indexes) don't fit the schema. Its breaking changes don't apply: no split queries, no migrations, and `DatabaseORM` already references `Microsoft.EntityFrameworkCore.Design` directly. The compatibility level is the exception (section 5 of the notes).

**Tests:**
- **Tests of `FirewallRuleService` and `RdpConnectionService`:** they only call into Windows, and running them edits the firewall. What a change does to a rule, and which connections are RDP ones, is tested in `FirewallTools`.
- **Removing `Microsoft.NET.Test.Sdk` and `xunit.runner.visualstudio` (2026-12-08):** with Microsoft.Testing.Platform turned on in `global.json`, `dotnet test` doesn't use them, but they are the VSTest side, which Visual Studio's Test Explorer can run the tests through, and the owner works in Visual Studio. The same goes for anything else in the project files that is there for Visual Studio.

**Linting rules (2026-11-30):** the analyzer rules that stay off, as in the Discord bot, whose `docs/decisions.md` has the reasons: CA2007 (`ConfigureAwait`), CA1031 (catching `Exception`), CA1062 (nullable covers it), CA1307, CA1820, and `Microsoft.VisualStudio.Threading.Analyzers`.
