// Lobby: Theater with a sidebar. Categories and their folder tree on the left, a hero banner per folder, theater-mode viewer
(function () {
  "use strict";

  const data = window.MockData;
  const T = window.TheaterKit;
  const app = document.getElementById("app");
  const state = { pageSize: 12, collapsed: Kit.stored("lobby-collapsed", "") === "1", drawer: false, openTrees: new Set() };

  // At most this many folders per level of the tree, until "Show all"
  const TreeLimit = 6;

  // Wide: the full sidebar, or the rail if folded. Tablet: the rail. Phone: a top bar. The full sidebar opens as a drawer
  const phoneQuery = matchMedia("(max-width: 640px)");
  const tabletQuery = matchMedia("(max-width: 1100px)");
  const layoutMode = () => (phoneQuery.matches ? "phone" : tabletQuery.matches || state.collapsed ? "rail" : "wide");

  // ---- Sidebar

  // The folders under a path. The folder you are in, and the ones on the way to it, open their own folders
  function tree(path, route) {
    const folders = data.tree[path]?.folders || [];
    if (!folders.length) {
      return "";
    }
    const onPath = folders.find((folder) => route.path === `${path}/${folder}` || route.path.startsWith(`${path}/${folder}/`));
    const open = state.openTrees.has(path);
    let shown = folders;
    if (!open && folders.length > TreeLimit) {
      shown = folders.slice(0, TreeLimit);
      if (onPath && !shown.includes(onPath)) {
        shown = shown.slice(0, TreeLimit - 1).concat(onPath);
      }
    }
    const items = shown.map((folder) => {
      const full = `${path}/${folder}`;
      const inner = data.tree[full]?.folders?.length;
      return `<a class="side-sub ${route.path !== full && folder === onPath ? "on-path" : ""}" ${route.path === full ? `aria-current="page"` : ""} href="${Kit.link("files", full)}">${Kit.icon("folder")}` +
        `<span class="label">${Kit.esc(folder)}</span>${inner ? `<span class="count">${inner}</span>` : ""}</a>${folder === onPath ? tree(full, route) : ""}`;
    }).join("");
    const more = folders.length > TreeLimit
      ? `<button class="side-more" data-action="tree-toggle" data-path="${Kit.esc(path)}">${open ? "Show fewer" : `Show all ${folders.length} folders`}</button>` : "";
    return `<div class="side-tree ${open ? "long" : ""}">${items}${more}</div>`;
  }

  // The theme list is a popover: it closes on a click outside or Esc by itself
  function themeChooser(compact, id) {
    const current = document.documentElement.dataset.theme;
    const theme = T.themes[current];
    return `
      <button class="theme-button" popovertarget="${id}" title="Theme: ${theme.label}">
        <span class="theme-dot">${T.swatch(current)}</span>${compact ? "" : `<span class="label">${theme.label}</span>${Kit.icon("right", "chevron")}`}
      </button>
      <div class="theme-menu ${compact ? "beside" : ""}" id="${id}" popover>${T.themeGroups().map(([heading, entries]) => `<div class="theme-group">${heading}</div>` + entries.map(([key, item]) => `
        <button class="theme-option" aria-pressed="${current === key}" data-action="theme" data-value="${key}">
          <span class="theme-dot">${T.swatch(key)}</span><span><strong>${item.label}</strong><small>${item.note}</small></span></button>`).join("")).join("")}</div>`;
  }


  function sidebar(route, compact, asDrawer) {
    const category = route.view === "files" ? route.path.split("/")[0] : "";
    const item = (href, current, onPath, iconMarkup, label, extra) =>
      `<a class="side-item ${onPath && !current ? "on-path" : ""}" ${current ? `aria-current="page"` : ""} href="${href}" title="${label}">${iconMarkup}<span class="label">${label}</span>${extra || ""}</a>`;

    const library = data.categories.map((name) => {
      const first = data.tree[name].files[0];
      const art = `<span class="side-art">${Kit.picture(first ? first.name : name, "art")}</span>`;
      return item(Kit.link("files", name), route.path === name, category === name, art, name, `<span class="count">${Kit.listing(name).length}</span>`) +
        (category === name && !compact ? tree(name, route) : "");
    }).join("");

    const toggle = asDrawer
      ? `<button class="icon-button" data-action="drawer-close" title="Close">${Kit.icon("close")}</button>`
      : compact
        ? `<button class="icon-button" data-action="expand" title="Open the full sidebar">${Kit.icon("right")}</button>`
        : `<button class="icon-button" data-action="collapse" title="Fold the sidebar">${Kit.icon("left")}</button>`;

    // The drawer is a modal <dialog>, the sidebar on the page an <aside>
    const tag = asDrawer ? "dialog" : "aside";
    return `
      <${tag} class="sidebar ${compact ? "compact" : ""} ${asDrawer ? `drawer ${state.drawerOpening ? "opening" : ""}` : ""}" aria-label="Navigation">
        <div class="side-head">
          <a class="${compact ? "logo" : "wordmark small"}" href="#/files">${compact ? "K" : "KECSKE<span>projects</span>"}</a>
          ${toggle}
        </div>
        <nav class="side-nav">
          <div class="side-scroll">
            <div class="side-label">Library</div>
            ${item("#/files", route.view === "files" && !route.path, false, Kit.icon("home"), "Everything")}
            ${library}
          </div>
          <div class="side-fixed">
            <div class="side-label">Manage</div>
            ${item("#/admin", route.view === "admin", false, Kit.icon("users"), "People", T.pendingCount() ? `<span class="dot">${T.pendingCount()}</span>` : "")}
            ${item("#/firewall", route.view === "firewall", false, Kit.icon("shield"), "Whitelist")}
            ${item("#/notes", route.view === "notes", false, Kit.icon("info"), "Design notes")}
          </div>
        </nav>
        <div class="side-foot">
          ${themeChooser(compact, asDrawer ? "theme-menu-drawer" : "theme-menu")}
          <div class="me-row">
            <a class="me" ${route.view === "profile" ? `aria-current="page"` : ""} href="#/profile" title="My profile">${T.avatar(T.me.name)}<span class="label"><strong>${T.me.name}</strong><small>${T.me.roles.join(" · ")}</small></span></a>
            <a class="icon-button" href="#/login" title="Sign out">${Kit.icon("logout")}</a>
          </div>
        </div>
      </${tag}>`;
  }

  // On a phone: a slim bar on top, whose menu button opens the sidebar as a drawer
  function topbar(route) {
    return `
      <header class="topbar">
        <button class="icon-button" data-action="drawer-open" title="Menu">${Kit.icon("menu")}${T.pendingCount() ? `<span class="dot small-dot"></span>` : ""}</button>
        <a class="wordmark small" href="#/files">KECSKE<span>projects</span></a>
        <a class="me-link" ${route.view === "profile" ? `aria-current="page"` : ""} href="#/profile" title="My profile">${T.avatar(T.me.name, "small")}</a>
      </header>`;
  }

  function pager(result, view, path, query) {
    if (result.pages <= 1) {
      return "";
    }
    const go = (page) => Kit.link(view, path, Object.assign({}, query, { page: page }));
    return `<nav class="pager">
      <a class="page-link" ${result.page === 1 ? `aria-disabled="true"` : ""} href="${go(result.page - 1)}">${Kit.icon("left")}</a>
      ${Kit.pageList(result.page, result.pages).map((item) => item === "…" ? `<span class="gap">…</span>`
        : `<a class="page-link" ${item === result.page ? `aria-current="page"` : ""} href="${go(item)}">${item}</a>`).join("")}
      <a class="page-link" ${result.page === result.pages ? `aria-disabled="true"` : ""} href="${go(result.page + 1)}">${Kit.icon("right")}</a>
      <span class="muted small">${result.from}–${result.to} of ${result.total}</span></nav>`;
  }

  // ---- Pages

  const pages = {
    files(route) {
      const path = route.path;
      const layout = route.query.get("layout") || "list";
      const sort = route.query.get("sort") || "newest";
      const sorters = { newest: (a, b) => b.created - a.created, name: (a, b) => a.name.localeCompare(b.name, "en"), size: (a, b) => (b.size || 0) - (a.size || 0) };
      const entries = Kit.listing(path);
      const folders = entries.filter((entry) => entry.kind === "folder");
      const files = entries.filter((entry) => entry.kind === "file").sort(sorters[sort] || sorters.newest);
      const result = Kit.paginate(folders.concat(files), Number(route.query.get("page")) || 1, state.pageSize);
      state.listed = result.items;
      const segments = path ? path.split("/") : [];
      const node = data.tree[segments[0]];
      const featured = files.find((file) => file.type === "video" || file.type === "image");
      const keep = Object.assign({}, layout !== "list" ? { layout: layout } : {}, sort !== "newest" ? { sort: sort } : {});

      const entryMarkup = (entry, index) => layout === "grid" ? `
          <article class="card-item" data-index="${index}" tabindex="0">
            ${T.thumbnail(entry)}
            <h3>${Kit.esc(entry.name)}</h3>
            <p class="muted small">${T.meta(entry)}</p>
          </article>` : `
          <article class="media-row" data-index="${index}" tabindex="0">
            ${T.thumbnail(entry)}
            <div class="media-info"><h3>${Kit.esc(entry.name)}</h3><p class="muted">${T.meta(entry)}</p></div>
            ${entry.kind === "folder" ? `<span class="chevron">${Kit.icon("right")}</span>`
              : `<button class="icon-button" data-action="download" data-index="${index}" title="Download">${Kit.icon("download")}</button>`}
          </article>`;

      return {
        title: path ? segments[segments.length - 1] : "Everything",
        body: `
          <section class="hero-banner">
            ${featured ? `<div class="hero-art">${Kit.picture(featured.name, "art")}</div>` : ""}
            <div class="hero-text">
              <nav class="crumbs"><a href="#/files">Library</a>${segments.map((segment, index) =>
                ` / <a href="${Kit.link("files", segments.slice(0, index + 1).join("/"))}">${Kit.esc(segment)}</a>`).join("")}</nav>
              <h1>${path ? Kit.esc(segments[segments.length - 1]) : "Everything"}</h1>
              <p>${path ? `${entries.length} items${node && segments.length === 1 ? ` · open to ${node.roles.length ? node.roles.join(", ") : "everyone"}` : ""}` : "All the categories shared with you."}</p>
            </div>
            ${path ? `<div class="hero-actions"><button class="button glow" data-action="upload">${Kit.icon("upload")} Upload</button></div>` : ""}
          </section>
          <div class="toolbar">
            <div class="pills small">${Object.entries({ newest: "Newest", name: "Name", size: "Size" }).map(([key, label]) =>
              `<a class="pill" ${sort === key ? `aria-current="true"` : ""} href="${Kit.link("files", path, Object.assign({}, keep, { sort: key }))}">${label}</a>`).join("")}</div>
            <div class="layout-switch">
              <a class="icon-button" ${layout === "list" ? `aria-current="true"` : ""} href="${Kit.link("files", path, Object.assign({}, keep, { layout: "list" }))}" title="List">${Kit.icon("menu")}</a>
              <a class="icon-button" ${layout === "grid" ? `aria-current="true"` : ""} href="${Kit.link("files", path, Object.assign({}, keep, { layout: "grid" }))}" title="Grid">${Kit.icon("image")}</a>
            </div>
          </div>
          <section class="${layout === "grid" ? "card-grid" : "media-list"}">${result.items.map(entryMarkup).join("") || `<p class="empty">This folder is empty. Drop files on the page to upload them.</p>`}</section>
          ${pager(result, "files", path, keep)}`,
      };
    },

    admin(route) {
      const filter = route.query.get("filter") || "all";
      const filters = { all: () => true, pending: (user) => !user.approved, admins: (user) => user.roles.includes("Admin") };
      const users = data.users.filter(filters[filter] || filters.all).sort((a, b) => Number(a.approved) - Number(b.approved));
      const result = Kit.paginate(users, Number(route.query.get("page")) || 1, 10);
      const selected = data.users.find((user) => String(user.id) === route.query.get("user")) || result.items[0];
      const keep = { filter: filter, page: result.page };

      return {
        title: "People",
        body: `
          <header class="page-head"><h1>People</h1><p class="muted">${data.users.length} accounts · ${T.pendingCount()} waiting for approval</p></header>
          <div class="master-detail">
            <section class="master glass">
              <div class="pills small">${Object.entries({ all: "All", pending: `Waiting · ${T.pendingCount()}`, admins: "Admins" }).map(([key, label]) =>
                `<a class="pill" ${filter === key ? `aria-current="true"` : ""} href="${Kit.link("admin", "", { filter: key })}">${label}</a>`).join("")}</div>
              <div class="people">${result.items.map((user) => `
                <a class="person" ${selected && selected.id === user.id ? `aria-current="true"` : ""} href="${Kit.link("admin", "", Object.assign({}, keep, { user: user.id }))}">
                  ${T.avatar(user.name, "small")}
                  <span class="person-text"><strong>${user.name}</strong><small class="muted">${user.approved ? user.roles.join(", ") || "No roles" : "Waiting for approval"}</small></span>
                  ${user.approved ? "" : `<span class="dot">!</span>`}
                </a>`).join("")}</div>
              ${pager(result, "admin", "", { filter: filter })}
            </section>
            ${selected ? `
              <section class="detail glass">
                <div class="detail-head">${T.avatar(selected.name, "large")}<div><h2>${selected.name}</h2>
                  <span class="status ${selected.approved ? "ok" : "warn"}">${selected.approved ? "Approved" : "Waiting for approval"}</span></div></div>
                <dl class="facts">
                  <dt>Registered</dt><dd>${Kit.dateTime(selected.created)}</dd>
                  <dt>Last seen</dt><dd>${selected.lastLogin ? Kit.relative(selected.lastLogin) : "Never signed in"}</dd>
                  <dt>Account ID</dt><dd>${selected.id}</dd>
                </dl>
                <h3>Roles</h3>
                ${T.roleToggles(selected, selected.approved ? selected.roles : ["Friends"])}
                <p class="muted small">Roles open the categories that list them; Public is open to everyone.</p>
                <div class="detail-actions">${selected.approved
                  ? `<button class="button glow" data-action="save-roles" data-user="${selected.id}">Save roles</button>
                     <button class="button" data-action="new-key" data-user="${selected.id}">${Kit.icon("key")} New secret key</button>`
                  : `<button class="button glow" data-action="approve" data-user="${selected.id}">${Kit.icon("check")} Approve with these roles</button>
                     <button class="button danger" data-action="decline" data-user="${selected.id}">Decline</button>`}</div>
              </section>` : `<section class="detail glass empty">Nobody here.</section>`}
          </div>`,
      };
    },

    firewall() {
      const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
      const left = mine ? Math.max(0, Kit.minutesLeft(mine.expires)) : 0;
      const circumference = 2 * Math.PI * 54;
      return {
        title: "Whitelist",
        body: `
          <header class="page-head"><h1>RDP whitelist</h1><p class="muted">Addresses that may open Remote Desktop to the server, for ${data.whitelistMinutes} minutes at a time.</p></header>
          <div class="split">
            <section class="glass panel me-panel">
              <div class="countdown"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="54"/><circle class="value" cx="60" cy="60" r="54"
                stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - left / data.whitelistMinutes)}"/></svg><div><strong>${left}</strong><small>min left</small></div></div>
              <div><p class="muted">Your address</p><div class="big-ip">${data.myIp}</div>
                <button class="button glow" data-action="allow-me">${Kit.icon("shield")} ${mine ? "Extend" : "Open"} for ${data.whitelistMinutes} minutes</button></div>
            </section>
            <form class="glass panel" data-form="allow-ip">
              <h2>Someone else's address</h2>
              <div class="field"><input name="ip" placeholder=" " class="mono"><label>IPv4 address</label></div>
              <p class="muted small">As Windows Firewall takes it: no leading zeros.</p>
              <button class="button">${Kit.icon("plus")} Allow for ${data.whitelistMinutes} minutes</button>
            </form>
          </div>
          <section class="glass panel">
            <h2>Allowed now</h2>
            <div class="ip-list">${data.whitelist.map((entry, index) => {
              const remaining = Kit.minutesLeft(entry.expires);
              return `
                <div class="ip-row">
                  <span class="ip-icon">${Kit.icon("globe")}</span>
                  <div><strong class="mono">${entry.ip}</strong><small class="muted">Added by ${entry.by}, ${Kit.relative(entry.added)}</small></div>
                  <div class="ip-time"><div class="meter"><span style="width:${Math.max(0, Math.min(100, remaining / data.whitelistMinutes * 100))}%"></span></div>
                    <small class="muted">${remaining > 0 ? `${remaining} min left` : entry.connected ? "Expired · still connected" : "Expired"}</small></div>
                  <button class="button small" data-action="remove-ip" data-index="${index}">${Kit.icon("trash")} Remove</button>
                </div>`;
            }).join("")}</div>
          </section>`,
      };
    },

    profile(route) {
      const section = route.query.get("section") || "account";
      const link = (key, iconName, label) => `<a class="settings-link" ${section === key ? `aria-current="page"` : ""} href="${Kit.link("profile", "", { section: key })}">${Kit.icon(iconName)} ${label}</a>`;
      const sections = {
        account: `
          <div class="profile-head">${T.avatar(T.me.name, "huge")}<div><h2>${T.me.name}</h2><p class="muted">${T.me.roles.join(" · ")}</p></div></div>
          <dl class="facts"><dt>Member since</dt><dd>${Kit.date(T.me.created)}</dd><dt>Last sign-in</dt><dd>${T.me.lastLogin ? Kit.relative(T.me.lastLogin) : "Now"}</dd><dt>Roles</dt><dd>${T.me.roles.join(", ")}</dd></dl>
          <p class="muted small">Your roles are set by an admin.</p>`,
        security: `
          <form class="stack" data-form="password">
            <h2>${Kit.icon("lock")} Password</h2>
            <div class="field"><input type="password" name="current" placeholder=" "><label>Current password</label></div>
            <div class="field"><input type="password" name="new" placeholder=" "><label>New password</label></div>
            <div class="field"><input type="password" name="repeat" placeholder=" "><label>Repeat it</label></div>
            <button class="button glow">Change password</button>
          </form>
          <div class="stack"><h2>${Kit.icon("key")} Secret key</h2><p class="muted">It resets your password if you forget it. A new one replaces the old one at once.</p>
            <button class="button" data-action="my-key">Make a new secret key</button></div>`,
        appearance: `
          <h2>${Kit.icon("palette")} Theme</h2>
          ${T.themeGroups().map(([heading, entries]) => `<h3 class="theme-group">${heading}</h3><div class="theme-cards">${entries.map(([key, theme]) => `
            <button class="theme-card" aria-pressed="${document.documentElement.dataset.theme === key}" data-action="theme" data-value="${key}">
              <span class="preview" ${T.themeAttributes(key)}><i></i><i></i><i></i></span><strong>${theme.label}</strong><small>${theme.note}</small></button>`).join("")}</div>`).join("")}`,
      };
      return {
        title: "My profile",
        body: `
          <header class="page-head"><h1>My profile</h1></header>
          <div class="settings">
            <nav class="settings-nav glass">${link("account", "user", "Account")}${link("security", "lock", "Security")}${link("appearance", "palette", "Appearance")}</nav>
            <section class="glass panel settings-body">${sections[section] || sections.account}</section>
          </div>`,
      };
    },

    notes() {
      return { title: "Design notes", body: document.getElementById("notes").innerHTML };
    },
  };

  // The viewer: the page dims, the file plays on the left, details and what comes next on the right
  function theaterMode(items, index) {
    const file = items[index];
    return `
      <div class="theater-mode">
        <div class="theater-stage">
          <div class="theater-media">${Kit.preview(file)}</div>
          <aside class="theater-side">
            <header><strong>${Kit.esc(file.name)}</strong><button class="icon-button" data-action="viewer-close" title="Close (Esc)">${Kit.icon("close")}</button></header>
            <p class="muted">${T.meta(file)}</p>
            <p class="muted small">${Kit.esc(file.path)}</p>
            <div class="theater-buttons">
              <button class="button glow" data-action="download-current">${Kit.icon("download")} Download</button>
              <button class="icon-button" data-action="viewer-previous" ${index === 0 ? "disabled" : ""} title="Previous">${Kit.icon("left")}</button>
              <button class="icon-button" data-action="viewer-next" ${index === items.length - 1 ? "disabled" : ""} title="Next">${Kit.icon("right")}</button>
            </div>
            <h3>Up next</h3>
            <div class="up-next">${items.map((item, itemIndex) => `
              <button class="next-item" ${itemIndex === index ? `aria-current="true"` : ""} data-action="viewer-jump" data-index="${itemIndex}">
                ${T.thumbnail(item)}<span><strong>${Kit.esc(item.name)}</strong><small class="muted">${Kit.typeLabel(item)}</small></span></button>`).join("")}</div>
          </aside>
        </div>
      </div>`;
  }

  // ---- Rendering and events

  function render() {
    const route = Kit.route();
    T.viewer.close();
    if (route.view === "login") {
      document.title = "Sign in · Kecske Projects";
      app.innerHTML = T.loginScene();
      return;
    }
    const content = (pages[route.view] || pages.files)(route);
    document.title = `${content.title} · Kecske Projects`;
    const mode = layoutMode();
    // The drawer slides in when it opens, not again on every redraw while it is open
    const drawer = state.drawer ? sidebar(route, false, true) : "";
    state.drawerOpening = false;
    app.innerHTML = `<div class="layout ${mode}">${mode === "phone" ? topbar(route) : sidebar(route, mode === "rail", false)}` +
      `<main class="content">${content.body}</main></div>${drawer}`;
    const drawerLayer = document.querySelector("dialog.drawer");
    if (drawerLayer) {
      drawerLayer.showModal();
      drawerLayer.addEventListener("cancel", () => {
        state.drawer = false;
      });
      // Only while it is still on the page: a redraw may have put a new drawer in its place
      drawerLayer.addEventListener("close", () => {
        if (drawerLayer.isConnected) {
          state.drawer = false;
        }
      });
    }
    document.querySelectorAll(".side-scroll [aria-current]").forEach((current) => current.scrollIntoView({ block: "nearest" }));
    T.renderUploads();
  }

  // A popover sits in the top layer, so the theme list is placed by its button: above it, or beside the rail
  document.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open" || !event.target.matches(".theme-menu")) {
      return;
    }
    const button = document.querySelector(`[popovertarget="${event.target.id}"]`).getBoundingClientRect();
    const beside = event.target.classList.contains("beside");
    event.target.style.left = `${beside ? button.right + 14 : button.left}px`;
    event.target.style.bottom = `${document.documentElement.clientHeight - (beside ? button.bottom : button.top - 8)}px`;
  }, true);

  function openEntry(index) {
    const entry = state.listed[index];
    if (entry.kind === "folder") {
      location.hash = Kit.link("files", entry.path);
      return;
    }
    const files = state.listed.filter((item) => item.kind === "file");
    T.viewer.open(files, files.indexOf(entry), theaterMode);
  }

  document.addEventListener("click", (event) => {
    if (event.target.matches("dialog.drawer") && T.isBackdropClick(event)) {
      event.target.close();
      return;
    }
    const target = event.target.closest("[data-action], [data-mode], .media-row, .card-item");
    if (!target || T.handleClick(event, target, render)) {
      return;
    }
    switch (target.dataset.action) {
      case "collapse":
        state.collapsed = true;
        Kit.store("lobby-collapsed", "1");
        render();
        break;
      case "expand":
        // A folded sidebar unfolds; where the width forces the rail, the full sidebar opens as a drawer
        if (tabletQuery.matches) {
          state.drawer = true;
          state.drawerOpening = true;
        } else {
          state.collapsed = false;
          Kit.store("lobby-collapsed", "0");
        }
        render();
        break;
      case "drawer-open":
        state.drawer = true;
        state.drawerOpening = true;
        render();
        break;
      case "drawer-close":
        state.drawer = false;
        render();
        break;
      case "tree-toggle":
        if (state.openTrees.has(target.dataset.path)) {
          state.openTrees.delete(target.dataset.path);
        } else {
          state.openTrees.add(target.dataset.path);
        }
        render();
        break;
      case "upload":
        T.openUploadDialog(Kit.route().path);
        break;
      case "download":
        Kit.toast(`Downloading ${state.listed[Number(target.dataset.index)].name}`);
        break;
      default:
        if (target.matches(".media-row, .card-item")) {
          openEntry(Number(target.dataset.index));
        }
    }
  });

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    T.handleSubmit(event.target, render);
  });

  document.addEventListener("keydown", (event) => {
    if (T.handleKey(event)) {
      return;
    }
    if (event.key === "Enter" && event.target instanceof Element && event.target.matches(".media-row, .card-item")) {
      openEntry(Number(event.target.dataset.index));
    }
  });

  const currentFolder = () => (Kit.route().view === "files" ? Kit.route().path : "");
  T.enableFileDrop(currentFolder, (folder) => {
    if (currentFolder() === folder && !T.viewer.isOpen) {
      render();
    }
  });

  window.addEventListener("hashchange", () => {
    state.drawer = false;
    render();
    window.scrollTo(0, 0);
  });
  // Crossing a width's limit redraws the navigation for it
  phoneQuery.addEventListener("change", () => {
    state.drawer = false;
    render();
  });
  tabletQuery.addEventListener("change", () => {
    state.drawer = false;
    render();
  });
  T.applyTheme();
  render();
})();
