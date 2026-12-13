// Columns: Theater as a multi-column explorer. Each folder opens a column to its right, a file opens a preview column
(function () {
  "use strict";

  const data = window.MockData;
  const T = window.TheaterKit;
  const app = document.getElementById("app");
  const state = { pageSize: 14, themeMenu: false };

  // ---- The icon rail

  function rail(route) {
    const item = (href, view, iconName, label, extra) =>
      `<a class="rail-item ${route.view === view ? "active" : ""}" href="${href}" title="${label}">${Kit.icon(iconName)}<span>${label}</span>${extra || ""}</a>`;
    return `
      <nav class="rail">
        <a class="rail-logo" href="#/files" title="Kecske Projects">K</a>
        ${item("#/files", "files", "files", "Library")}
        ${item("#/admin", "admin", "users", "People", T.pendingCount() ? `<span class="dot">${T.pendingCount()}</span>` : "")}
        ${item("#/firewall", "firewall", "shield", "Whitelist")}
        ${item("#/notes", "notes", "info", "Notes")}
        <span class="rail-spacer"></span>
        <div class="rail-theme">
          <button class="rail-item" data-action="theme-menu" title="Theme">${Kit.icon("palette")}<span>Theme</span></button>
          ${state.themeMenu ? `<div class="theme-pop glass">${T.themeDots()}</div>` : ""}
        </div>
        <a class="rail-avatar ${route.view === "profile" ? "active" : ""}" href="#/profile" title="My profile">${T.avatar(T.me.name, "small")}</a>
        <a class="rail-item" href="#/login" title="Sign out">${Kit.icon("logout")}<span>Sign out</span></a>
      </nav>`;
  }

  // A column's own pager: each column keeps its page in the hash as p<depth>
  function columnPager(result, depth) {
    if (result.pages <= 1) {
      return `<footer class="column-foot muted">${result.total} items</footer>`;
    }
    const route = Kit.route();
    const go = (page) => {
      const query = Object.fromEntries(route.query);
      query[`p${depth}`] = page;
      return Kit.link(route.view, route.path, query);
    };
    return `<footer class="column-foot">
      <a class="page-link small" ${result.page === 1 ? `aria-disabled="true"` : ""} href="${go(result.page - 1)}">${Kit.icon("left")}</a>
      <span class="muted">Page ${result.page} of ${result.pages}</span>
      <a class="page-link small" ${result.page === result.pages ? `aria-disabled="true"` : ""} href="${go(result.page + 1)}">${Kit.icon("right")}</a></footer>`;
  }

  // ---- Library: one column per folder on the path, then the preview

  function library(route) {
    const segments = route.path ? route.path.split("/") : [];
    const selectedFile = route.query.get("file");
    const paths = [""].concat(segments.map((_, index) => segments.slice(0, index + 1).join("/")));
    state.columns = [];

    const columns = paths.map((path, depth) => {
      const result = Kit.paginate(Kit.listing(path), Number(route.query.get(`p${depth}`)) || 1, state.pageSize);
      state.columns[depth] = result.items;
      const nextSegment = segments[depth];
      const rows = result.items.map((entry, index) => {
        const selected = entry.kind === "folder" ? entry.name === nextSegment : depth === paths.length - 1 && entry.name === selectedFile;
        return `
          <button class="entry ${selected ? "selected" : ""} ${entry.kind}" data-action="entry" data-depth="${depth}" data-index="${index}">
            ${T.thumbnail(entry, "mini")}
            <span class="entry-text"><strong>${Kit.esc(entry.name)}</strong><small>${entry.kind === "folder" ? `${entry.count} items` : `${Kit.typeLabel(entry)} · ${Kit.size(entry.size)}`}</small></span>
            ${entry.kind === "folder" ? `<span class="entry-arrow">${Kit.icon("right")}</span>` : ""}
          </button>`;
      }).join("");
      const title = depth === 0 ? "Library" : segments[depth - 1];
      return `
        <section class="column" data-path="${Kit.esc(path)}">
          <header class="column-head"><strong>${Kit.esc(title)}</strong>${path ? `<button class="icon-button small-icon" data-action="upload" data-path="${Kit.esc(path)}" title="Upload into ${Kit.esc(title)}">${Kit.icon("upload")}</button>` : ""}</header>
          <div class="column-body">${rows || `<p class="empty">Empty folder</p>`}</div>
          ${columnPager(result, depth)}
        </section>`;
    });

    const files = state.columns[paths.length - 1].filter((entry) => entry.kind === "file");
    const file = files.find((entry) => entry.name === selectedFile);
    state.previewFiles = files;
    const previewColumn = file ? `
      <section class="column preview-column">
        <header class="column-head"><strong>Preview</strong><button class="icon-button small-icon" data-action="close-preview" title="Close">${Kit.icon("close")}</button></header>
        <div class="preview-body">
          <div class="preview-media">${Kit.preview(file)}</div>
          <h2>${Kit.esc(file.name)}</h2>
          <dl class="facts">
            <dt>Type</dt><dd>${Kit.typeLabel(file)}</dd>
            <dt>Size</dt><dd>${Kit.size(file.size)}</dd>
            <dt>Added</dt><dd>${Kit.dateTime(file.created)}</dd>
            ${file.width ? `<dt>Picture</dt><dd>${file.width} × ${file.height}</dd>` : ""}
            <dt>Folder</dt><dd>${Kit.esc(route.path)}</dd>
          </dl>
          <div class="preview-actions">
            <button class="button glow" data-action="fullscreen">${Kit.icon("expand")} Fullscreen</button>
            <button class="button" data-action="download-selected">${Kit.icon("download")} Download</button>
          </div>
        </div>
      </section>` : "";

    return {
      title: route.path ? segments[segments.length - 1] : "Library",
      head: `
        <nav class="path"><a href="#/files">${Kit.icon("home")}</a>${segments.map((segment, index) =>
          `<span>/</span><a href="${Kit.link("files", segments.slice(0, index + 1).join("/"))}">${Kit.esc(segment)}</a>`).join("")}${file ? `<span>/</span><b>${Kit.esc(file.name)}</b>` : ""}</nav>
        <span class="muted small hint">↑ ↓ choose a file · ← back a folder · Enter plays fullscreen · drop files on a column to upload there</span>`,
      body: `<div class="columns">${columns.join("")}${previewColumn}</div>`,
    };
  }

  // ---- People: filters, the people, the selected person, as columns too

  function people(route) {
    const filter = route.query.get("filter") || "all";
    const filters = {
      all: { label: "Everyone", test: () => true },
      pending: { label: "Waiting for approval", test: (user) => !user.approved },
      admins: { label: "Admins", test: (user) => user.roles.includes("Admin") },
      friends: { label: "Friends", test: (user) => user.roles.includes("Friends") },
      family: { label: "Family", test: (user) => user.roles.includes("Family") },
    };
    const users = data.users.filter(filters[filter].test).sort((a, b) => Number(a.approved) - Number(b.approved));
    const result = Kit.paginate(users, Number(route.query.get("p1")) || 1, state.pageSize);
    const selected = data.users.find((user) => String(user.id) === route.query.get("user"));

    return {
      title: "People",
      head: `<nav class="path"><b>People</b>${selected ? `<span>/</span><b>${selected.name}</b>` : ""}</nav>`,
      body: `<div class="columns">
        <section class="column narrow">
          <header class="column-head"><strong>Groups</strong></header>
          <div class="column-body">${Object.entries(filters).map(([key, item]) => `
            <a class="entry ${filter === key ? "selected" : ""}" href="${Kit.link("admin", "", { filter: key })}">
              <span class="entry-icon">${Kit.icon(key === "pending" ? "clock" : key === "admins" ? "shield" : "users")}</span>
              <span class="entry-text"><strong>${item.label}</strong><small>${data.users.filter(item.test).length} accounts</small></span>
              ${key === "pending" && T.pendingCount() ? `<span class="dot">${T.pendingCount()}</span>` : `<span class="entry-arrow">${Kit.icon("right")}</span>`}
            </a>`).join("")}</div>
        </section>
        <section class="column">
          <header class="column-head"><strong>${filters[filter].label}</strong></header>
          <div class="column-body">${result.items.map((user) => `
            <a class="entry ${selected && selected.id === user.id ? "selected" : ""}" href="${Kit.link("admin", "", Object.assign(Object.fromEntries(route.query), { user: user.id }))}">
              ${T.avatar(user.name, "small")}
              <span class="entry-text"><strong>${user.name}</strong><small>${user.approved ? user.roles.join(", ") || "No roles" : "Waiting for approval"}</small></span>
              <span class="entry-arrow">${Kit.icon("right")}</span>
            </a>`).join("") || `<p class="empty">Nobody here</p>`}</div>
          ${columnPager(result, 1)}
        </section>
        ${selected ? `
          <section class="column preview-column">
            <header class="column-head"><strong>${selected.name}</strong></header>
            <div class="preview-body">
              <div class="person-card">${T.avatar(selected.name, "large")}<div><h2>${selected.name}</h2>
                <span class="status ${selected.approved ? "ok" : "warn"}">${selected.approved ? "Approved" : "Waiting for approval"}</span></div></div>
              <dl class="facts">
                <dt>Registered</dt><dd>${Kit.dateTime(selected.created)}</dd>
                <dt>Last seen</dt><dd>${selected.lastLogin ? Kit.relative(selected.lastLogin) : "Never signed in"}</dd>
              </dl>
              <h3>Roles</h3>
              ${T.roleToggles(selected, selected.approved ? selected.roles : ["Friends"])}
              <div class="preview-actions">${selected.approved
                ? `<button class="button glow" data-action="save-roles" data-user="${selected.id}">Save roles</button>
                   <button class="button" data-action="new-key" data-user="${selected.id}">${Kit.icon("key")} New secret key</button>`
                : `<button class="button glow" data-action="approve" data-user="${selected.id}">${Kit.icon("check")} Approve</button>
                   <button class="button danger" data-action="decline" data-user="${selected.id}">Decline</button>`}</div>
            </div>
          </section>` : `<section class="column placeholder"><p class="muted">Pick someone to see their account.</p></section>`}
      </div>`,
    };
  }

  function whitelist(route) {
    const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
    const selectedIndex = route.query.get("ip") === null ? -1 : Number(route.query.get("ip"));
    const selected = data.whitelist[selectedIndex];
    const left = (entry) => Kit.minutesLeft(entry.expires);
    return {
      title: "Whitelist",
      head: `<nav class="path"><b>RDP whitelist</b>${selected ? `<span>/</span><b class="mono">${selected.ip}</b>` : ""}</nav>`,
      body: `<div class="columns">
        <section class="column">
          <header class="column-head"><strong>You</strong></header>
          <div class="preview-body">
            <p class="muted">Your address</p>
            <div class="big-ip">${data.myIp}</div>
            <div class="meter big"><span style="width:${mine ? Math.max(0, left(mine)) / data.whitelistMinutes * 100 : 0}%"></span></div>
            <p class="muted">${mine ? `${Math.max(0, left(mine))} of ${data.whitelistMinutes} minutes left` : "Not on the whitelist"}</p>
            <button class="button glow" data-action="allow-me">${Kit.icon("shield")} ${mine ? "Extend" : "Open"} for ${data.whitelistMinutes} minutes</button>
            <form class="other" data-form="allow-ip">
              <p class="muted">Someone else's address</p>
              <div class="field"><input name="ip" placeholder=" " class="mono"><label>IPv4 address</label></div>
              <button class="button">${Kit.icon("plus")} Allow</button>
            </form>
          </div>
        </section>
        <section class="column">
          <header class="column-head"><strong>Allowed now</strong></header>
          <div class="column-body">${data.whitelist.map((entry, index) => `
            <a class="entry ${index === selectedIndex ? "selected" : ""}" href="${Kit.link("firewall", "", { ip: index })}">
              <span class="entry-icon">${Kit.icon("globe")}</span>
              <span class="entry-text"><strong class="mono">${entry.ip}</strong><small>${left(entry) > 0 ? `${left(entry)} min left` : entry.connected ? "Expired · connected" : "Expired"} · ${entry.by}</small></span>
              <span class="entry-arrow">${Kit.icon("right")}</span>
            </a>`).join("")}</div>
          <footer class="column-foot muted">${data.whitelist.length} addresses</footer>
        </section>
        ${selected ? `
          <section class="column preview-column">
            <header class="column-head"><strong class="mono">${selected.ip}</strong></header>
            <div class="preview-body">
              <dl class="facts">
                <dt>Added by</dt><dd>${selected.by}</dd>
                <dt>Added</dt><dd>${Kit.relative(selected.added)}</dd>
                <dt>Expires</dt><dd>${Kit.relative(selected.expires)}</dd>
                <dt>Connection</dt><dd>${selected.connected ? "Open RDP connection" : "None"}</dd>
              </dl>
              <div class="meter big"><span style="width:${Math.max(0, Math.min(100, left(selected) / data.whitelistMinutes * 100))}%"></span></div>
              <p class="muted small">${left(selected) <= 0 && selected.connected ? "Expired, but kept until its connection closes." : "Removed from the rule when its time runs out."}</p>
              <div class="preview-actions"><button class="button danger" data-action="remove-ip" data-index="${selectedIndex}">${Kit.icon("trash")} Remove now</button></div>
            </div>
          </section>` : `<section class="column placeholder"><p class="muted">Pick an address for its details.</p></section>`}
      </div>`,
    };
  }

  function profile(route) {
    const section = route.query.get("section") || "account";
    const sections = { account: ["user", "Account"], security: ["lock", "Security"], appearance: ["palette", "Appearance"] };
    const content = {
      account: `<div class="person-card">${T.avatar(T.me.name, "large")}<div><h2>${T.me.name}</h2><p class="muted">${T.me.roles.join(" · ")}</p></div></div>
        <dl class="facts"><dt>Member since</dt><dd>${Kit.date(T.me.created)}</dd><dt>Last sign-in</dt><dd>${T.me.lastLogin ? Kit.relative(T.me.lastLogin) : "Now"}</dd></dl>
        <p class="muted small">Your roles are set by an admin.</p>`,
      security: `<form class="stack" data-form="password"><h3>Password</h3>
          <div class="field"><input type="password" name="current" placeholder=" "><label>Current password</label></div>
          <div class="field"><input type="password" name="new" placeholder=" "><label>New password</label></div>
          <div class="field"><input type="password" name="repeat" placeholder=" "><label>Repeat it</label></div>
          <button class="button glow">Change password</button></form>
        <div class="stack"><h3>Secret key</h3><p class="muted">It resets your password if you forget it; a new one replaces the old one at once.</p>
          <button class="button" data-action="my-key">Make a new secret key</button></div>`,
      appearance: `<h3>Theme</h3><div class="theme-list">${Object.entries(T.themes).map(([key, theme]) => `
        <button class="entry ${document.documentElement.dataset.theme === key ? "selected" : ""}" data-action="theme" data-value="${key}">
          <span class="theme-dot">${T.swatch(key)}</span><span class="entry-text"><strong>${theme.label}</strong><small>${theme.note}</small></span></button>`).join("")}</div>`,
    };
    return {
      title: "My profile",
      head: `<nav class="path"><b>My profile</b><span>/</span><b>${sections[section][1]}</b></nav>`,
      body: `<div class="columns">
        <section class="column narrow">
          <header class="column-head"><strong>${T.me.name}</strong></header>
          <div class="column-body">${Object.entries(sections).map(([key, [iconName, label]]) => `
            <a class="entry ${section === key ? "selected" : ""}" href="${Kit.link("profile", "", { section: key })}">
              <span class="entry-icon">${Kit.icon(iconName)}</span><span class="entry-text"><strong>${label}</strong></span><span class="entry-arrow">${Kit.icon("right")}</span></a>`).join("")}</div>
        </section>
        <section class="column preview-column"><header class="column-head"><strong>${sections[section][1]}</strong></header><div class="preview-body">${content[section]}</div></section>
      </div>`,
    };
  }

  const pages = {
    files: library,
    admin: people,
    firewall: whitelist,
    profile: profile,
    notes: () => ({ title: "Design notes", head: `<nav class="path"><b>Design notes</b></nav>`, body: `<div class="notes-wrap">${document.getElementById("notes").innerHTML}</div>` }),
  };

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
    app.innerHTML = `<div class="layout">${rail(route)}<main class="content"><header class="topline">${content.head}</header>${content.body}</main></div>`;
    const columns = document.querySelector(".columns");
    columns?.scrollTo({ left: columns.scrollWidth });
    document.querySelectorAll(".column-body .selected").forEach((element) => element.scrollIntoView({ block: "nearest" }));
    T.renderUploads();
  }

  function selectFile(name) {
    const route = Kit.route();
    const query = Object.fromEntries(route.query);
    if (name) {
      query.file = name;
    } else {
      delete query.file;
    }
    location.hash = Kit.link("files", route.path, query);
  }

  function openEntry(depth, index) {
    const entry = state.columns[depth][index];
    if (entry.kind === "folder") {
      // Opening a folder drops the deeper columns and their pages
      const route = Kit.route();
      const query = Object.fromEntries(Array.from(route.query).filter(([key]) => /^p\d+$/.test(key) && Number(key.slice(1)) <= depth));
      location.hash = Kit.link("files", entry.path, query);
      return;
    }
    const folder = entry.path.slice(0, entry.path.lastIndexOf("/"));
    const route = Kit.route();
    if (folder === route.path) {
      selectFile(entry.name);
    } else {
      location.hash = Kit.link("files", folder, { file: entry.name });
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode]");
    if (state.themeMenu && !event.target.closest(".rail-theme")) {
      state.themeMenu = false;
      document.querySelector(".theme-pop")?.remove();
    }
    if (!target || T.handleClick(event, target, render)) {
      return;
    }
    switch (target.dataset.action) {
      case "theme-menu":
        state.themeMenu = !state.themeMenu;
        render();
        break;
      case "entry":
        openEntry(Number(target.dataset.depth), Number(target.dataset.index));
        break;
      case "close-preview":
        selectFile(null);
        break;
      case "fullscreen": {
        const name = Kit.route().query.get("file");
        T.viewer.open(state.previewFiles, state.previewFiles.findIndex((file) => file.name === name), T.lightbox);
        break;
      }
      case "download-selected":
        Kit.toast(`Downloading ${Kit.route().query.get("file")}`);
        break;
      case "upload":
        state.uploadFolder = target.dataset.path;
        T.openUploadDialog(target.dataset.path);
        break;
    }
  });

  document.addEventListener("dblclick", (event) => {
    const entry = event.target.closest(".entry.file");
    if (entry) {
      const name = Kit.route().query.get("file");
      T.viewer.open(state.previewFiles, Math.max(0, state.previewFiles.findIndex((file) => file.name === name)), T.lightbox);
    }
  });

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    T.handleSubmit(event.target, render);
  });

  // ↑ ↓ choose among the files of the last column, ← goes back a folder, Enter plays fullscreen
  document.addEventListener("keydown", (event) => {
    if (T.handleKey(event) || Kit.route().view !== "files" || (event.target instanceof Element && event.target.matches("input"))) {
      return;
    }
    const route = Kit.route();
    const files = state.previewFiles || [];
    const current = files.findIndex((file) => file.name === route.query.get("file"));
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = files[Math.max(0, Math.min(files.length - 1, current + (event.key === "ArrowDown" ? 1 : -1)))];
      if (next) {
        selectFile(next.name);
      }
    } else if (event.key === "ArrowLeft" && route.path) {
      location.hash = Kit.link("files", route.path.split("/").slice(0, -1).join("/"));
    } else if (event.key === "Enter" && current >= 0) {
      T.viewer.open(files, current, T.lightbox);
    }
  });

  // Files dropped on a column go into that column's folder
  function columnAt(event) {
    return event.target instanceof Element ? event.target.closest(".column[data-path]") : null;
  }
  document.addEventListener("dragover", (event) => {
    const column = columnAt(event);
    if (!Kit.isFileDrag(event) || !column || !column.dataset.path) {
      return;
    }
    event.preventDefault();
    document.querySelectorAll(".column.drop-here").forEach((element) => element !== column && element.classList.remove("drop-here"));
    column.classList.add("drop-here");
  });
  document.addEventListener("dragleave", (event) => {
    if (!event.relatedTarget || !columnAt({ target: event.relatedTarget })) {
      document.querySelectorAll(".column.drop-here").forEach((element) => element.classList.remove("drop-here"));
    }
  });
  document.addEventListener("drop", (event) => {
    const column = columnAt(event);
    if (!Kit.isFileDrag(event) || !column || !column.dataset.path) {
      return;
    }
    event.preventDefault();
    column.classList.remove("drop-here");
    T.startUploads(event.dataTransfer.files, column.dataset.path, () => render());
  });
  document.getElementById("file-input").addEventListener("change", (event) => {
    T.startUploads(event.target.files, state.uploadFolder || Kit.route().path, () => render());
    event.target.value = "";
  });

  window.addEventListener("hashchange", render);
  T.applyTheme();
  render();
})();
