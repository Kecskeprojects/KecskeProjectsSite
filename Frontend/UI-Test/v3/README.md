# v3 mockups: brief and status

Context for anyone, or any session, making mockups for the redesign. This is the current brief; `../v2/README.md` keeps round 2's. Last brought up to date 2026-12-23.

**Lobby (`lobby/`) is the chosen design (2026-12-13): the React frontend moves to its look.** Theater, Columns and Marquee are kept for reference. The frame, the login pages, the library, the viewer and the uploads are in React since 2026-12-23. For those the app is the reference and not the mockup, which stays as it was. `CLAUDE.md` describes the app, and section 2 of `Docs/improvement-notes.md` has the plan for the rest, with *Where the React app differs from the mockup*, which overrides this brief where they disagree.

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
  - Simplified for React: size steps and named colors, the window widths in one place, dialogs and popovers from the browser, and the current item marked with `aria-current` (*How the mockups are built*). *Carrying it to React* lists what changes there. The owner also set the compatibility requirement (next section).
- **2026-12-19 to 2026-12-23:** Lobby is carried over to React. Not mocked up yet: the page for the file directories' rows, and the Firewall page's blocklist.
- v1 (`../multimedia-repo-ui/`) is set aside and not a starting point.

## Compatibility (the owner, 2026-12-13)

- The site must look and behave the same, as far as possible, on an iPhone, an Android phone and Windows, in Chrome and Firefox, in any combination: the CSS, the fonts and everything else.
- On an iPhone every browser, Chrome and Firefox included, runs on Safari's engine, so the iOS version decides what works there.
- What the mockups use, with the first version that has it. Together they need Chrome 114, Firefox 125 and Safari 17 (iOS 17):

| Feature | Chrome | Firefox | Safari |
|---|---|---|---|
| `<dialog>` with `showModal()` | 37 | 98 | 15.4 |
| `:has()` | 105 | 121 | 15.4 |
| Container queries | 105 | 110 | 16 |
| `color-mix()` | 111 | 113 | 16.2 |
| Popovers (`popover`, `beforetoggle`) | 114 | 125 | 17 |

- Left out on purpose: CSS anchor positioning, which is too new to rely on in these browsers, so a popover is placed by script.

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
- **Paging:** both lists (files, users) use the planned pagination. (Dropped 2026-12-17: a list is one long page.)
- **Navigation** between the file list, the admin page, the profile and later features.
- **My profile:** the user's own settings within reason: password and a new secret key, not roles.
- **Firewall whitelist page:** a list of the addresses allowed now.
- **Themes:** dark and light at least, maybe several. The interface text is English.

## What the app does (facts a mockup should respect)

- **Accounts:** a name and a password. Registering gives a secret key (a GUID), shown once, which is the only way to reset a forgotten password. An admin approves new accounts (today by a manual database update). "Remember me" keeps the login past the browser session; a login lasts 5 days and slides.
- **Roles:** Admin, plus roles that open categories (the mockups use Friends and Family). The files live in categories, the top-level folders, each open to the roles it lists; a category without roles is open to every logged-in user.
- **Files:** any type. Videos stream (range requests). Uploads go in chunks of about 92 MB, one request each, into a partial file of the uploader's own, in a hidden folder, until complete. A folder or file the account can't open answers like a missing one, so a page never shows it as locked. The server makes the thumbnails of videos and pictures when they are first shown, and then knows a video's length and a picture's size.
- **RDP whitelist:** admin-only. It puts an IPv4 address into the firewall rule for `RDPAccessExpirationMinutes` (60 in the mockups); expired addresses are removed unless an RDP connection from them is still open.
- **No paging:** the lists are sent whole and scroll (the owner, 2026-12-20), though the mockups still have a pager.
- **Endpoints the designs assume but the backend lacks:**
  - approving with roles, declining, changing roles;
  - a new secret key for yourself, and a password change while signed in;
  - listing and removing whitelist entries. (`AddAddressToRule` takes any address, and `GetUsers` sends the registration date and the last sign-in.)

## How the mockups are built

