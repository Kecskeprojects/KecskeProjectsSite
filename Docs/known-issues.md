# Known issues

What is known not to work quite right but is left as it is, so it doesn't come up again as a new finding. Open work is in `improvement-notes.md`, and decisions and code facts are in `decisions.md`. New known issues go here, and an item leaves this file when it is fixed or picked up again as open work. Last brought up to date 2026-12-27.

**Login:**
- **Logout only deletes the browser's cookie (2026-11-27).** The cookie is self-contained, so a copy taken before the logout stays valid: the login lasts `AuthenticationConstants.LoginLifetime` (14 days, used or not, since 2026-12-26). A changed or reset password ends every copy (2026-12-25). Without "Remember me" it is a browser-session cookie, which the owner's browser drops on closing, but a copy doesn't care either way. Ways to revoke it, if that changes:
  - An in-memory session store (`CookieAuthenticationOptions.SessionStore`, an `ITicketStore` over `IMemoryCache`): the cookie holds only a session key, and logout removes the session. No schema change, but every app pool recycle and deploy logs everyone out.
  - A database column on `Account` (for example `SessionsValidFromUtc`), set at logout and checked in `ValidatePrincipal` against the cookie's issue time: survives restarts, and a logout ends the account's sessions on every device. Needs the column published and re-scaffolded first; the account is read at every request anyway.
  - An in-memory list of logged-out sessions until their expiry: a restart forgets the list, so a copied cookie works again after one.

**Renaming a restricted folder on the drive lifts its restriction (2026-12-25).** The rows are kept by path, so under its new name the folder is as open as the one it is in, until it is restricted again. *Shared folders* lists the old name first, as not found on the drive.

**An account's or a shared folder's dialog closed before the answer (2026-12-24):** closing it while a change is still being saved leads one page too far back once the answer comes, as each successful answer closes the dialog with a step back (`useCloseToList`). The change is saved. A flag in the hook would stop it (~8 lines).

**A new secret key closed by accident (2026-12-26):** Esc or a click beside the dialog closes it like any other, and the key isn't shown again, also not to a new account or after a reset. An admin can make a new one for it, and so can its owner once logged in.

**The sidebar on iOS 17 to 18.2 (accepted by the owner 2026-12-19):** a tap beside the drawer or the theme list doesn't close it, because of a Safari bug fixed in 18.3 (https://bugs.webkit.org/show_bug.cgi?id=267688). The drawer's X and a followed link close it, and so does choosing a theme or tapping the theme button for the list.

**A video that stays black for its first minute has no thumbnail (2026-12-27):** the lists show the icon of its type, and the log has a warning, once.

**Long lists (accepted with the plan, 2026-12-17):** the browser's find-in-page and a screen reader only see the part of a long list that is near the screen, because the rest isn't on the page. The list's own filter finds a name anywhere in it.

**Addresses of folders (2026-12-23):** the router decodes them (`useParams()["*"]`). Links and copied addresses open the right folder, whatever its name has in it (22 names tried in Chrome), with one exception.
- A folder whose name has the characters `%2F` in it doesn't open, by its link either: the router takes them for a `/`.
- An address typed by hand with a `%` that encodes nothing (`/files/100%/Summer%202024`) isn't decoded at all, so it finds no folder.

**The first opening after a restart is slow (accepted by the owner 2026-12-27):** once after each recycle of the app pool, which IIS does every 29 hours by itself, the site loads noticeably longer, whatever the size of the folder. .NET compiles the code as it is needed, and the first query sets up EF and the connection to SQL Server (1.3 seconds together on the dev PC). If it bothers: switch off the regular recycling (IIS Manager > the pool > *Recycling...* > *Regular time intervals*), or compile the backend ahead (`decisions.md`, the performance round).

**IIS limits how many requests one address can send (2026-12-27):** it refuses more with a 403, for everybody behind the address, until it gets quieter (Dynamic IP Restrictions; the numbers are in `Server-Setup.txt`). Each thumbnail is a request, so somebody who scrolls through several thousand files with thumbnails within seconds could notice: pictures stay away, and a film or an upload could stop. Measured with 1,300 films: 1,310 requests, at most 26 at the same time.

