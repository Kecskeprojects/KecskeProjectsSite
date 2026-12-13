# v3 mockups: brief and status

Context for anyone, or any session, making mockups for the redesign. This is the current brief; `../v2/README.md` keeps round 2's. Last brought up to date 2026-12-13.

## Status

- **2026-12-01, round 2:** three directions (Workspace, Theater, Console) in `../v2/`.
- **2026-12-06, round 3:** the owner chose **Theater** as the direction. This folder has four takes on it; `index.html` links them:
  - **Theater:** the v2 design, copied with two fixes (below).
  - **Lobby:** a sidebar that is also the library.
  - **Columns:** a multi-column explorer.
  - **Marquee:** a bright band on top, a dock at the bottom.
- **2026-12-13:** the owner chose **Lobby**. Fixed in it since, at the owner's request:
  - Narrow screens: the wordmark, the avatar and sign out spilled out of the rail, and on a phone the rail squeezed the page. Now the rail fits them, below 1100 pixels the rail is fixed and opens the full sidebar as a drawer, and below 640 pixels a top bar with a menu button replaces it.
  - Long lists: the folder tree listed every folder of one level only, and the theme dots sat in a row that overflowed. Now the library part of the sidebar scrolls on its own, each tree level shows six folders and a *Show all* link (the open folder always shown, nested levels on its path), and the theme button opens a scrolling list.
  - To show that, the fake data has more: Pictures has 14 folders, `Videos/2024` has two of its own, and there are eight categories and eight themes. The theme popups of Columns and Marquee wrap their dots.
  - Themes: the owner likes most of the eight, and asked for the light ones to come last. The dark ones come first now (`light: true` marks the others in `theater-common.js`); Lobby's theme list and Appearance page group them under *Dark* and *Light*, and the light dots start a row of their own in the Columns and Marquee popups.
- v1 (`../multimedia-repo-ui/`) is set aside and not a starting point.

## Round 3 brief (the owner, 2026-12-06)

- Keep Theater's vibe, and explore different structures: for example navigation in a sidebar, a file explorer with more than one column, or a different distribution of the colors.
- The v2 Theater stays as one of the choices, mostly unedited, with two fixes:
  - The login card sat below the ripples: the aurora's container took part in the grid's layout. It is positioned absolutely now.
  - Dragging a link or a picture inside the page set off the upload overlay. Only a drag that carries files counts now (`Kit.isFileDrag`, which checks `dataTransfer.types` for `Files`).
- **The Console look (v2) as an easter egg:** the owner likes it a lot but it isn't practical for everyday use. The idea is that a user unlocks it with a key combination or a small puzzle. Maybe in a v4, once v3 is decided.

## The owner's brief from round 2 (2026-12-01), still valid

- **Login:** keep the concept (a drop falls, ripples spread, the login window opens out of them) and make it look much better.
- **File page:** the first page is a list; clicking an entry shows that file (video, image, text or other) in a popup or fullscreen. Upload and download happen on that page.
- **Admin page:** actions on users: approve registrations, reset secret keys, and so on.
- **Paging:** both lists (files, users) use the planned pagination.
- **Navigation** between the file list, the admin page, the profile and later features.
- **My profile:** the user's own settings within reason: password and a new secret key, not roles.
- **Firewall whitelist page:** a list of the addresses allowed now.
- **Themes:** dark and light at least, maybe several. The interface text is English.

## What the app does (facts a mockup should respect)

- **Accounts:** a name and a password. Registering gives a secret key (a GUID), shown once, which is the only way to reset a forgotten password. An admin approves new accounts (today by a manual database update). "Remember me" keeps the login past the browser session; a login lasts 5 days and slides.
- **Roles:** Admin, plus roles that open categories (the mockups use Friends and Family). The files live in categories, the top-level folders, each open to the roles it lists; a category without roles is open to every logged-in user.
- **Files:** any type. Videos stream (range requests). Uploads go in chunks of about 92 MB, one request each, into a hidden `.partial` file until complete. The server keeps no thumbnails or video lengths today.
- **RDP whitelist:** admin-only. It puts an IPv4 address into the firewall rule for `RDPAccessExpirationMinutes` (60 in the mockups); expired addresses are removed unless an RDP connection from them is still open.
- **Paging** is planned for the listings (`GetListAsync`); the mockups assume a page, a page size and the total.
- **Endpoints the designs assume but the backend lacks:**
  - paging, with sorting;
  - approving with roles, declining, changing roles;
  - a new secret key for yourself, and a password change while signed in;
  - listing and removing whitelist entries, and allowing an address other than your own;
  - thumbnails, video lengths and photo sizes (every Theater take);
  - the registration date and last sign-in in the user list (Lobby and Columns show them in a detail pane).

## How the mockups are built

- Plain HTML, CSS and JavaScript, no build step. Open `index.html` in this folder in a browser; `file://` works.
- **`shared/`:**
  - `mock-data.js` holds the fake data (seeded, so every load is the same).
  - `mock-kit.js` holds the helpers: routing (`#/login`, `#/files/<path>`, `#/admin`, `#/firewall`, `#/profile`, `#/notes`), paging, formatting, fake chunked uploads, icons, file previews and `isFileDrag`.
  - `theater-base.css` and `theater-common.js` are the Theater look and logic that Lobby, Columns and Marquee share: the eight themes (Theater's four, and four added on 2026-12-13 to try the pickers with more), the login card, thumbnails, the viewer's state and keys, dialogs, the user and whitelist actions, uploads and file drops.
- **`theater/`** is the v2 copy with its own styles and script.
- Every design explains itself on its design notes page (`#/notes`).
- Any user name signs in. The theme is remembered in `localStorage` (`v3-theme` for the three new takes, which share it).
- ESLint skips `UI-Test/` (`eslint.config.js`), so nothing here is linted or built with the app.

## Themes

The page uses only CSS variables for color. `applyTheme()` (`theater-common.js`) puts the saved theme on `<html>` as `data-theme="ember" data-scheme="dark"`, and the matching blocks in `theater-base.css` set the variables, so one attribute recolors everything. A saved theme that no longer exists falls back to Midnight.

- **A theme sets eight colors:** `--bg`, `--bg-2`, `--panel`, `--text`, `--muted`, `--accent`, `--accent-2` and `--on-accent` (the text on an accent). The first rule in `theater-base.css` works out the rest from them with `color-mix()`: the see-through panels (`--glass`, `--glass-strong`), `--line` and `--glow`, along with the error, success and warning colors and `color-scheme`. The `[data-scheme="light"]` rule changes those for light themes.
- **Adding one takes two edits:** a `[data-theme="name"]` block with the eight colors in `theater-base.css`, and an entry in `themes` in `theater-common.js` (name, a short description, and `light: true` for a light theme). The pickers list the dark themes first and the light ones last, in the order of `themes`.
- **Swatches carry their own theme:** a dot (`swatch(key)`) or a card's preview gets the theme's attributes (`themeAttributes(key)`), so it shows that theme's own variables; there are no separate swatch colors to keep in step.
- **In the React app,** the plan is one typed list (`Themes.ts`: name, description, dark or light, the eight colors), from which both the picker and the variables come, so the compiler rejects a theme that misses a color and adding one is a single entry.

## Next round

Lobby is the choice. The owner likes the eight themes and keeps them all for now (2026-12-13); more may be made to match what they like. Record here anything to borrow from the other takes before turning it into React pages. The Console easter egg (a v4) can follow now that v3 is decided.