- Plain HTML, CSS and JavaScript, no build step. Open `index.html` in this folder in a browser; `file://` works.
- **`shared/`:**
  - `mock-data.js` holds the fake data (seeded, so every load is the same).
  - `mock-kit.js` holds the helpers: routing (`#/login`, `#/files/<path>`, `#/admin`, `#/firewall`, `#/profile`, `#/notes`), paging, formatting, fake chunked uploads, icons, file previews and `isFileDrag`.
  - `theater-base.css` and `theater-common.js` are the Theater look and logic that Lobby, Columns and Marquee share: the eight themes (Theater's four, and four added on 2026-12-13 to try the pickers with more), the login card, thumbnails, the viewer's state and keys, dialogs, the user and whitelist actions, uploads and file drops.
- **Sizes and colors:** corners, shadows, text sizes, gaps and fonts come from steps in `theater-base.css` (`--radius-*`, `--shadow-*`, `--text-*`, `--space-*`, `--font-*`), and the see-through mixes have names (`--surface`, `--field`, `--subtle`, `--hover`, `--hover-strong`, `--tint`, `--selected`). A value off the steps stays only where a design needs exactly it, such as a glow.
- **The current item** is marked with attributes, which the CSS selects and screen readers read: `aria-current="page"` on links to the page shown, `aria-current="true"` on the chosen one of a group (a sort pill, a person, the picture in the viewer), `aria-pressed` on the theme buttons and `aria-disabled` on the pager's ends. Lobby's `on-path` (a category or folder on the way to the current page) stays a class.
- **Layers come from the browser:** the dialogs, the viewer and Lobby's drawer are `<dialog>`s opened with `showModal()`, which brings Esc, the backdrop, keeping the focus inside and an inert page behind. Esc is handled on `cancel`, so the state follows at once. Lobby's theme list is a `popover`, which closes on Esc or a click outside by itself; `app.js` places it by its button on `beforetoggle`. The toasts are a manual popover, so they show above an open dialog.
- **Widths:** only Lobby's shell follows the window: `app.js` picks wide, rail (below 1100 pixels) or phone (below 640) with `matchMedia`. The pages follow the width of `.content` with container queries (`@container page`), and the viewer the width of its layer (`@container viewer`), so a page looks the same at the same width whether the sidebar is full or folded.
- **Phones:** hover styles sit inside `@media (hover: hover)`, because a tap would leave them on; screen heights use `svh` (smallest, for a minimum) or `dvh` (as shown), which leave out the phone browser's bars; every `backdrop-filter` has a `-webkit-` copy for Safari before 18; `html` turns off iPhone's text enlarging in landscape and the gray flash on a tap; and fields use `--text-field` (16 pixels), because an iPhone zooms the page into a field with smaller text.
- **`theater/`** is the v2 copy with its own styles and script.
- Every design explains itself on its design notes page (`#/notes`).
- Any user name signs in. The theme is remembered in `localStorage` (`v3-theme` for the three new takes, which share it).
- ESLint skips `UI-Test/` (`eslint.config.js`), so nothing here is linted or built with the app.

## Themes

The page uses only CSS variables for color. `applyTheme()` (`theater-common.js`) puts the saved theme on `<html>` as `data-theme="ember" data-scheme="dark"`, and the matching blocks in `theater-base.css` set the variables, so one attribute recolors everything. A saved theme that no longer exists falls back to Midnight.

- **A theme sets eight colors:** `--bg`, `--bg-2`, `--panel`, `--text`, `--muted`, `--accent`, `--accent-2` and `--on-accent` (the text on an accent). The first rule in `theater-base.css` works out the rest from them with `color-mix()`: the see-through panels (`--glass`, `--glass-strong`), `--line` and `--glow`, along with the error, success and warning colors and `color-scheme`. The `[data-scheme="light"]` rule changes those for light themes.
- **Adding one takes two edits:** a `[data-theme="name"]` block with the eight colors in `theater-base.css`, and an entry in `themes` in `theater-common.js` (name, a short description, and `light: true` for a light theme). The pickers list the dark themes first and the light ones last, in the order of `themes`.
- **Swatches carry their own theme:** a dot (`swatch(key)`) or a card's preview gets the theme's attributes (`themeAttributes(key)`), so it shows that theme's own variables; there are no separate swatch colors to keep in step.
- **In the React app,** the colors stay in CSS, in the one file that declares every variable (*Carrying it to React*): a `[data-theme]` block per theme. `Themes.ts` lists the names, descriptions and dark or light for the picker, and a test checks that each entry has its block with all eight colors, so a theme can't be half added.

## Carrying it to React (2026-12-13)

The rules for the pages still to come. What was decided otherwise since is marked.

- **CSS layout (the owner, 2026-12-13).** The mockups' CSS is too compact to read, so it isn't copied as it is:
  - Every rule spans several lines: each `property: value` on a line of its own, indented two spaces (as the files in `src/css/` are now), even when the rule sets a single property. Several selectors may share one rule (`.a, .b`); the rule is still written over several lines.
  - One file declares all the variables: the size steps, the fonts, the colors worked out from a theme's eight, and every theme's `[data-theme]` block. No other file declares a custom property.
  - The rest is split into files by kind: the base (reset and element defaults), the shell (sidebar, rail, top bar, drawer), the components (pills, pager, dialog, viewer and so on) and the pages. Within a file, sections with a heading comment group the rules.
  - `npm run lint` checks it with Prettier, so the build stops on badly formatted CSS as it does on a lint warning.
- **Keep as they are:** the size steps and named colors (one CSS file the components use), the container queries, `<dialog>` and popovers, and the `aria-*` marks.
- **Components** for what the mockups repeat as markup: the pills, a sidebar item with its folder tree, a list's item, the avatar, a dialog and the floating-label field are there (`CLAUDE.md`). Still to come: the panels, the status tags, the role toggles and the theme cards, each with the first page that shows it.
- **State in the URL:** only what the browser's Back should undo: the file open in the viewer, and later the selected user and the profile section. The order and the layout of a list are kept on the device (the owner, 2026-12-20).
- **The window widths in one place:** 640 and 1100 in the media queries of the shell's CSS file, the only code that follows the window. One sidebar is always there: a container query makes it the rail where it is narrow, and the drawer is the same element opened as a popover (the owner, 2026-12-19).
- **Themes:** `Themes.ts`, see *Themes*.
- **Icons:** an `Icon` component over react-icons, so the set and the sizes change in one place.
- **Not to port:** the mockups redraw the whole page on every change, and work around it: `drawerOpening` (so the drawer slides in only once) and the `isConnected` check on an old drawer's `close`. The `data-action` switch becomes `onClick` handlers, and `Kit.esc` isn't needed: React escapes text.
- **Fonts the devices have:** the owner decided against serving the site's own font files (2026-12-13: not sustainable). The mockups' fonts (Bahnschrift, Segoe UI Variable, Cascadia Mono) are Windows-only, so the stacks name fonts each platform has, or close look-alikes; where a platform has nothing close, the owner decides before the design changes. The stacks are the mockups' `--font-*` variables (*Next round*).

## Next round

Lobby is the choice. The owner likes the eight themes and keeps them all for now (2026-12-13); more may be made to match what they like. Record here anything to borrow from the other takes before turning it into React pages. The Console easter egg (a v4) can follow now that v3 is decided.

**Compatibility sweep (2026-12-13), shared files and Lobby.** Checked in Chrome 158 and Firefox 162 on Windows 10, and in Chrome's phone emulation; not on an iPhone or an Android phone. Fixed without changing the design: the *Phones* rules (*How the mockups are built*), *Copy* telling when the browser refuses, and the name sort in one language (English) on every device. At the owner's word: field text is 16 pixels, and the download button in a file row is dimmed only where a pointer can hover.

**Fonts (the owner, 2026-12-13),** in `--font-display`, `--font-body` and `--font-mono` (`theater-base.css`), used by Lobby, Columns and Marquee; Theater keeps the v2 fonts. Headings and the wordmark: Bahnschrift on Windows, DIN Alternate on an iPhone (Bold only, so lighter weights draw bold), Roboto on Android, which has no DIN-style font. Body text: each system's own font. Monospace: Consolas on every Windows PC (Cascadia Mono is only on some), SF Mono on an iPhone, Droid Sans Mono on Android. Compared before the choice with Google's copies of Android's fonts on Windows: the difference is small. `fonts.html` (the *font check*, linked from `index.html`) shows on any device which font each stack ends up with.