**Not tried on an iPhone (2026-12-27):** the owner has none. What may differ there:
- Fullscreen only fills the browser's window, with its bars: Safari lets nothing but `<video>` do more, and Movi draws on a canvas (its issue #24).
- An iPhone's photo (HEIC) is stored as tiles, which ffprobe may list as streams of their own, so its size in the list could come out as one tile's (512 × 512). The whole picture's size would then be in `-show_stream_groups`.
- Whether an upload goes on after the screen was locked, and whether the fonts look right (`Frontend/UI-Test/v3/fonts.html`).

**The video player (2026-12-23):** Movi Player's own behavior, version 0.4.1.
- The browser's console shows a refused font from Google for each file, which the CSP is there for, and two warnings when a file is closed: "WebGL context was lost", as the player gives the graphics card back, and in Firefox "Invalid URI. Load of media resource failed", as it empties its silent sound element. None means a fault.
- Esc closes the whole viewer while the player's right-click menu is open, not only the menu. A click beside the menu closes it.
- Its buttons show no ring when the Tab key reaches them, because its CSS removes it.
- It asks whether to go on where a film was left only once the film plays, from its start. After five seconds without an answer that counts as the new place, so closing the film then loses the old one. The place is kept on the device, not for each account, and stays there after signing out (the owner, 2026-12-27).
- Movi reads subtitles two to three seconds ahead, so a track switched on during play shows its first line only after that. After a jump, a line that began before the place jumped to is missing, unless a styled track had it already.
- In a film over 250 MB, a font inside it that is larger than 8% of the film (at least 20 MB) keeps the film from opening properly, because it doesn't fit into the player's buffer. The largest font Windows brings has 37 MB, most have less than one.
- Styled subtitles stand still in picture-in-picture while the site's tab is hidden, because Movi has them drawn only with the page's own frames (read in its code, not tried). With *Fill*, *Stretch* and *Zoom* (the button beside the settings), they stay where they are in the whole picture.
- After the login has ended, a video says "Access Expired" instead of leading to the login page, as the site's own requests do.

**Uploads (2026-12-23):**
- If the login ends during an upload, such as by signing out in another tab, the browser asks before it goes to the login page. If the user stays, it asks again for each file still waiting.
- If something gets an upload's name while its last chunk is on its way, such as another account's upload, the user sees only the general error message. The file that got the name first stays as it is.
- If the connection breaks after the last chunk has arrived but before the answer to it, the chunk is sent again and refused, because the file is already there. A message then says that "its name may be taken", although the file is saved and in the list.
- An upload is refused if anything has its name, a hidden file or a folder the account can't open included, so an account can find out by trying that a name is taken, but not by what (accepted by the owner 2026-12-26). It can't be avoided while files keep their names. What nobody may know of belongs in a category of its own.

**Funds (2026-12-27):**
- On a phone, about one dot in five of the chart lies below another one for 1 and 3 years, where most funds are close together, and can't be tapped. The table has every fund.
- Over 10 years, one dot of the chart covers a part of a line's name.
- With the keyboard, picking the first fund, or letting it go, puts the focus back to the top of the page, because the table is made anew for it (`Funds.tsx`).

**Pictures on a shared computer (accepted by the owner 2026-12-26):** the browser keeps thumbnails for up to three days, also after signing out. Clearing them then would clear the site's script too, which is 4 MB to load again.

**Concurrency (accepted 2026-12-01):**
- Account updates change different columns (login time, password, secret key), and EF writes only the changed ones, so users can't overwrite each other. Only two secret-key requests for one account at once leave the first key shown invalid; generating another fixes it. The account's dialog turns its button off while the request runs, so that takes two windows. A `rowversion` column, with `DbUpdateConcurrencyException` mapped to `ConflictException` (409), would be the tool if that changes.

**Shared folders (2026-12-26):**
- One whose category the settings no longer allow stays in the list like any other, although nobody gets in, and saving it says that it doesn't exist. Remove it from the list, or allow its category again.
- Two folders whose names SQL Server takes for the same (`Straße` and `Strasse`) can't both have a row: sharing the second one gives the general error message, and changes nothing.

**Firewall:**
- **The pages don't show whether the companion app runs (2026-12-26).** Without it they still take every change, but no rule follows, and an expired address stays in the list. Its window shows that it runs, and its scheduled task starts it again within five minutes; if it doesn't, its `log` folder says why, or the event log if it couldn't start at all (*Application*, *.NET Runtime*).
- **IPv4 only.** `StringTools.ValidateIPv4` refuses an IPv6 address, though the columns have room for one (45 characters). It would have to let them in once the server gets IPv6 clients. The domain has no IPv6 (AAAA) record (checked 2026-12-26), so there are none.
