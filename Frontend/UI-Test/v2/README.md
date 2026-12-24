# v2 mockups: brief and status

Context for anyone, or any session, making mockups for the redesign. Last brought up to date 2026-12-01, and kept as it was then: what it says of the app is partly out of date (`../v3/README.md` and `CLAUDE.md` are current).

## Status

- **2026-12-01:** three directions made (Workspace, Theater, Console). `index.html` in this folder links them.
- **2026-12-06:** the owner chose Theater. Round 3 continues in `../v3/`, whose `README.md` is now the brief.
- v1 is `multimedia-repo-ui/` next to this folder. It was set aside and is not a starting point.

## The owner's brief (2026-12-01)

- **Login:** keep the current concept, but make it look much better. A drop falls, ripples spread from it, and the login window opens out of them (`Frontend/src/css/Login.css`).
- **File browser:** the current one (`DirectoryTest`) is a proof of concept, so its look is open. Decided: the first page is a list, and clicking an entry shows that file (video, image, text or anything else) in a popup or a fullscreen view.
- **Upload and download** happen on the file page itself.
- **Admin page:** admins act on users there: approve registrations, reset secret keys, and so on.
- **Paging:** both lists (files and users) use the planned pagination.
- **Navigation** between the file list, the admin page and whatever comes later, such as a profile page.
- **My profile:** users change their own settings within reason: their password, a new secret key and the like, for themselves only (not their roles).
- **Firewall whitelist page:** needs a mockup too, perhaps a list of the addresses allowed now.
- **Themes:** dark and light at least; maybe a choice of several themes.
- The interface text is English.

## What the app does (facts a mockup should respect)

- **Accounts:** a name and a password. Registering gives a secret key (a GUID), shown once, which is the only way to reset a forgotten password. An admin approves new accounts (today by a manual database update). "Remember me" keeps the login past the browser session; a login lasts 5 days and slides.
- **Roles:** Admin, plus roles that open categories (the mockups use Friends and Family). The files live in categories, the top-level folders, each open to the roles it lists; a category without roles is open to every logged-in user.
- **Files:** any type. Videos stream (range requests). Uploads go in chunks of about 92 MB, one request each, into a hidden `.partial` file until complete. The server keeps no thumbnails or video lengths today.
- **RDP whitelist:** admin-only. It puts an IPv4 address into the firewall rule for `RDPAccessExpirationMinutes` (60 in the mockups); expired addresses are removed unless an RDP connection from them is still open.
- **Paging** is planned for the listings (`GetListAsync`); the mockups assume a page, a page size and the total.
- **Endpoints the designs assume but the backend lacks:** paging; approving with roles, declining, changing roles; a new secret key for yourself and a password change while signed in; listing and removing whitelist entries, and allowing an address other than your own; thumbnails, video lengths and photo sizes (Theater only).

## How the mockups are built

- One folder per design, each with `index.html`, `styles.css` and `app.js`: plain HTML, CSS and JavaScript, no build step. Open `index.html` in this folder in a browser; `file://` works.
- `shared/mock-data.js` holds the fake data (seeded, so every load is the same), and `shared/mock-kit.js` the helpers: routing (`#/login`, `#/files/<path>`, `#/admin`, `#/firewall`, `#/profile`, `#/notes`), paging, formatting, fake chunked uploads, icons and file previews.
- Every design explains itself on its design notes page (`#/notes`): the idea, each page, the themes, why to pick it, the trade-offs, and what the backend would need.
- Any user name signs in. Theme choices are remembered in `localStorage` where the browser allows it.
- ESLint skips `UI-Test/` (`eslint.config.js`), so nothing here is linted or built with the app.

## The three directions

- **Workspace:** a calm, familiar file manager. A sidebar with the categories, a dense table, the viewer as a popup over the list, and uploads in a corner panel. Light, dark or the system's, with five accent colors. The densest and the cheapest to build, with the least personality.
- **Theater:** media first, dark and cinematic. A top bar, rows with large thumbnails, a fullscreen viewer with a filmstrip, approval requests as cards with role toggles, and a countdown ring for your whitelisted time. Four named themes (Midnight, Noir, Aurora, Daylight). The most personal; it needs thumbnails from the server.
- **Console:** keyboard first and compact. Terminal-like tabs, a status bar, a ctrl+k command palette, the viewer as a panel beside the list, a transfers pane with text progress bars, and a profile that reads like a config file. Six color schemes, including Solarized, Gruvbox and high contrast. The fastest for heavy use; it can feel technical to non-developers.

## Next round

Record the owner's choice here, and anything to borrow from the other designs, before turning the chosen one into React pages.
