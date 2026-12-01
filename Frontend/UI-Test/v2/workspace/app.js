// Workspace: a calm, familiar file manager. Sidebar navigation, a dense table, the viewer as a popup over the list
(function () {
  "use strict";

  const data = window.MockData;
  const app = document.getElementById("app");
  const overlay = document.getElementById("overlay");
  const state = { pageSize: 20, uploads: [], viewer: null, dialog: null, me: data.currentUser };

  const accents = { blue: "Blue", teal: "Teal", violet: "Violet", amber: "Amber", rose: "Rose" };
  const modes = { light: "Light", dark: "Dark", system: "System" };

  function applyTheme() {
    const mode = Kit.stored("ws-mode", "system");
    const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.accent = Kit.stored("ws-accent", "blue");
  }

  const pendingCount = () => data.users.filter((user) => !user.approved).length;
  const initial = (name) => name.charAt(0).toUpperCase();

  // ---- Login: the drop falls, the ripples spread, and the card opens out of them, as in the current app

  function renderLogin() {
    document.title = "Sign in · Kecske Projects";
    app.innerHTML = `
      <div class="login-scene">
        <div class="drop"></div>
        <div class="ripples"><span></span><span></span><span></span></div>
        <div class="login-card">
          <div class="brand brand-large"><span class="logo">K</span><span>Kecske Projects</span></div>
          <div id="login-form">${loginForm("login")}</div>
        </div>
        <button class="link-button replay" data-action="replay">Replay the intro</button>
      </div>`;
  }

  function loginForm(mode) {
    if (mode === "register") {
      return `
        <h1>Create an account</h1>
        <p class="muted">An admin approves new accounts before they can sign in.</p>
        <form data-form="register">
          <label>User name<input name="name" autocomplete="username" required></label>
          <label>Password<input name="password" type="password" autocomplete="new-password" required></label>
          <button class="button primary wide">Create account</button>
        </form>
        <p class="switch"><a href="#" data-mode="login">Back to sign in</a></p>`;
    }
    if (mode === "reset") {
      return `
        <h1>Reset your password</h1>
        <p class="muted">Use the secret key you got when you registered.</p>
        <form data-form="reset">
          <label>User name<input name="name" autocomplete="username" required></label>
          <label>Secret key<input name="key" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" required></label>
          <label>New password<input name="password" type="password" autocomplete="new-password" required></label>
          <button class="button primary wide">Reset password</button>
        </form>
        <p class="switch"><a href="#" data-mode="login">Back to sign in</a></p>`;
    }
    if (mode === "registered") {
      return `
        <h1>Account created</h1>
        <p class="muted">Save this secret key somewhere safe. It is the only way to reset your password, and it is shown only now.</p>
        ${secretKeyBox(Kit.guid())}
        <p class="note">${Kit.icon("clock")} You can sign in once an admin has approved the account.</p>
        <p class="switch"><a href="#" data-mode="login">Back to sign in</a></p>`;
    }
    return `
      <h1>Welcome back</h1>
      <p class="muted">Sign in to reach your files.</p>
      <form data-form="login">
        <label>User name<input name="name" autocomplete="username" value="kecske"></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" value="mockup"></label>
        <label class="check"><input type="checkbox" name="remember"> Keep me signed in on this device</label>
        <button class="button primary wide">Sign in</button>
      </form>
      <p class="switch"><a href="#" data-mode="register">Create an account</a><span>·</span><a href="#" data-mode="reset">Forgot your password?</a></p>`;
  }

  function secretKeyBox(key) {
    return `<div class="secret"><code>${key}</code><button class="icon-button" data-action="copy" data-value="${key}" title="Copy">${Kit.icon("copy")}</button></div>`;
  }

  // ---- The app shell: sidebar with the categories, a top bar with the page's title and actions

  function renderShell(route) {
    const page = pages[route.view] || pages.files;
    const content = page(route);
    document.title = `${content.title} · Kecske Projects`;
    const navItem = (view, iconName, label, extra) =>
      `<a class="nav-item ${route.view === view && !route.path ? "active" : ""}" href="#/${view}">${Kit.icon(iconName)}<span>${label}</span>${extra || ""}</a>`;

    app.innerHTML = `
      <div class="shell">
        <aside class="sidebar">
          <a class="brand" href="#/files"><span class="logo">K</span><span>Kecske Projects</span></a>
          <nav>
            <div class="nav-label">Library</div>
            ${navItem("files", "files", "All categories")}
            ${data.categories.map((category) => {
              const active = route.view === "files" && (route.path === category || route.path.startsWith(`${category}/`));
              return `<a class="nav-item sub ${active ? "active" : ""}" href="${Kit.link("files", category)}">${Kit.icon("folder")}<span>${category}</span>` +
                `<span class="count">${Kit.listing(category).length}</span></a>`;
            }).join("")}
            <div class="nav-label">Manage</div>
            ${navItem("admin", "users", "Users", pendingCount() ? `<span class="badge">${pendingCount()}</span>` : "")}
            ${navItem("firewall", "shield", "RDP whitelist")}
            <div class="nav-label">Mockup</div>
            ${navItem("notes", "info", "Design notes")}
          </nav>
          <div class="sidebar-foot">
            <a class="user-chip ${route.view === "profile" ? "active" : ""}" href="#/profile">
              <span class="avatar">${initial(state.me.name)}</span>
              <span class="who"><strong>${state.me.name}</strong><small>${state.me.roles.join(", ")}</small></span>
            </a>
            <button class="icon-button" data-action="toggle-mode" title="Light or dark">${Kit.icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon")}</button>
            <a class="icon-button" href="#/login" title="Sign out">${Kit.icon("logout")}</a>
          </div>
        </aside>
        <main class="main">
          <header class="topbar">
            <div class="titles">
              ${content.crumbs ? `<nav class="crumbs">${content.crumbs}</nav>` : ""}
              <h1>${content.title}</h1>
            </div>
            <div class="actions">${content.actions || ""}</div>
          </header>
          <section class="content">${content.body}</section>
        </main>
      </div>`;
    renderUploads();
  }

  function pager(result, view, path, query) {
    const go = (page) => Kit.link(view, path, Object.assign({}, query, { page: page }));
    const buttons = Kit.pageList(result.page, result.pages).map((item) => item === "…"
      ? `<span class="gap">…</span>`
      : `<a class="page ${item === result.page ? "current" : ""}" href="${go(item)}">${item}</a>`).join("");
    return `
      <footer class="pager">
        <span class="muted">Showing ${result.from}–${result.to} of ${result.total}</span>
        <div class="pages">
          <a class="page arrow ${result.page === 1 ? "disabled" : ""}" href="${go(result.page - 1)}" title="Previous page">${Kit.icon("left")}</a>
          ${buttons}
          <a class="page arrow ${result.page === result.pages ? "disabled" : ""}" href="${go(result.page + 1)}" title="Next page">${Kit.icon("right")}</a>
        </div>
        <label class="muted per-page">Rows per page
          <select data-action="page-size">${[10, 20, 50].map((size) => `<option ${size === state.pageSize ? "selected" : ""}>${size}</option>`).join("")}</select>
        </label>
      </footer>`;
  }

  // ---- Pages

  const pages = {
    files(route) {
      const path = route.path;
      const search = route.query.get("q") || "";
      const entries = Kit.listing(path).filter((entry) => entry.name.toLowerCase().includes(search.toLowerCase()));
      const result = Kit.paginate(entries, Number(route.query.get("page")) || 1, state.pageSize);
      state.listed = result.items;
      const segments = path ? path.split("/") : [];
      const crumbs = [`<a href="#/files">${Kit.icon("home")}</a>`].concat(segments.map((segment, index) =>
        `<a href="${Kit.link("files", segments.slice(0, index + 1).join("/"))}">${Kit.esc(segment)}</a>`)).join(`<span>/</span>`);

      const rows = result.items.map((entry, index) => {
        const type = entry.kind === "folder" ? "folder" : entry.type;
        const access = entry.kind === "folder" && !path
          ? `<span class="chips">${(entry.roles.length ? entry.roles : ["Everyone"]).map((role) => `<span class="chip">${role}</span>`).join("")}</span>` : "";
        return `
          <tr class="row" data-index="${index}" tabindex="0">
            <td><div class="name"><span class="type-icon type-${type}">${Kit.icon(type)}</span><span class="file-name">${Kit.esc(entry.name)}</span>${access}</div></td>
            <td class="muted">${Kit.typeLabel(entry)}</td>
            <td class="num muted">${entry.kind === "folder" ? "—" : Kit.size(entry.size)}</td>
            <td class="muted">${entry.kind === "folder" ? "—" : Kit.date(entry.created)}</td>
            <td class="row-actions">${entry.kind === "folder" ? "" :
              `<button class="icon-button" data-action="download" data-index="${index}" title="Download">${Kit.icon("download")}</button>`}</td>
          </tr>`;
      }).join("");

      const empty = `<tr><td colspan="5" class="empty">${search ? "Nothing matches the search." : "This folder is empty."}</td></tr>`;
      return {
        title: path ? Kit.esc(segments[segments.length - 1]) : "All categories",
        crumbs: crumbs,
        actions: `
          <label class="search">${Kit.icon("search")}<input placeholder="Search this folder" value="${Kit.esc(search)}" data-action="search"></label>
          ${path ? `<button class="button primary" data-action="pick-files">${Kit.icon("upload")} Upload</button>` : ""}`,
        body: `
          ${path ? `<div class="dropzone" data-dropzone>${Kit.icon("upload")}<span>Drop files here to upload them to <strong>${Kit.esc(path)}</strong>, or <a href="#" data-action="pick-files">browse</a></span></div>` : ""}
          <div class="card table-card">
            <table class="table">
              <thead><tr><th>Name</th><th>Type</th><th class="num">Size</th><th>Added</th><th></th></tr></thead>
              <tbody>${rows || empty}</tbody>
            </table>
            ${pager(result, "files", path, search ? { q: search } : {})}
          </div>`,
      };
    },

    admin(route) {
      const tab = route.query.get("tab") || "all";
      const search = route.query.get("q") || "";
      const filters = { all: () => true, pending: (user) => !user.approved, admins: (user) => user.roles.includes("Admin") };
      const users = data.users.filter(filters[tab] || filters.all).filter((user) => user.name.includes(search.toLowerCase()));
      const result = Kit.paginate(users, Number(route.query.get("page")) || 1, state.pageSize);
      const tabLink = (key, label, count) =>
        `<a class="tab ${tab === key ? "active" : ""}" href="${Kit.link("admin", "", { tab: key })}">${label}<span class="count">${count}</span></a>`;

      const rows = result.items.map((user) => `
        <tr>
          <td><div class="name"><span class="avatar small">${initial(user.name)}</span><span>${user.name}</span></div></td>
          <td>${user.roles.length ? `<span class="chips">${user.roles.map((role) => `<span class="chip">${role}</span>`).join("")}</span>` : `<span class="muted">—</span>`}</td>
          <td>${user.approved ? `<span class="status ok">Approved</span>` : `<span class="status warn">Waiting for approval</span>`}</td>
          <td class="muted">${Kit.date(user.created)}</td>
          <td class="muted">${user.lastLogin ? Kit.relative(user.lastLogin) : "Never"}</td>
          <td class="row-actions">${user.approved
            ? `<button class="button small" data-action="roles" data-user="${user.id}">${Kit.icon("edit")} Roles</button>
               <button class="button small" data-action="new-key" data-user="${user.id}">${Kit.icon("key")} New secret key</button>`
            : `<button class="button small primary" data-action="approve" data-user="${user.id}">${Kit.icon("check")} Approve</button>
               <button class="button small danger" data-action="decline" data-user="${user.id}">Decline</button>`}</td>
        </tr>`).join("");

      return {
        title: "Users",
        crumbs: `<span>Manage</span>`,
        actions: `<label class="search">${Kit.icon("search")}<input placeholder="Search users" value="${Kit.esc(search)}" data-action="search"></label>`,
        body: `
          <div class="tabs">
            ${tabLink("all", "All", data.users.length)}
            ${tabLink("pending", "Waiting for approval", pendingCount())}
            ${tabLink("admins", "Admins", data.users.filter(filters.admins).length)}
          </div>
          <div class="card table-card">
            <table class="table">
              <thead><tr><th>User</th><th>Roles</th><th>Status</th><th>Registered</th><th>Last sign-in</th><th></th></tr></thead>
              <tbody>${rows || `<tr><td colspan="6" class="empty">No users here.</td></tr>`}</tbody>
            </table>
            ${pager(result, "admin", "", Object.assign({ tab: tab }, search ? { q: search } : {}))}
          </div>`,
      };
    },

    firewall() {
      const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
      const rows = data.whitelist.map((entry, index) => {
        const left = Kit.minutesLeft(entry.expires);
        const share = Math.max(0, Math.min(100, left / data.whitelistMinutes * 100));
        return `
          <tr>
            <td class="mono strong">${entry.ip}${entry.ip === data.myIp ? ` <span class="chip">You</span>` : ""}</td>
            <td>${entry.by}</td>
            <td class="muted">${Kit.relative(entry.added)}</td>
            <td><div class="time-left"><div class="meter"><span style="width:${share}%"></span></div><span class="muted">${left > 0 ? `${left} min left` : "Expired"}</span></div></td>
            <td>${left > 0 ? `<span class="status ok">Allowed</span>` : entry.connected ? `<span class="status warn">Expired, still connected</span>` : `<span class="status">Expired</span>`}</td>
            <td class="row-actions"><button class="button small danger" data-action="remove-ip" data-index="${index}">${Kit.icon("trash")} Remove</button></td>
          </tr>`;
      }).join("");

      return {
        title: "RDP whitelist",
        crumbs: `<span>Manage</span>`,
        body: `
          <div class="grid two">
            <div class="card padded">
              <h2>Your address</h2>
              <div class="big-ip mono">${data.myIp}</div>
              <p class="muted">${mine ? `Allowed until ${mine.expires.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} (${Kit.relative(mine.expires)}).` : "Not on the whitelist."}</p>
              <button class="button primary" data-action="allow-me">${Kit.icon("shield")} ${mine ? "Extend to" : "Allow for"} ${data.whitelistMinutes} minutes</button>
            </div>
            <form class="card padded" data-form="allow-ip">
              <h2>Allow another address</h2>
              <label>IPv4 address<input name="ip" class="mono" placeholder="203.0.113.7"></label>
              <p class="muted small">Four numbers from 0 to 255, as Windows Firewall takes them: no leading zeros.</p>
              <button class="button">${Kit.icon("plus")} Allow for ${data.whitelistMinutes} minutes</button>
            </form>
          </div>
          <div class="card table-card">
            <table class="table">
              <thead><tr><th>Address</th><th>Added by</th><th>Added</th><th>Time left</th><th>Status</th><th></th></tr></thead>
              <tbody>${rows || `<tr><td colspan="6" class="empty">No address is allowed right now.</td></tr>`}</tbody>
            </table>
          </div>
          <p class="muted small">An address leaves the rule ${data.whitelistMinutes} minutes after it was added, unless an RDP connection from it is still open.</p>`,
      };
    },

    profile() {
      const me = state.me;
      const mode = Kit.stored("ws-mode", "system");
      const accent = Kit.stored("ws-accent", "blue");
      return {
        title: "My profile",
        body: `
          <div class="grid profile">
            <div class="card padded profile-card">
              <span class="avatar large">${initial(me.name)}</span>
              <h2>${me.name}</h2>
              <span class="chips">${me.roles.map((role) => `<span class="chip">${role}</span>`).join("")}</span>
              <dl>
                <dt>Member since</dt><dd>${Kit.date(me.created)}</dd>
                <dt>Last sign-in</dt><dd>${me.lastLogin ? Kit.relative(me.lastLogin) : "Now"}</dd>
              </dl>
            </div>
            <div class="stack">
              <form class="card padded" data-form="password">
                <h2>Password</h2>
                <div class="grid three">
                  <label>Current password<input type="password" name="current"></label>
                  <label>New password<input type="password" name="new"></label>
                  <label>Repeat it<input type="password" name="repeat"></label>
                </div>
                <button class="button primary">Change password</button>
              </form>
              <div class="card padded">
                <h2>Secret key</h2>
                <p class="muted">Your secret key is the only way to reset a forgotten password. A new key makes the old one stop working.</p>
                <button class="button" data-action="my-key">${Kit.icon("key")} Generate a new secret key</button>
              </div>
              <div class="card padded">
                <h2>Appearance</h2>
                <div class="field-row"><span>Mode</span><div class="segmented">${Object.entries(modes).map(([key, label]) =>
                  `<button class="${mode === key ? "active" : ""}" data-action="mode" data-value="${key}">${label}</button>`).join("")}</div></div>
                <div class="field-row"><span>Accent</span><div class="swatches">${Object.entries(accents).map(([key, label]) =>
                  `<button class="swatch accent-${key} ${accent === key ? "active" : ""}" data-action="accent" data-value="${key}" title="${label}"></button>`).join("")}</div></div>
              </div>
            </div>
          </div>`,
      };
    },

    notes() {
      return { title: "Design notes", crumbs: `<span>Mockup</span>`, body: document.getElementById("notes").innerHTML };
    },
  };

  // ---- Overlays: the viewer, dialogs and the upload panel

  function renderOverlay() {
    if (state.viewer) {
      const { items, index } = state.viewer;
      const file = items[index];
      overlay.innerHTML = `
        <div class="backdrop" data-action="close">
          <div class="modal viewer" role="dialog" aria-label="${Kit.esc(file.name)}">
            <header>
              <span class="type-icon type-${file.type}">${Kit.icon(file.type)}</span>
              <div class="titles"><strong>${Kit.esc(file.name)}</strong><small class="muted">${Kit.typeLabel(file)} · ${Kit.size(file.size)} · ${Kit.date(file.created)}</small></div>
              <button class="button" data-action="download-current">${Kit.icon("download")} Download</button>
              <button class="icon-button" data-action="close" title="Close">${Kit.icon("close")}</button>
            </header>
            <div class="viewer-body">${Kit.preview(file)}</div>
            <footer>
              <button class="button ghost" data-action="previous" ${index === 0 ? "disabled" : ""}>${Kit.icon("left")} Previous</button>
              <span class="muted">${index + 1} of ${items.length} on this page · arrow keys move, Esc closes</span>
              <button class="button ghost" data-action="next" ${index === items.length - 1 ? "disabled" : ""}>Next ${Kit.icon("right")}</button>
            </footer>
          </div>
        </div>`;
    } else if (state.dialog) {
      const dialog = state.dialog;
      overlay.innerHTML = `
        <div class="backdrop" data-action="close">
          <div class="modal dialog" role="dialog">
            <header><strong>${dialog.title}</strong><button class="icon-button" data-action="close" title="Close">${Kit.icon("close")}</button></header>
            <div class="dialog-body">${dialog.body}</div>
            <footer>${dialog.buttons}</footer>
          </div>
        </div>`;
    } else {
      overlay.innerHTML = "";
    }
  }

  function renderUploads() {
    let panel = document.getElementById("uploads");
    if (!state.uploads.length) {
      panel?.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "uploads";
      panel.className = "uploads card";
      document.body.appendChild(panel);
    }
    const running = state.uploads.filter((upload) => !upload.done).length;
    panel.innerHTML = `
      <header><strong>${running ? `Uploading ${running} file${running > 1 ? "s" : ""}` : "Uploads finished"}</strong>
        ${running ? "" : `<button class="icon-button" data-action="clear-uploads" title="Close">${Kit.icon("close")}</button>`}</header>
      ${state.uploads.map((upload) => `
        <div class="upload">
          <span class="type-icon type-${Kit.typeOf(upload.name)}">${Kit.icon(Kit.typeOf(upload.name))}</span>
          <div class="upload-info">
            <span class="file-name">${Kit.esc(upload.name)}</span>
            <div class="meter"><span style="width:${Math.round(upload.progress * 100)}%"></span></div>
            <small class="muted">${upload.done ? `Done · ${Kit.size(upload.size)} in ${Kit.esc(upload.folder)}` : `Chunk ${upload.chunk} of ${upload.chunks} · ${Math.round(upload.progress * 100)}%`}</small>
          </div>
        </div>`).join("")}`;
  }

  function startUploads(fileList) {
    const folder = Kit.route().path;
    Array.from(fileList).forEach((file) => {
      const upload = { name: file.name, size: file.size || 50 * 1024 * 1024, folder: folder, progress: 0, chunk: 1, chunks: 1, done: false };
      state.uploads.push(upload);
      Kit.simulateUpload(upload, (fraction, chunk, chunks) => {
        Object.assign(upload, { progress: fraction, chunk: chunk, chunks: chunks });
        renderUploads();
      }, () => {
        upload.done = true;
        renderUploads();
        Kit.toast(`Uploaded ${upload.name}`, "success");
        if (Kit.route().path === folder) {
          render();
        }
      });
    });
    renderUploads();
  }

  function openDialog(title, body, buttons) {
    state.dialog = { title: title, body: body, buttons: buttons };
    renderOverlay();
  }

  function closeOverlay() {
    state.viewer = null;
    state.dialog = null;
    renderOverlay();
  }

  function rolesForm(user, action) {
    return `<p class="muted">${action === "approve" ? `Approve <strong>${user.name}</strong> with these roles:` : `The roles of <strong>${user.name}</strong>:`}</p>
      <div class="checks">${data.roles.map((role) => `<label class="check"><input type="checkbox" value="${role}" ${user.roles.includes(role) || (action === "approve" && role === "Friends") ? "checked" : ""}> ${role}</label>`).join("")}</div>
      <p class="muted small">A role opens the categories that list it; Public is open to everyone.</p>`;
  }

  // ---- Events

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode], tr.row");
    if (!target) {
      return;
    }
    const action = target.dataset.action;

    if (target.dataset.mode) {
      event.preventDefault();
      document.getElementById("login-form").innerHTML = loginForm(target.dataset.mode);
      return;
    }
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
        Kit.toast("Copied to the clipboard");
        break;
      case "toggle-mode":
        Kit.store("ws-mode", document.documentElement.dataset.theme === "dark" ? "light" : "dark");
        applyTheme();
        render();
        break;
      case "mode":
        Kit.store("ws-mode", target.dataset.value);
        applyTheme();
        render();
        break;
      case "accent":
        Kit.store("ws-accent", target.dataset.value);
        applyTheme();
        render();
        break;
      case "pick-files":
        event.preventDefault();
        document.getElementById("file-input").click();
        break;
      case "download":
        event.stopPropagation();
        Kit.toast(`Downloading ${state.listed[Number(target.dataset.index)].name}`);
        break;
      case "download-current":
        Kit.toast(`Downloading ${state.viewer.items[state.viewer.index].name}`);
        break;
      case "close":
        closeOverlay();
        break;
      case "previous":
        state.viewer.index = Math.max(0, state.viewer.index - 1);
        renderOverlay();
        break;
      case "next":
        state.viewer.index = Math.min(state.viewer.items.length - 1, state.viewer.index + 1);
        renderOverlay();
        break;
      case "clear-uploads":
        state.uploads = [];
        renderUploads();
        break;
      case "approve":
        openDialog("Approve registration", rolesForm(user, "approve"),
          `<button class="button ghost" data-action="close">Cancel</button><button class="button primary" data-action="save-roles" data-user="${user.id}" data-approve="true">Approve</button>`);
        break;
      case "roles":
        openDialog("Edit roles", rolesForm(user, "roles"),
          `<button class="button ghost" data-action="close">Cancel</button><button class="button primary" data-action="save-roles" data-user="${user.id}">Save roles</button>`);
        break;
      case "save-roles":
        user.roles = Array.from(overlay.querySelectorAll(".checks input:checked")).map((input) => input.value);
        if (target.dataset.approve) {
          user.approved = true;
          Kit.toast(`${user.name} can sign in now`, "success");
        } else {
          Kit.toast(`Saved the roles of ${user.name}`, "success");
        }
        closeOverlay();
        render();
        break;
      case "decline":
        openDialog("Decline registration", `<p>Delete the registration of <strong>${user.name}</strong>? They can register again later.</p>`,
          `<button class="button ghost" data-action="close">Cancel</button><button class="button danger" data-action="confirm-decline" data-user="${user.id}">Decline</button>`);
        break;
      case "confirm-decline":
        data.users.splice(data.users.indexOf(user), 1);
        Kit.toast(`Declined ${user.name}`);
        closeOverlay();
        render();
        break;
      case "new-key":
      case "my-key": {
        const who = user || state.me;
        openDialog("New secret key", `<p>A new key for <strong>${who.name}</strong> makes the old one stop working at once.</p>`,
          `<button class="button ghost" data-action="close">Cancel</button><button class="button primary" data-action="confirm-key" data-user="${who.id}">Generate</button>`);
        break;
      }
      case "confirm-key":
        openDialog("New secret key", `<p>Give this key to <strong>${user.name}</strong>. It is shown only now.</p>${secretKeyBox(Kit.guid())}`,
          `<button class="button primary" data-action="close">Done</button>`);
        break;
      case "allow-me": {
        const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
        const expires = new Date(data.now.getTime() + data.whitelistMinutes * 60000);
        if (mine) {
          mine.expires = expires;
        } else {
          data.whitelist.unshift({ ip: data.myIp, by: state.me.name, added: data.now, expires: expires, connected: false });
        }
        Kit.toast(`${data.myIp} is allowed for ${data.whitelistMinutes} minutes`, "success");
        render();
        break;
      }
      case "remove-ip": {
        const entry = data.whitelist[Number(target.dataset.index)];
        data.whitelist.splice(Number(target.dataset.index), 1);
        Kit.toast(`Removed ${entry.ip} from the whitelist`);
        render();
        break;
      }
      default:
        if (target.matches("tr.row")) {
          openEntry(Number(target.dataset.index));
        }
    }
  });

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

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    switch (form.dataset.form) {
      case "login":
        if (!values.name) {
          Kit.toast("Enter your user name", "error");
          return;
        }
        location.hash = "#/files";
        break;
      case "register":
        document.getElementById("login-form").innerHTML = loginForm("registered");
        break;
      case "reset":
        Kit.toast("Your password has been reset", "success");
        document.getElementById("login-form").innerHTML = loginForm("login");
        break;
      case "password":
        Kit.toast(values.new && values.new === values.repeat ? "Password changed" : "The new passwords don't match", values.new && values.new === values.repeat ? "success" : "error");
        break;
      case "allow-ip":
        if (!Kit.validIpv4(values.ip)) {
          Kit.toast("That isn't an IPv4 address Windows Firewall accepts", "error");
          return;
        }
        data.whitelist.push({ ip: values.ip, by: state.me.name, added: data.now, expires: new Date(data.now.getTime() + data.whitelistMinutes * 60000), connected: false });
        Kit.toast(`${values.ip} is allowed for ${data.whitelistMinutes} minutes`, "success");
        render();
        break;
    }
  });

  document.addEventListener("change", (event) => {
    if (event.target.dataset.action === "page-size") {
      state.pageSize = Number(event.target.value);
      render();
    }
    if (event.target.id === "file-input") {
      startUploads(event.target.files);
      event.target.value = "";
    }
  });

  let searchTimer;
  document.addEventListener("input", (event) => {
    if (event.target.dataset.action !== "search") {
      return;
    }
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const route = Kit.route();
      const query = event.target.value ? { q: event.target.value } : undefined;
      location.hash = Kit.link(route.view, route.path, route.view === "admin" ? Object.assign({ tab: route.query.get("tab") || "all" }, query) : query);
    }, 300);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeOverlay();
    }
    if (state.viewer && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const step = event.key === "ArrowLeft" ? -1 : 1;
      state.viewer.index = Math.min(state.viewer.items.length - 1, Math.max(0, state.viewer.index + step));
      renderOverlay();
    }
    if (event.key === "Enter" && event.target instanceof Element && event.target.matches("tr.row")) {
      openEntry(Number(event.target.dataset.index));
    }
  });

  ["dragenter", "dragover"].forEach((type) => document.addEventListener(type, (event) => {
    const zone = document.querySelector("[data-dropzone]");
    if (zone) {
      event.preventDefault();
      zone.classList.add("over");
    }
  }));
  document.addEventListener("dragleave", (event) => {
    if (!event.relatedTarget) {
      document.querySelector("[data-dropzone]")?.classList.remove("over");
    }
  });
  document.addEventListener("drop", (event) => {
    const zone = document.querySelector("[data-dropzone]");
    if (zone) {
      event.preventDefault();
      zone.classList.remove("over");
      startUploads(event.dataTransfer.files);
    }
  });

  function render() {
    const route = Kit.route();
    const searching = document.activeElement?.dataset.action === "search";
    closeOverlay();
    if (route.view === "login") {
      renderLogin();
    } else {
      renderShell(route);
    }
    // Searching changes the hash, which renders the page again; the search box keeps the focus
    const search = searching && document.querySelector("[data-action=search]");
    if (search) {
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  }

  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    applyTheme();
    render();
  });
  window.addEventListener("hashchange", render);
  applyTheme();
  render();
})();
