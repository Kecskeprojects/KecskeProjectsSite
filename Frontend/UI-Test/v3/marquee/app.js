// Marquee: Theater with the colors turned around. A bright gradient band carries each page's headline content,
// the body stays calm, a floating dock navigates, files group by month, and the viewer slides up as a sheet
(function () {
  "use strict";

  const data = window.MockData;
  const T = window.TheaterKit;
  const app = document.getElementById("app");
  const state = { pageSize: 12, themeMenu: false };

  function dock(route) {
    const item = (href, view, iconName, label, extra) =>
      `<a class="dock-item ${route.view === view ? "active" : ""}" href="${href}">${Kit.icon(iconName)}<span>${label}</span>${extra || ""}</a>`;
    return `
      <nav class="dock glass">
        ${item("#/files", "files", "files", "Library")}
        ${item("#/admin", "admin", "users", "People", T.pendingCount() ? `<span class="dot">${T.pendingCount()}</span>` : "")}
        ${item("#/firewall", "firewall", "shield", "Whitelist")}
        ${item("#/profile", "profile", "user", "Profile")}
        <span class="dock-gap"></span>
        <div class="dock-theme">
          <button class="dock-item" data-action="theme-menu">${Kit.icon("palette")}<span>Theme</span></button>
          ${state.themeMenu ? `<div class="theme-pop glass">${T.themeDots()}</div>` : ""}
        </div>
        ${item("#/notes", "notes", "info", "Notes")}
        <a class="dock-item" href="#/login">${Kit.icon("logout")}<span>Sign out</span></a>
      </nav>`;
  }

  function band(content) {
    return `
      <header class="band">
        <div class="band-top"><a class="band-mark" href="#/files">KECSKE<span>projects</span></a><span class="band-user">${T.avatar(T.me.name, "small")} ${T.me.name}</span></div>
        <div class="band-content">${content}</div>
        <div class="bulbs">${"<i></i>".repeat(48)}</div>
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
      <a class="page-link" ${result.page === result.pages ? `aria-disabled="true"` : ""} href="${go(result.page + 1)}">${Kit.icon("right")}</a></nav>`;
  }

  // ---- Pages

  const pages = {
    files(route) {
      const path = route.path;
      const sort = route.query.get("sort") || "newest";
      const segments = path ? path.split("/") : [];
      const category = segments[0] || "";
      const entries = Kit.listing(path);
      const folders = entries.filter((entry) => entry.kind === "folder");
      const sorters = { newest: (a, b) => b.created - a.created, name: (a, b) => a.name.localeCompare(b.name), size: (a, b) => b.size - a.size };
      const files = entries.filter((entry) => entry.kind === "file").sort(sorters[sort] || sorters.newest);
      const result = Kit.paginate(files, Number(route.query.get("page")) || 1, state.pageSize);
      state.listed = result.items;

      // The page's files in groups: by month when newest first, by letter by name; no groups by size
      const groupOf = (file) => sort === "name" ? file.name.charAt(0).toUpperCase()
        : sort === "size" ? "Largest first" : file.created.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      const groups = [];
      result.items.forEach((file, index) => {
        const key = groupOf(file);
        if (!groups.length || groups[groups.length - 1].key !== key) {
          groups.push({ key: key, items: [] });
        }
        groups[groups.length - 1].items.push({ file: file, index: index });
      });
      const node = data.tree[category];

      return {
        title: path ? segments[segments.length - 1] : "Library",
        band: `
          <div class="band-title">
            <div>
              ${segments.length > 1 ? `<nav class="crumbs">${segments.slice(0, -1).map((segment, index) =>
                `<a href="${Kit.link("files", segments.slice(0, index + 1).join("/"))}">${Kit.esc(segment)}</a> /`).join(" ")}</nav>` : ""}
              <h1>${path ? Kit.esc(segments[segments.length - 1]) : "Now showing"}</h1>
              <p>${path ? `${entries.length} items${node && segments.length === 1 ? ` · open to ${node.roles.length ? node.roles.join(", ") : "everyone"}` : ""}` : "Pick a category to see what's on."}</p>
            </div>
            ${path ? `<button class="band-button" data-action="upload">${Kit.icon("upload")} Upload here</button>` : ""}
          </div>
          <div class="band-tabs">
            <a class="band-tab ${!path ? "active" : ""}" href="#/files">All</a>
            ${data.categories.map((name) => `<a class="band-tab ${category === name ? "active" : ""}" href="${Kit.link("files", name)}">${name}<small>${Kit.listing(name).length}</small></a>`).join("")}
          </div>`,
        body: `
          ${folders.length ? `
            <h2 class="section-title">${path ? "Folders" : "Categories"}</h2>
            <div class="shelf">${folders.map((folder) => `
              <a class="shelf-item" href="${Kit.link("files", folder.path)}">${T.thumbnail(folder)}<strong>${Kit.esc(folder.name)}</strong><small class="muted">${folder.count} items</small></a>`).join("")}</div>` : ""}
          ${path && files.length ? `
            <div class="section-head">
              <h2 class="section-title">Files</h2>
              <div class="pills small">${Object.entries({ newest: "By month", name: "By name", size: "By size" }).map(([key, label]) =>
                `<a class="pill" ${sort === key ? `aria-current="true"` : ""} href="${Kit.link("files", path, { sort: key })}">${label}</a>`).join("")}</div>
            </div>
            ${groups.map((group) => `
              <section class="group">
                <h3 class="group-title"><span>${group.key}</span><small class="muted">${group.items.length}</small></h3>
                <div class="group-rows">${group.items.map(({ file, index }) => `
                  <article class="media-row" data-index="${index}" tabindex="0">
                    ${T.thumbnail(file)}
                    <div class="media-info"><h3>${Kit.esc(file.name)}</h3><p class="muted">${T.meta(file)}</p></div>
                    <button class="icon-button" data-action="download" data-index="${index}" title="Download">${Kit.icon("download")}</button>
                  </article>`).join("")}</div>
              </section>`).join("")}
            ${pager(result, "files", path, sort !== "newest" ? { sort: sort } : {})}` : path ? `<p class="empty">No files here yet. Drop some on the page.</p>` : ""}`,
      };
    },

    admin(route) {
      const filter = route.query.get("filter") || "all";
      const pending = data.users.filter((user) => !user.approved);
      const members = data.users.filter((user) => user.approved && (filter === "all" || user.roles.includes("Admin")));
      const result = Kit.paginate(members, Number(route.query.get("page")) || 1, 10);
      return {
        title: "People",
        band: `
          <div class="band-title"><div><h1>People</h1><p>${pending.length ? `${pending.length} waiting at the door` : "Nobody waiting"} · ${members.length} members</p></div></div>
          ${pending.length ? `<div class="requests">${pending.map((user) => `
            <article class="request">
              <div class="request-head">${T.avatar(user.name)}<div><strong>${user.name}</strong><small>Registered ${Kit.relative(user.created)}</small></div></div>
              ${T.roleToggles(user, ["Friends"])}
              <div class="request-actions">
                <button class="band-button small" data-action="approve" data-user="${user.id}">${Kit.icon("check")} Approve</button>
                <button class="band-button small ghost" data-action="decline" data-user="${user.id}">Decline</button>
              </div>
            </article>`).join("")}</div>` : ""}`,
        body: `
          <div class="section-head"><h2 class="section-title">Members</h2>
            <div class="pills small">
              <a class="pill" ${filter === "all" ? `aria-current="true"` : ""} href="${Kit.link("admin", "", { filter: "all" })}">All</a>
              <a class="pill" ${filter === "admins" ? `aria-current="true"` : ""} href="${Kit.link("admin", "", { filter: "admins" })}">Admins</a>
            </div></div>
          <div class="member-list">${result.items.map((user) => `
            <article class="member">
              ${T.avatar(user.name)}
              <div class="member-text"><strong>${user.name}</strong><small class="muted">${user.lastLogin ? `Seen ${Kit.relative(user.lastLogin)}` : "Never signed in"}</small></div>
              <div class="tags">${user.roles.map((role) => `<span class="tag">${role}</span>`).join("")}</div>
              <button class="button small" data-action="roles" data-user="${user.id}">${Kit.icon("edit")} Roles</button>
              <button class="button small" data-action="new-key" data-user="${user.id}">${Kit.icon("key")} New key</button>
            </article>`).join("")}</div>
          ${pager(result, "admin", "", { filter: filter })}`,
      };
    },

    firewall() {
      const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
      const left = mine ? Math.max(0, Kit.minutesLeft(mine.expires)) : 0;
      return {
        title: "Whitelist",
        band: `
          <div class="band-title whitelist-band">
            <div><p class="band-label">Your address</p><h1 class="mono">${data.myIp}</h1>
              <p>${mine ? `Open for ${left} more minutes, until ${mine.expires.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Not open for Remote Desktop"}</p></div>
            <div class="band-big-number"><strong>${left}</strong><small>min left</small></div>
          </div>
          <div class="band-row">
            <button class="band-button" data-action="allow-me">${Kit.icon("shield")} ${mine ? "Extend" : "Open"} for ${data.whitelistMinutes} minutes</button>
            <form class="band-form" data-form="allow-ip"><input name="ip" placeholder="Someone else's IPv4 address" class="mono"><button class="band-button ghost">${Kit.icon("plus")} Allow</button></form>
          </div>`,
        body: `
          <h2 class="section-title">Allowed now</h2>
          <div class="ip-cards">${data.whitelist.map((entry, index) => {
            const remaining = Kit.minutesLeft(entry.expires);
            return `
              <article class="ip-card glass">
                <div class="ip-card-head"><strong class="mono">${entry.ip}</strong>${entry.ip === data.myIp ? `<span class="tag">You</span>` : ""}</div>
                <p class="muted small">Added by ${entry.by}, ${Kit.relative(entry.added)}</p>
                <div class="meter"><span style="width:${Math.max(0, Math.min(100, remaining / data.whitelistMinutes * 100))}%"></span></div>
                <div class="ip-card-foot"><span class="status ${remaining > 0 ? "ok" : entry.connected ? "warn" : ""}">${remaining > 0 ? `${remaining} min left` : entry.connected ? "Expired · still connected" : "Expired"}</span>
                  <button class="button small" data-action="remove-ip" data-index="${index}">${Kit.icon("trash")} Remove</button></div>
              </article>`;
          }).join("")}</div>
          <p class="muted small">An address leaves the rule ${data.whitelistMinutes} minutes after it's added, unless an RDP connection from it is still open.</p>`,
      };
    },

    profile() {
      return {
        title: "My profile",
        band: `<div class="band-title profile-band">${T.avatar(T.me.name, "huge")}<div><h1>${T.me.name}</h1><p>${T.me.roles.join(" · ")} · member since ${Kit.date(T.me.created)}</p></div></div>`,
        body: `
          <div class="cards">
            <form class="glass card" data-form="password">
              <h2>${Kit.icon("lock")} Password</h2>
              <div class="field"><input type="password" name="current" placeholder=" "><label>Current password</label></div>
              <div class="field"><input type="password" name="new" placeholder=" "><label>New password</label></div>
              <div class="field"><input type="password" name="repeat" placeholder=" "><label>Repeat it</label></div>
              <button class="button glow">Change password</button>
            </form>
            <div class="glass card">
              <h2>${Kit.icon("key")} Secret key</h2>
              <p class="muted">It resets your password if you forget it. A new one replaces the old one at once.</p>
              <button class="button" data-action="my-key">Make a new secret key</button>
            </div>
            <div class="glass card wide">
              <h2>${Kit.icon("palette")} Theme</h2>
              <div class="theme-cards">${Object.entries(T.themes).map(([key, theme]) => `
                <button class="theme-card ${document.documentElement.dataset.theme === key ? "active" : ""}" data-action="theme" data-value="${key}">
                  <span class="preview" ${T.themeAttributes(key)}><i></i><i></i><i></i></span><strong>${theme.label}</strong><small>${theme.note}</small></button>`).join("")}</div>
            </div>
          </div>`,
      };
    },

    notes() {
      return { title: "Design notes", band: `<div class="band-title"><div><h1>Marquee</h1><p>Design notes</p></div></div>`, body: document.getElementById("notes").innerHTML };
    },
  };

  // The viewer slides up from the bottom as a sheet, with the page's other files in a strip under the details
  function sheet(items, index) {
    const file = items[index];
    return `
      <div class="sheet-backdrop" data-action="viewer-close">
        <section class="sheet">
          <div class="sheet-handle"></div>
          <div class="sheet-media">${Kit.preview(file)}</div>
          <div class="sheet-info">
            <div><h2>${Kit.esc(file.name)}</h2><p class="muted">${T.meta(file)}</p></div>
            <div class="sheet-buttons">
              <button class="icon-button" data-action="viewer-previous" ${index === 0 ? "disabled" : ""} title="Previous">${Kit.icon("left")}</button>
              <button class="icon-button" data-action="viewer-next" ${index === items.length - 1 ? "disabled" : ""} title="Next">${Kit.icon("right")}</button>
              <button class="button glow" data-action="download-current">${Kit.icon("download")} Download</button>
              <button class="icon-button" data-action="viewer-close" title="Close (Esc)">${Kit.icon("close")}</button>
            </div>
          </div>
          <div class="filmstrip">${items.map((item, itemIndex) =>
            `<button class="frame ${itemIndex === index ? "active" : ""}" data-action="viewer-jump" data-index="${itemIndex}" title="${Kit.esc(item.name)}">${T.thumbnail(item)}</button>`).join("")}</div>
        </section>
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
    app.innerHTML = `${band(content.band)}<main class="body">${content.body}</main>${dock(route)}`;
    T.renderUploads();
  }

  function openFile(index) {
    T.viewer.open(state.listed, index, sheet);
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode], .media-row");
    if (state.themeMenu && !event.target.closest(".dock-theme")) {
      state.themeMenu = false;
      document.querySelector(".theme-pop")?.remove();
    }
    if (target?.dataset.action === "viewer-close" && target.classList.contains("sheet-backdrop") && event.target !== target) {
      return;
    }
    if (!target || T.handleClick(event, target, render)) {
      return;
    }
    switch (target.dataset.action) {
      case "theme-menu":
        state.themeMenu = !state.themeMenu;
        render();
        break;
      case "upload":
        T.openUploadDialog(Kit.route().path);
        break;
      case "download":
        Kit.toast(`Downloading ${state.listed[Number(target.dataset.index)].name}`);
        break;
      default:
        if (target.matches(".media-row")) {
          openFile(Number(target.dataset.index));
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
    if (event.key === "Enter" && event.target instanceof Element && event.target.matches(".media-row")) {
      openFile(Number(event.target.dataset.index));
    }
  });

  const currentFolder = () => (Kit.route().view === "files" ? Kit.route().path : "");
  T.enableFileDrop(currentFolder, (folder) => {
    if (currentFolder() === folder && !T.viewer.isOpen) {
      render();
    }
  });

  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo(0, 0);
  });
  T.applyTheme();
  render();
})();
