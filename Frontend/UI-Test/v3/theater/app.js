// Theater: media first. A top bar, rows with large thumbnails, and a fullscreen viewer with a filmstrip
(function () {
  "use strict";

  const data = window.MockData;
  const app = document.getElementById("app");
  const overlay = document.getElementById("overlay");
  const state = { pageSize: 12, uploads: [], viewer: null, dialog: null, menu: null, uploadOpen: false, me: data.currentUser };

  const themes = {
    midnight: { label: "Midnight", note: "Deep blue, violet glow" },
    noir: { label: "Noir", note: "Black and gold" },
    aurora: { label: "Aurora", note: "Teal and pink lights" },
    daylight: { label: "Daylight", note: "Light, for daytime" },
  };

  function applyTheme() {
    document.documentElement.dataset.theme = Kit.stored("th-theme", "midnight");
  }

  const pendingCount = () => data.users.filter((user) => !user.approved).length;
  const initial = (name) => name.charAt(0).toUpperCase();
  const avatar = (name, size) => `<span class="avatar ${size || ""}" style="--hue:${Kit.hash(name) % 360}">${initial(name)}</span>`;

  // ---- Login: a glowing drop falls into the dark, light rings spread, and the glass card rises out of them

  function renderLogin() {
    document.title = "Sign in · Kecske Projects";
    app.innerHTML = `
      <div class="login-scene">
        <div class="aurora"><span></span><span></span><span></span></div>
        <div class="drop"></div>
        <div class="rings"><span></span><span></span><span></span><span></span></div>
        <div class="login-card glass">
          <div class="wordmark">KECSKE<span>projects</span></div>
          <div id="login-form">${loginForm("login")}</div>
        </div>
        <button class="text-button replay" data-action="replay">Replay the intro</button>
      </div>`;
  }

  function loginForm(mode) {
    const back = `<p class="switch"><a href="#" data-mode="login">${Kit.icon("left")} Back to sign in</a></p>`;
    if (mode === "register") {
      return `
        <h1>Join the library</h1>
        <p class="muted">An admin lets new accounts in. You'll get a secret key; keep it, it resets your password.</p>
        <form data-form="register">
          <div class="field"><input name="name" placeholder=" " required><label>User name</label></div>
          <div class="field"><input name="password" type="password" placeholder=" " required><label>Password</label></div>
          <button class="button glow wide">Create account</button>
        </form>${back}`;
    }
    if (mode === "reset") {
      return `
        <h1>Forgot your password?</h1>
        <p class="muted">Your secret key from the registration sets a new one.</p>
        <form data-form="reset">
          <div class="field"><input name="name" placeholder=" " required><label>User name</label></div>
          <div class="field"><input name="key" placeholder=" " required><label>Secret key</label></div>
          <div class="field"><input name="password" type="password" placeholder=" " required><label>New password</label></div>
          <button class="button glow wide">Set the new password</button>
        </form>${back}`;
    }
    if (mode === "registered") {
      return `
        <h1>You're on the list</h1>
        <p class="muted">This is your secret key. It's shown only now, and it's the only way to reset your password.</p>
        ${secretKeyBox(Kit.guid())}
        <p class="muted small">${Kit.icon("clock")} You can sign in once an admin approves the account.</p>${back}`;
    }
    return `
      <h1>Welcome back</h1>
      <form data-form="login">
        <div class="field"><input name="name" placeholder=" " value="kecske"><label>User name</label></div>
        <div class="field"><input name="password" type="password" placeholder=" " value="mockup"><label>Password</label></div>
        <label class="toggle"><input type="checkbox" name="remember"><span></span>Remember this device</label>
        <button class="button glow wide">Sign in</button>
      </form>
      <p class="switch"><a href="#" data-mode="register">New here? Create an account</a><a href="#" data-mode="reset">Forgot password</a></p>`;
  }

  function secretKeyBox(key) {
    return `<div class="secret"><code>${key}</code><button class="icon-button" data-action="copy" data-value="${key}" title="Copy">${Kit.icon("copy")}</button></div>`;
  }

  // ---- The shell: a translucent top bar over the page

  function renderShell(route) {
    const page = pages[route.view] || pages.files;
    const content = page(route);
    document.title = `${content.title} · Kecske Projects`;
    const link = (view, label, extra) => `<a class="nav-link ${route.view === view ? "active" : ""}" href="#/${view}">${label}${extra || ""}</a>`;

    app.innerHTML = `
      <header class="topnav">
        <a class="wordmark small" href="#/files">KECSKE<span>projects</span></a>
        <nav class="nav-links">
          ${link("files", "Library")}
          ${link("admin", "People", pendingCount() ? `<span class="dot">${pendingCount()}</span>` : "")}
          ${link("firewall", "Whitelist")}
        </nav>
        <div class="nav-right">
          <button class="icon-button" data-action="menu" data-value="themes" title="Theme">${Kit.icon("palette")}</button>
          <button class="avatar-button" data-action="menu" data-value="account" title="${state.me.name}">${avatar(state.me.name)}</button>
          ${state.menu === "themes" ? `<div class="menu glass">${Object.entries(themes).map(([key, theme]) =>
            `<button class="menu-item theme-option ${document.documentElement.dataset.theme === key ? "active" : ""}" data-action="theme" data-value="${key}">
              <span class="theme-dot theme-${key}"></span><span><strong>${theme.label}</strong><small>${theme.note}</small></span></button>`).join("")}</div>` : ""}
          ${state.menu === "account" ? `<div class="menu glass">
            <div class="menu-head">${avatar(state.me.name)}<span><strong>${state.me.name}</strong><small>${state.me.roles.join(" · ")}</small></span></div>
            <a class="menu-item" href="#/profile">${Kit.icon("user")} My profile</a>
            <a class="menu-item" href="#/notes">${Kit.icon("info")} Design notes</a>
            <a class="menu-item" href="#/login">${Kit.icon("logout")} Sign out</a></div>` : ""}
        </div>
      </header>
      <main class="content">${content.body}</main>`;
    renderUploads();
  }

  function pager(result, view, path, query) {
    if (result.pages <= 1) {
      return "";
    }
    const go = (page) => Kit.link(view, path, Object.assign({}, query, { page: page }));
    return `
      <nav class="pager">
        <a class="page ${result.page === 1 ? "disabled" : ""}" href="${go(result.page - 1)}">${Kit.icon("left")}</a>
        ${Kit.pageList(result.page, result.pages).map((item) => item === "…" ? `<span class="gap">…</span>`
          : `<a class="page ${item === result.page ? "current" : ""}" href="${go(item)}">${item}</a>`).join("")}
        <a class="page ${result.page === result.pages ? "disabled" : ""}" href="${go(result.page + 1)}">${Kit.icon("right")}</a>
      </nav>
      <p class="pager-note">${result.from}–${result.to} of ${result.total}</p>`;
  }

  function thumbnail(entry) {
    if (entry.kind === "folder") {
      const inside = Kit.listing(entry.path).filter((item) => item.kind === "file").slice(0, 3);
      return `<div class="thumb folder-thumb">${inside.map((item) => `<span>${Kit.picture(item.name, "art")}</span>`).join("")}${Kit.icon("folder", "corner")}</div>`;
    }
    switch (entry.type) {
      case "video":
        return `<div class="thumb">${Kit.picture(entry.name, "art")}<span class="play">${Kit.icon("play")}</span><span class="badge">${Kit.duration(entry.duration)}</span></div>`;
      case "image":
        return `<div class="thumb">${Kit.picture(entry.name, "art")}</div>`;
      case "audio":
        return `<div class="thumb tile audio" style="--hue:${Kit.hash(entry.name) % 360}">${Kit.icon("audio")}<span class="badge">${Kit.duration(entry.duration)}</span></div>`;
      case "text":
        return `<div class="thumb tile text"><pre>${Kit.esc(Kit.textPreview(entry.name).slice(0, 120))}</pre></div>`;
      default:
        return `<div class="thumb tile other">${Kit.icon("other")}<span>.${Kit.esc(Kit.extensionOf(entry.name))}</span></div>`;
    }
  }

  // ---- Pages

  const pages = {
    files(route) {
      const path = route.path;
      const sort = route.query.get("sort") || "newest";
      const category = path.split("/")[0];
      const sorters = {
        newest: (a, b) => b.created - a.created,
        name: (a, b) => a.name.localeCompare(b.name),
        size: (a, b) => (b.size || 0) - (a.size || 0),
      };
      const entries = Kit.listing(path);
      const folders = entries.filter((entry) => entry.kind === "folder");
      const files = entries.filter((entry) => entry.kind === "file").sort(sorters[sort] || sorters.newest);
      const result = Kit.paginate(folders.concat(files), Number(route.query.get("page")) || 1, state.pageSize);
      state.listed = result.items;
      const segments = path ? path.split("/") : [];
      const node = data.tree[category];

      const rows = result.items.map((entry, index) => `
        <article class="media-row" data-index="${index}" tabindex="0">
          ${thumbnail(entry)}
          <div class="media-info">
            <h3>${Kit.esc(entry.name)}</h3>
            <p class="muted">${entry.kind === "folder"
              ? `${entry.count} items${entry.roles && !path ? ` · ${entry.roles.length ? entry.roles.join(", ") : "Everyone"}` : ""}`
              : `${Kit.typeLabel(entry)} · ${Kit.size(entry.size)} · ${Kit.date(entry.created)}`}</p>
          </div>
          ${entry.kind === "folder" ? `<span class="chevron">${Kit.icon("right")}</span>`
            : `<button class="icon-button" data-action="download" data-index="${index}" title="Download">${Kit.icon("download")}</button>`}
        </article>`).join("");

      return {
        title: path ? segments[segments.length - 1] : "Library",
        body: `
          <section class="hero">
            <div class="pills">
              <a class="pill ${!path ? "active" : ""}" href="#/files">All</a>
              ${data.categories.map((name) => `<a class="pill ${category === name ? "active" : ""}" href="${Kit.link("files", name)}">${name}</a>`).join("")}
            </div>
            <div class="hero-row">
              <div>
                ${segments.length > 1 ? `<nav class="crumbs"><a href="${Kit.link("files", category)}">${Kit.esc(category)}</a>${segments.slice(1).map((segment, index) =>
                  ` / <a href="${Kit.link("files", segments.slice(0, index + 2).join("/"))}">${Kit.esc(segment)}</a>`).join("")}</nav>` : ""}
                <h1>${path ? Kit.esc(segments[segments.length - 1]) : "Library"}</h1>
                <p class="muted">${path ? `${entries.length} items${node && segments.length === 1 ? ` · open to ${node.roles.length ? node.roles.join(", ") : "everyone"}` : ""}` : "Everything shared with you, by category."}</p>
              </div>
              ${path ? `<div class="hero-actions">
                <select data-action="sort">${Object.entries({ newest: "Newest first", name: "By name", size: "Largest first" }).map(([key, label]) =>
                  `<option value="${key}" ${sort === key ? "selected" : ""}>${label}</option>`).join("")}</select>
                <button class="button glow" data-action="upload-open">${Kit.icon("upload")} Upload</button>
              </div>` : ""}
            </div>
          </section>
          <section class="media-list">${rows || `<p class="empty">This folder is empty. Drop files anywhere to upload them.</p>`}</section>
          ${pager(result, "files", path, sort !== "newest" ? { sort: sort } : {})}`,
      };
    },

    admin(route) {
      const filter = route.query.get("filter") || "all";
      const pending = data.users.filter((user) => !user.approved);
      const members = data.users.filter((user) => user.approved && (filter === "all" || user.roles.includes("Admin")));
      const result = Kit.paginate(members, Number(route.query.get("page")) || 1, 10);

      return {
        title: "People",
        body: `
          <section class="hero"><div class="hero-row"><div><h1>People</h1><p class="muted">${data.users.length} accounts · ${pending.length} waiting</p></div></div></section>
          ${pending.length ? `
            <h2 class="section-title">Waiting for approval</h2>
            <div class="request-grid">${pending.map((user) => `
              <article class="request glass">
                ${avatar(user.name, "large")}
                <div><h3>${user.name}</h3><p class="muted">Registered ${Kit.relative(user.created)}</p></div>
                <div class="role-toggles" data-user="${user.id}">${data.roles.map((role) =>
                  `<label class="role-toggle"><input type="checkbox" value="${role}" ${role === "Friends" ? "checked" : ""}><span>${role}</span></label>`).join("")}</div>
                <div class="request-actions">
                  <button class="button glow" data-action="approve" data-user="${user.id}">${Kit.icon("check")} Approve</button>
                  <button class="button" data-action="decline" data-user="${user.id}">Decline</button>
                </div>
              </article>`).join("")}</div>` : ""}
          <div class="section-head">
            <h2 class="section-title">Members</h2>
            <div class="pills small">
              <a class="pill ${filter === "all" ? "active" : ""}" href="${Kit.link("admin", "", { filter: "all" })}">All</a>
              <a class="pill ${filter === "admins" ? "active" : ""}" href="${Kit.link("admin", "", { filter: "admins" })}">Admins</a>
            </div>
          </div>
          <section class="people-list">${result.items.map((user) => `
            <article class="person">
              ${avatar(user.name)}
              <div class="person-info"><strong>${user.name}</strong><small class="muted">${user.lastLogin ? `Seen ${Kit.relative(user.lastLogin)}` : "Never signed in"}</small></div>
              <div class="tags">${user.roles.map((role) => `<span class="tag">${role}</span>`).join("")}</div>
              <div class="person-actions">
                <button class="button small" data-action="roles" data-user="${user.id}">${Kit.icon("edit")} Roles</button>
                <button class="button small" data-action="new-key" data-user="${user.id}">${Kit.icon("key")} New key</button>
              </div>
            </article>`).join("")}</section>
          ${pager(result, "admin", "", { filter: filter })}`,
      };
    },

    firewall() {
      const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
      const left = mine ? Math.max(0, Kit.minutesLeft(mine.expires)) : 0;
      const circumference = 2 * Math.PI * 54;
      const ring = circumference * (1 - left / data.whitelistMinutes);

      return {
        title: "Whitelist",
        body: `
          <section class="hero"><div class="hero-row"><div><h1>RDP whitelist</h1><p class="muted">Addresses that may open Remote Desktop to the server for ${data.whitelistMinutes} minutes.</p></div></div></section>
          <section class="whitelist-hero glass">
            <div class="countdown">
              <svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="54"/><circle class="value" cx="60" cy="60" r="54"
                stroke-dasharray="${circumference}" stroke-dashoffset="${ring}"/></svg>
              <div><strong>${left}</strong><small>min left</small></div>
            </div>
            <div class="whitelist-me">
              <p class="muted">Your address</p>
              <div class="big-ip">${data.myIp}</div>
              <p class="muted">${mine ? `Open until ${mine.expires.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.` : "Not on the whitelist yet."}</p>
              <button class="button glow" data-action="allow-me">${Kit.icon("shield")} ${mine ? "Extend" : "Open"} for ${data.whitelistMinutes} minutes</button>
            </div>
            <form class="whitelist-other" data-form="allow-ip">
              <p class="muted">Someone else's address</p>
              <div class="inline"><input name="ip" placeholder="203.0.113.7" class="mono"><button class="button">${Kit.icon("plus")} Allow</button></div>
              <p class="muted small">IPv4 only, as Windows Firewall takes it: no leading zeros.</p>
            </form>
          </section>
          <h2 class="section-title">Allowed now</h2>
          <section class="people-list">${data.whitelist.map((entry, index) => {
            const remaining = Kit.minutesLeft(entry.expires);
            const share = Math.max(0, Math.min(100, remaining / data.whitelistMinutes * 100));
            return `
              <article class="person">
                <span class="ip-icon">${Kit.icon("globe")}</span>
                <div class="person-info"><strong class="mono">${entry.ip}</strong><small class="muted">Added by ${entry.by} ${Kit.relative(entry.added)}</small></div>
                <div class="progress-cell"><div class="meter"><span style="width:${share}%"></span></div>
                  <small class="muted">${remaining > 0 ? `${remaining} min left` : entry.connected ? "Expired · still connected" : "Expired"}</small></div>
                <button class="button small" data-action="remove-ip" data-index="${index}">${Kit.icon("trash")} Remove</button>
              </article>`;
          }).join("")}</section>`,
      };
    },

    profile() {
      const me = state.me;
      const current = document.documentElement.dataset.theme;
      return {
        title: "My profile",
        body: `
          <section class="profile-banner">
            ${avatar(me.name, "huge")}
            <div><h1>${me.name}</h1><p class="muted">${me.roles.join(" · ")} · member since ${Kit.date(me.created)}</p></div>
          </section>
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
              <p class="muted">The key resets your password if you forget it. A new one replaces the old one at once.</p>
              <button class="button" data-action="my-key">Make a new secret key</button>
            </div>
            <div class="glass card wide">
              <h2>${Kit.icon("palette")} Theme</h2>
              <div class="theme-cards">${Object.entries(themes).map(([key, theme]) => `
                <button class="theme-card theme-${key} ${current === key ? "active" : ""}" data-action="theme" data-value="${key}">
                  <span class="preview"><i></i><i></i><i></i></span><strong>${theme.label}</strong><small>${theme.note}</small>
                </button>`).join("")}</div>
            </div>
          </div>`,
      };
    },

    notes() {
      return { title: "Design notes", body: document.getElementById("notes").innerHTML };
    },
  };

  // ---- Overlays

  function renderOverlay() {
    if (state.viewer) {
      const { items, index } = state.viewer;
      const file = items[index];
      overlay.innerHTML = `
        <div class="lightbox">
          <header>
            <div class="titles"><strong>${Kit.esc(file.name)}</strong><small>${Kit.typeLabel(file)} · ${Kit.size(file.size)} · ${Kit.date(file.created)}</small></div>
            <button class="button" data-action="download-current">${Kit.icon("download")} Download</button>
            <button class="icon-button" data-action="close" title="Close (Esc)">${Kit.icon("close")}</button>
          </header>
          <div class="stage">
            <button class="nav-arrow left" data-action="previous" ${index === 0 ? "disabled" : ""}>${Kit.icon("left")}</button>
            <div class="stage-content">${Kit.preview(file)}</div>
            <button class="nav-arrow right" data-action="next" ${index === items.length - 1 ? "disabled" : ""}>${Kit.icon("right")}</button>
          </div>
          <footer class="filmstrip">${items.map((item, itemIndex) => `
            <button class="frame ${itemIndex === index ? "active" : ""}" data-action="jump" data-index="${itemIndex}" title="${Kit.esc(item.name)}">${thumbnail(item)}</button>`).join("")}</footer>
        </div>`;
      overlay.querySelector(".frame.active")?.scrollIntoView({ inline: "center", block: "nearest" });
    } else if (state.dialog) {
      overlay.innerHTML = `
        <div class="backdrop" data-action="close">
          <div class="dialog glass" role="dialog">
            <h2>${state.dialog.title}</h2>
            <div class="dialog-body">${state.dialog.body}</div>
            <footer>${state.dialog.buttons}</footer>
          </div>
        </div>`;
    } else if (state.uploadOpen) {
      overlay.innerHTML = `
        <div class="backdrop" data-action="close">
          <div class="dialog glass upload-dialog" role="dialog">
            <h2>Upload to ${Kit.esc(Kit.route().path)}</h2>
            <div class="drop-target" data-dropzone>${Kit.icon("upload")}<strong>Drop videos, photos or anything else</strong>
              <span class="muted">or <a href="#" data-action="pick-files">choose files</a> · big files go up in 92 MB chunks</span></div>
            <div id="upload-list"></div>
            <footer><button class="button" data-action="close">Done</button></footer>
          </div>
        </div>`;
      renderUploads();
    } else {
      overlay.innerHTML = "";
    }
  }

  function renderUploads() {
    const list = document.getElementById("upload-list");
    const running = state.uploads.filter((upload) => !upload.done);
    const rows = state.uploads.map((upload) => `
      <div class="upload-row">
        <span>${Kit.esc(upload.name)}</span>
        <div class="meter"><span style="width:${Math.round(upload.progress * 100)}%"></span></div>
        <small class="muted">${upload.done ? "Done" : `Chunk ${upload.chunk}/${upload.chunks}`}</small>
      </div>`).join("");
    if (list) {
      list.innerHTML = rows;
    }

    let pill = document.getElementById("upload-pill");
    if (!running.length || state.uploadOpen) {
      pill?.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement("button");
      pill.id = "upload-pill";
      pill.className = "upload-pill glass";
      pill.dataset.action = "upload-open";
      document.body.appendChild(pill);
    }
    const share = running.reduce((sum, upload) => sum + upload.progress, 0) / running.length;
    pill.innerHTML = `${Kit.icon("upload")} Uploading ${running.length} file${running.length > 1 ? "s" : ""} · ${Math.round(share * 100)}%<span class="pill-bar" style="width:${Math.round(share * 100)}%"></span>`;
  }

  function startUploads(fileList) {
    const folder = Kit.route().path;
    if (!folder) {
      Kit.toast("Open a folder to upload into it", "error");
      return;
    }
    Array.from(fileList).forEach((file) => {
      const upload = { name: file.name, size: file.size || 50 * 1024 * 1024, folder: folder, progress: 0, chunk: 1, chunks: 1, done: false };
      state.uploads.push(upload);
      Kit.simulateUpload(upload, (fraction, chunk, chunks) => {
        Object.assign(upload, { progress: fraction, chunk: chunk, chunks: chunks });
        renderUploads();
      }, () => {
        upload.done = true;
        renderUploads();
        Kit.toast(`${upload.name} is in ${upload.folder}`, "success");
        if (Kit.route().path === folder && !state.viewer && !state.dialog) {
          renderShell(Kit.route());
        }
      });
    });
    renderUploads();
  }

  function openDialog(title, body, buttons) {
    state.dialog = { title: title, body: body, buttons: buttons };
    state.uploadOpen = false;
    renderOverlay();
  }

  function closeOverlay() {
    state.viewer = null;
    state.dialog = null;
    state.uploadOpen = false;
    renderOverlay();
    renderUploads();
  }

  function openEntry(index) {
    const entry = state.listed[index];
    if (entry.kind === "folder") {
      location.hash = Kit.link("files", entry.path);
      return;
    }
    const files = state.listed.filter((item) => item.kind === "file");
    state.viewer = { items: files, index: files.indexOf(entry) };
    renderOverlay();
  }

  // ---- Events

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode], .media-row");
    if (state.menu && !event.target.closest(".menu") && target?.dataset.action !== "menu") {
      state.menu = null;
      document.querySelector(".menu")?.remove();
    }
    if (!target) {
      return;
    }
    if (target.dataset.mode) {
      event.preventDefault();
      document.getElementById("login-form").innerHTML = loginForm(target.dataset.mode);
      return;
    }
    const action = target.dataset.action;
    if (action === "close" && event.target !== target && !event.target.closest("button")) {
      return;
    }
    const user = data.users.find((candidate) => String(candidate.id) === target.dataset.user);

    switch (action) {
      case "replay":
        renderLogin();
        break;
      case "copy":
        navigator.clipboard?.writeText(target.dataset.value);
        Kit.toast("Copied");
        break;
      case "menu":
        state.menu = state.menu === target.dataset.value ? null : target.dataset.value;
        renderShell(Kit.route());
        break;
      case "theme":
        Kit.store("th-theme", target.dataset.value);
        applyTheme();
        state.menu = null;
        renderShell(Kit.route());
        break;
      case "upload-open":
        state.uploadOpen = true;
        renderOverlay();
        renderUploads();
        break;
      case "pick-files":
        event.preventDefault();
        document.getElementById("file-input").click();
        break;
      case "download":
        Kit.toast(`Downloading ${state.listed[Number(target.dataset.index)].name}`);
        break;
      case "download-current":
        Kit.toast(`Downloading ${state.viewer.items[state.viewer.index].name}`);
        break;
      case "close":
        closeOverlay();
        break;
      case "previous":
      case "next":
      case "jump":
        state.viewer.index = action === "jump" ? Number(target.dataset.index)
          : Math.min(state.viewer.items.length - 1, Math.max(0, state.viewer.index + (action === "next" ? 1 : -1)));
        renderOverlay();
        break;
      case "approve": {
        const roles = Array.from(document.querySelectorAll(`.role-toggles[data-user="${user.id}"] input:checked`)).map((input) => input.value);
        user.approved = true;
        user.roles = roles;
        Kit.toast(`${user.name} is in, as ${roles.join(", ") || "no role yet"}`, "success");
        renderShell(Kit.route());
        break;
      }
      case "decline":
        openDialog("Decline the request?", `<p>The registration of <strong>${user.name}</strong> is deleted; they can register again.</p>`,
          `<button class="button" data-action="close">Keep it</button><button class="button danger" data-action="confirm-decline" data-user="${user.id}">Decline</button>`);
        break;
      case "confirm-decline":
        data.users.splice(data.users.indexOf(user), 1);
        closeOverlay();
        renderShell(Kit.route());
        Kit.toast(`Declined ${user.name}`);
        break;
      case "roles":
        openDialog(`Roles of ${user.name}`, `<div class="role-toggles stacked">${data.roles.map((role) =>
          `<label class="role-toggle"><input type="checkbox" value="${role}" ${user.roles.includes(role) ? "checked" : ""}><span>${role}</span></label>`).join("")}</div>
          <p class="muted small">Roles open the categories that list them. Public is open to everyone.</p>`,
          `<button class="button" data-action="close">Cancel</button><button class="button glow" data-action="save-roles" data-user="${user.id}">Save</button>`);
        break;
      case "save-roles":
        user.roles = Array.from(overlay.querySelectorAll(".role-toggles input:checked")).map((input) => input.value);
        closeOverlay();
        renderShell(Kit.route());
        Kit.toast(`Saved the roles of ${user.name}`, "success");
        break;
      case "new-key":
      case "my-key": {
        const who = user || state.me;
        openDialog("A new secret key?", `<p>The current key of <strong>${who.name}</strong> stops working when the new one is made.</p>`,
          `<button class="button" data-action="close">Cancel</button><button class="button glow" data-action="confirm-key" data-user="${who.id}">Make a new key</button>`);
        break;
      }
      case "confirm-key":
        openDialog("New secret key", `<p>Shown only now. Give it to <strong>${user.name}</strong>, or keep it if it's yours.</p>${secretKeyBox(Kit.guid())}`,
          `<button class="button glow" data-action="close">Done</button>`);
        break;
      case "allow-me": {
        const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
        const expires = new Date(data.now.getTime() + data.whitelistMinutes * 60000);
        if (mine) {
          mine.expires = expires;
        } else {
          data.whitelist.unshift({ ip: data.myIp, by: state.me.name, added: data.now, expires: expires, connected: false });
        }
        renderShell(Kit.route());
        Kit.toast(`Open for ${data.whitelistMinutes} minutes`, "success");
        break;
      }
      case "remove-ip": {
        const [entry] = data.whitelist.splice(Number(target.dataset.index), 1);
        renderShell(Kit.route());
        Kit.toast(`${entry.ip} removed`);
        break;
      }
      default:
        if (target.matches(".media-row")) {
          openEntry(Number(target.dataset.index));
        }
    }
  });

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    switch (form.dataset.form) {
      case "login":
        location.hash = "#/files";
        break;
      case "register":
        document.getElementById("login-form").innerHTML = loginForm("registered");
        break;
      case "reset":
        document.getElementById("login-form").innerHTML = loginForm("login");
        Kit.toast("New password set", "success");
        break;
      case "password":
        Kit.toast(values.new && values.new === values.repeat ? "Password changed" : "The new passwords don't match",
          values.new && values.new === values.repeat ? "success" : "error");
        break;
      case "allow-ip":
        if (!Kit.validIpv4(values.ip)) {
          Kit.toast("Not an IPv4 address Windows Firewall takes", "error");
          return;
        }
        data.whitelist.push({ ip: values.ip, by: state.me.name, added: data.now, expires: new Date(data.now.getTime() + data.whitelistMinutes * 60000), connected: false });
        renderShell(Kit.route());
        Kit.toast(`${values.ip} allowed`, "success");
        break;
    }
  });

  document.addEventListener("change", (event) => {
    if (event.target.dataset.action === "sort") {
      const route = Kit.route();
      location.hash = Kit.link("files", route.path, { sort: event.target.value });
    }
    if (event.target.id === "file-input") {
      startUploads(event.target.files);
      event.target.value = "";
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      state.menu = null;
      closeOverlay();
    }
    if (state.viewer && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const step = event.key === "ArrowLeft" ? -1 : 1;
      state.viewer.index = Math.min(state.viewer.items.length - 1, Math.max(0, state.viewer.index + step));
      renderOverlay();
    }
    if (event.key === "Enter" && event.target instanceof Element && event.target.matches(".media-row")) {
      openEntry(Number(event.target.dataset.index));
    }
  });

  // Dragging files over a folder page shows a drop target over everything; dragging a link or a picture doesn't
  let dragDepth = 0;
  document.addEventListener("dragenter", (event) => {
    if (Kit.route().view !== "files" || !Kit.route().path || !Kit.isFileDrag(event)) {
      return;
    }
    event.preventDefault();
    dragDepth++;
    document.body.classList.add("dragging");
  });
  document.addEventListener("dragover", (event) => {
    if (document.body.classList.contains("dragging")) {
      event.preventDefault();
    }
  });
  document.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) {
      document.body.classList.remove("dragging");
    }
  });
  document.addEventListener("drop", (event) => {
    if (!document.body.classList.contains("dragging")) {
      return;
    }
    event.preventDefault();
    dragDepth = 0;
    document.body.classList.remove("dragging");
    startUploads(event.dataTransfer.files);
  });

  function render() {
    const route = Kit.route();
    state.menu = null;
    closeOverlay();
    if (route.view === "login") {
      renderLogin();
    } else {
      renderShell(route);
      window.scrollTo(0, 0);
    }
  }

  window.addEventListener("hashchange", render);
  applyTheme();
  render();
})();
