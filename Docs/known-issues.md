# Known issues

What is known not to work quite right but is left as it is, so it doesn't come up again as a new finding. Open work is in `improvement-notes.md`, and decisions and code facts are in `decisions.md`. New known issues go here, and an item leaves this file when it is fixed or picked up again as open work. Last brought up to date 2026-12-25.

**Login:**
- **Logout only deletes the browser's cookie (2026-11-27).** The cookie is self-contained, so a copy taken before the logout stays valid: the login lasts `AuthenticationConstants.LoginLifetime` (5 days) and slides, so a copy that keeps being used never expires, and an unused one ends 2.5 to 5 days after its last request. A changed or reset password ends every copy (2026-12-25). Without "Remember me" it is a browser-session cookie, which the owner's browser drops on closing, but a copy doesn't care either way. Ways to revoke it, if that changes:
  - An in-memory session store (`CookieAuthenticationOptions.SessionStore`, an `ITicketStore` over `IMemoryCache`): the cookie holds only a session key, and logout removes the session. No schema change, but every app pool recycle and deploy logs everyone out.
  - A database column on `Account` (for example `SessionsValidFromUtc`), set at logout and checked in `ValidatePrincipal` against the cookie's issue time: survives restarts, and a logout ends the account's sessions on every device. Needs the column published and re-scaffolded first; the account is read at every request anyway.
  - An in-memory list of logged-out sessions until their expiry: a restart forgets the list, so a copied cookie works again after one.

**Renaming a restricted folder on the drive lifts its restriction (2026-12-25).** The rows are kept by path, so under its new name the folder is as open as the one it is in, until it is restricted again. *Shared folders* lists the old name first, as not found on the drive.

**An account's or a shared folder's dialog closed before the answer (2026-12-24):** closing it while a change is still being saved leads one page too far back once the answer comes, as each successful answer closes the dialog with a step back (`useCloseToList`). The change is saved. A flag in the hook would stop it (~8 lines).

**A new secret key closed by accident (2026-12-26):** Esc or a click beside the dialog closes it like any other, and the key isn't shown again, also not to a new account or after a reset. An admin can make a new one for it, and so can its owner once logged in.

**The sidebar on iOS 17 to 18.2 (accepted by the owner 2026-12-19):** a tap beside the drawer or the theme list doesn't close it, because of a Safari bug fixed in 18.3 (https://bugs.webkit.org/show_bug.cgi?id=267688). The drawer's X and a followed link close it, and so does choosing a theme or tapping the theme button for the list.

**Long lists (accepted with the plan, 2026-12-17):** the browser's find-in-page and a screen reader only see the part of a long list that is near the screen, because the rest isn't on the page. A name filter in the list would cover most of it (`improvement-notes.md`, *After the work*).

**Addresses of folders (2026-12-23):** the router decodes them (`useParams()["*"]`). Links and copied addresses open the right folder, whatever its name has in it (22 names tried in Chrome), with one exception.
- A folder whose name has the characters `%2F` in it doesn't open, by its link either: the router takes them for a `/`.
- An address typed by hand with a `%` that encodes nothing (`/files/100%/Summer%202024`) isn't decoded at all, so it finds no folder.

**The video player (2026-12-23):** Movi Player's own behavior, version 0.4.1.
- Esc closes the whole viewer while the player's right-click menu is open, not only the menu. A click beside the menu closes it.
- Its buttons show no ring when the Tab key reaches them, because its CSS removes it.
- Movi reads subtitles two to three seconds ahead, so a track switched on during play shows its first line only after that. After a jump, a line that began before the place jumped to is missing, unless a styled track had it already.
- In a film over 250 MB, a font inside it that is larger than 8% of the film (at least 20 MB) keeps the film from opening properly, because it doesn't fit into the player's buffer. The largest font Windows brings has 37 MB, most have less than one.
- Styled subtitles stand still in picture-in-picture while the site's tab is hidden, because Movi has them drawn only with the page's own frames (read in its code, not tried). With *Fill*, *Stretch* and *Zoom* (the button beside the settings), they stay where they are in the whole picture.
- After the login has ended, a video says "Access Expired" instead of leading to the login page, as the site's own requests do.

**Uploads (2026-12-23):**
- If the login ends during an upload, such as by signing out in another tab, the browser asks before it goes to the login page. If the user stays, it asks again for each file still waiting.
- If something gets an upload's name while its last chunk is on its way, such as another account's upload, the user sees only the general error message. The file that got the name first stays as it is.
- If the connection breaks after the last chunk has arrived but before the answer to it, the chunk is sent again and refused, because the file is already there. A message then says that "its name may be taken", although the file is saved and in the list.
- An upload is refused if anything has its name, a hidden file or a folder the account can't open included, so an account can find out by trying that a name is taken, but not by what (accepted by the owner 2026-12-26). It can't be avoided while files keep their names. What nobody may know of belongs in a category of its own.

**Pictures on a shared computer (accepted by the owner 2026-12-26):** the browser keeps thumbnails for up to three days, also after signing out. Clearing them then would clear the site's script too, which is 4 MB to load again.

**Concurrency (accepted 2026-12-01):** both remaining races are very unlikely and cheap to recover from.
- An IIS overlapped recycle runs the old and the new worker process side by side for a few seconds, so a whitelisting in one could meet an expiry run in the other, past the static `SemaphoreSlim` in `FirewallApiService`. Only an admin whitelists, the overlap comes about once a day and on deploys, and the expiry run has to fire in the same seconds with an address to remove: roughly one in a few hundred thousand whitelistings. The worst case is a rule that lacks an address or still has a removed one, until the next change writes it from the table again. Whitelisting the address again does that at once. "Disable Overlapped Recycle" on the app pool would close it, at the cost of a short pause in requests during a recycle.
- Account updates change different columns (login time, password, secret key), and EF writes only the changed ones, so users can't overwrite each other. Only two secret-key requests for one account at once leave the first key shown invalid; generating another fixes it. The account's dialog turns its button off while the request runs, so that takes two windows. A `rowversion` column, with `DbUpdateConcurrencyException` mapped to `ConflictException` (409), would be the tool if that changes.

**Shared folders (2026-12-26):**
- One whose category the settings no longer allow stays in the list like any other, although nobody gets in, and saving it says that it doesn't exist. Remove it from the list, or allow its category again.
- Two folders whose names SQL Server takes for the same (`Straße` and `Strasse`) can't both have a row: sharing the second one gives the general error message, and changes nothing.

**Firewall whitelist:**
- **IPv4 only.** `StringTools.ValidateIPv4` refuses an IPv6 address, though the columns have room for one (45 characters). It would have to let them in once the server gets IPv6 clients. The domain has no IPv6 (AAAA) record (checked 2026-12-26), so there are none.

**Logging:**
- **One warning per refused request (2026-12-01).** Every request the rate limiter refuses is logged, so a flood of them grows the log file about as fast as IIS's own request log. If that ever matters, logging only the first refusal per address and window would keep one line each.
