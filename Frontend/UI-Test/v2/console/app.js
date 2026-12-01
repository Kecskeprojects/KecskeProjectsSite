// Console: keyboard first and compact. Terminal-like tabs, a command palette, the viewer as a panel beside the list
(function () {
  "use strict";

  const data = window.MockData;
  const app = document.getElementById("app");
  const overlay = document.getElementById("overlay");
  const state = {
    pageSize: 25, selected: 0, drawer: null, fullscreen: false, dialog: null, palette: false, paletteIndex: 0,
    transfers: false, uploads: [], me: data.currentUser, listed: [], result: null,
  };

  const themes = {
    terminal: "Terminal", paper: "Paper", "solarized-dark": "Solarized dark", "solarized-light": "Solarized light",
    gruvbox: "Gruvbox", contrast: "High contrast",
  };
  const tags = { folder: "dir", video: "vid", image: "img", text: "txt", audio: "aud", other: "bin" };

  function applyTheme() {
    document.documentElement.dataset.theme = Kit.stored("co-theme", "terminal");
  }

  const pendingCount = () => data.users.filter((user) => !user.approved).length;
  const bar = (share, width) => {
    const filled = Math.round(share * width);
    return `[${"#".repeat(filled)}${"·".repeat(width - filled)}]`;
  };

  // ---- Login: a block falls, square ripples spread, and the terminal window opens out of them

  function renderLogin() {
    document.title = "login · kecske-projects";
    app.innerHTML = `
      <div class="login-scene">
        <div class="drop">█</div>
        <div class="ripples"><span></span><span></span><span></span></div>
        <div class="window login-window">
          <div class="titlebar"><span class="lights"><i></i><i></i><i></i></span><span>kecske-projects — login</span><span></span></div>
          <div class="window-body" id="login-form">${loginForm("login")}</div>
        </div>
        <button class="link replay" data-action="replay">replay intro</button>
      </div>`;
  }

  function loginForm(mode) {
    const back = `<p class="switch"><a href="#" data-mode="login">‹ back to login</a></p>`;
    if (mode === "register") {
      return `
        <p class="dim"># new accounts wait for an admin's approval</p>
        <form data-form="register">
          <label class="prompt"><span>name:</span><input name="name" required autocomplete="username"></label>
          <label class="prompt"><span>password:</span><input name="password" type="password" required></label>
          <button class="cmd primary">[ register ]</button>
        </form>${back}`;
    }
    if (mode === "reset") {
      return `
        <p class="dim"># reset with the secret key you got at registration</p>
        <form data-form="reset">
          <label class="prompt"><span>name:</span><input name="name" required></label>
          <label class="prompt"><span>secret key:</span><input name="key" required></label>
          <label class="prompt"><span>new password:</span><input name="password" type="password" required></label>
          <button class="cmd primary">[ reset password ]</button>
        </form>${back}`;
    }
    if (mode === "registered") {
      return `
        <p class="ok">✓ account created, waiting for approval</p>
        <p class="dim"># your secret key, shown only once. it's the only way to reset your password:</p>
        ${secretKeyBox(Kit.guid())}${back}`;
    }
    return `
      <p class="typed">Welcome to kecske-projects.</p>
      <form data-form="login">
        <label class="prompt"><span>login:</span><input name="name" value="kecske" autocomplete="username"></label>
        <label class="prompt"><span>password:</span><input name="password" type="password" value="mockup"></label>
        <label class="checkbox"><input type="checkbox" name="remember"><span></span> remember this device</label>
        <button class="cmd primary">[ sign in ]</button>
      </form>
      <p class="switch"><a href="#" data-mode="register">register</a><span class="dim">·</span><a href="#" data-mode="reset">reset password</a></p>`;
  }

  function secretKeyBox(key) {
    return `<div class="secret"><code>${key}</code><button class="cmd" data-action="copy" data-value="${key}">[ copy ]</button></div>`;
  }

  // ---- The shell: tabs on top, the page, and a status bar at the bottom

  function renderShell(route) {
    const page = pages[route.view] || pages.files;
    const content = page(route);
    document.title = `${content.title} · kecske-projects`;
    const tab = (view, label, extra) =>
      `<a class="tab ${route.view === view ? "active" : ""}" href="#/${view}">${label}${extra || ""}</a>`;

    app.innerHTML = `
      <header class="tabbar">
        <a class="brand" href="#/files">kecske<span>://</span>projects</a>
        <nav class="tabs">
          ${tab("files", "files")}
          ${tab("admin", "admin", pendingCount() ? `<span class="count">${pendingCount()}</span>` : "")}
          ${tab("firewall", "whitelist")}
          ${tab("profile", "profile")}
          ${tab("notes", "notes")}
        </nav>
        <button class="cmd palette-button" data-action="palette">${Kit.icon("command")} ctrl+k</button>
      </header>
      <main class="screen ${state.drawer ? "with-drawer" : ""} ${state.drawer && state.fullscreen ? "drawer-full" : ""}">
        <section class="pane">${content.body}</section>
        ${state.drawer ? drawer() : ""}
      </main>
      ${state.transfers ? transfers() : ""}
      <footer class="statusbar">
        <span class="mode">${state.drawer ? "VIEW" : "LIST"}</span>
        <span>${content.status || ""}</span>
        <span class="spacer"></span>
        ${state.uploads.some((upload) => !upload.done) ? `<a href="#" data-action="transfers" class="busy">↑ ${state.uploads.filter((upload) => !upload.done).length} uploading</a>` : ""}
        <span class="dim">? keys</span>
        <a href="#" data-action="palette">theme: ${themes[document.documentElement.dataset.theme]}</a>
        <span>${state.me.name}@kecske-projects</span>
      </footer>`;
    document.querySelector(".row.selected")?.scrollIntoView({ block: "nearest" });
  }

  function pager(result, view, path, query) {
    const go = (page) => Kit.link(view, path, Object.assign({}, query, { page: page }));
    return `
      <div class="pager">
        <a class="cmd ${result.page === 1 ? "disabled" : ""}" href="${go(result.page - 1)}">[ ‹ prev ]</a>
        ${Kit.pageList(result.page, result.pages).map((item) => item === "…" ? `<span class="dim">…</span>`
          : `<a class="pg ${item === result.page ? "current" : ""}" href="${go(item)}">${item}</a>`).join("")}
        <a class="cmd ${result.page === result.pages ? "disabled" : ""}" href="${go(result.page + 1)}">[ next › ]</a>
        <span class="dim">${result.from}-${result.to} of ${result.total}${view === "files" ? " · [ and ] change page" : ""}</span>
      </div>`;
  }

  // ---- Pages

  const pages = {
    files(route) {
      const path = route.path;
      const filter = route.query.get("filter") || "";
      const entries = Kit.listing(path).filter((entry) => entry.name.toLowerCase().includes(filter.toLowerCase()));
      const result = Kit.paginate(entries, Number(route.query.get("page")) || 1, state.pageSize);
      state.listed = result.items;
      state.result = result;
      state.selected = Math.min(state.selected, Math.max(0, result.items.length - 1));
      const segments = path ? path.split("/") : [];

      const rows = result.items.map((entry, index) => {
        const type = entry.kind === "folder" ? "folder" : entry.type;
        return `
          <tr class="row ${index === state.selected ? "selected" : ""}" data-index="${index}">
            <td><span class="tag tag-${type}">${tags[type]}</span></td>
            <td class="name">${Kit.esc(entry.name)}${entry.kind === "folder" ? "/" : ""}</td>
            <td class="num">${entry.kind === "folder" ? `${entry.count} items` : Kit.size(entry.size)}</td>
            <td class="dim">${entry.kind === "folder" ? (entry.roles && !path ? (entry.roles.length ? entry.roles.join(",") : "everyone") : "") : entry.duration ? Kit.duration(entry.duration) : ""}</td>
            <td class="dim">${entry.kind === "folder" ? "" : Kit.isoDate(entry.created)}</td>
            <td class="actions">${entry.kind === "folder" ? "" : `<button class="cmd small" data-action="download" data-index="${index}">[↓]</button>`}</td>
          </tr>`;
      }).join("");

      return {
        title: path ? `~/${path}` : "~",
        status: `~/${path}  ·  page ${result.page}/${result.pages}`,
        body: `
          <div class="prompt-line">
            <span class="user">${state.me.name}@kecske-projects</span>:<a href="#/files">~</a>${segments.map((segment, index) =>
              `/<a href="${Kit.link("files", segments.slice(0, index + 1).join("/"))}">${Kit.esc(segment)}</a>`).join("")}<span class="dim">$</span>
            <span class="dim">ls ${filter ? `| grep ${Kit.esc(filter)} ` : ""}--page ${result.page}</span>
          </div>
          <div class="toolbar">
            <label class="filter"><span class="dim">/</span><input data-action="filter" placeholder="filter this folder" value="${Kit.esc(filter)}"></label>
            ${path ? `<button class="cmd" data-action="pick-files">[ u ] upload</button>` : ""}
            ${path ? `<button class="cmd" data-action="up">[ ⌫ ] up</button>` : ""}
            <button class="cmd" data-action="transfers">[ t ] transfers</button>
          </div>
          <table class="list">
            <thead><tr><th>type</th><th>name</th><th class="num">size</th><th>info</th><th>added</th><th></th></tr></thead>
            <tbody>${rows || `<tr><td colspan="6" class="dim empty">-- empty --</td></tr>`}</tbody>
          </table>
          ${pager(result, "files", path, filter ? { filter: filter } : {})}
          <p class="dim hint">↑↓ or j k select · enter opens · d downloads · u uploads · / filters · backspace goes up</p>`,
      };
    },

    admin(route) {
      const view = route.query.get("view") || "all";
      const filters = { all: () => true, pending: (user) => !user.approved, admins: (user) => user.roles.includes("Admin") };
      const users = data.users.filter(filters[view] || filters.all);
      const result = Kit.paginate(users, Number(route.query.get("page")) || 1, state.pageSize);

      return {
        title: "admin",
        status: `users · ${view} · page ${result.page}/${result.pages}`,
        body: `
          <div class="prompt-line"><span class="user">${state.me.name}@kecske-projects</span>:<span class="dim">~$ users --${view}</span></div>
          <div class="toolbar">
            ${Object.entries({ all: `all (${data.users.length})`, pending: `pending (${pendingCount()})`, admins: "admins" }).map(([key, label]) =>
              `<a class="cmd ${view === key ? "active" : ""}" href="${Kit.link("admin", "", { view: key })}">[ ${label} ]</a>`).join("")}
          </div>
          <table class="list">
            <thead><tr><th class="num">id</th><th>user</th><th>roles</th><th>status</th><th>registered</th><th>last seen</th><th></th></tr></thead>
            <tbody>${result.items.map((user) => `
              <tr>
                <td class="num dim">${user.id}</td>
                <td class="name">${user.name}</td>
                <td>${user.roles.join(", ") || `<span class="dim">-</span>`}</td>
                <td>${user.approved ? `<span class="ok">active</span>` : `<span class="warn">PENDING</span>`}</td>
                <td class="dim">${Kit.isoDate(user.created)}</td>
                <td class="dim">${user.lastLogin ? Kit.relative(user.lastLogin) : "never"}</td>
                <td class="actions">${user.approved
                  ? `<button class="cmd small" data-action="roles" data-user="${user.id}">[ roles ]</button><button class="cmd small" data-action="new-key" data-user="${user.id}">[ new key ]</button>`
                  : `<button class="cmd small primary" data-action="approve" data-user="${user.id}">[ approve ]</button><button class="cmd small danger" data-action="decline" data-user="${user.id}">[ decline ]</button>`}</td>
              </tr>`).join("")}</tbody>
          </table>
          ${pager(result, "admin", "", { view: view })}`,
      };
    },

    firewall() {
      const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
      return {
        title: "whitelist",
        status: `rdp whitelist · ${data.whitelist.length} entries`,
        body: `
          <div class="prompt-line"><span class="user">${state.me.name}@kecske-projects</span>:<span class="dim">~$ whitelist</span></div>
          <div class="boxes">
            <div class="box">
              <div class="box-title">your address</div>
              <div class="big">${data.myIp}</div>
              <p class="dim">${mine ? `allowed, ${Kit.minutesLeft(mine.expires)} min left` : "not allowed"}</p>
              <button class="cmd primary" data-action="allow-me">[ ${mine ? "extend" : "allow"} ${data.whitelistMinutes} min ]</button>
            </div>
            <form class="box" data-form="allow-ip">
              <div class="box-title">allow another address</div>
              <label class="prompt"><span>$ allow</span><input name="ip" placeholder="203.0.113.7"><span class="dim">--minutes ${data.whitelistMinutes}</span></label>
              <p class="dim"># ipv4 only, no leading zeros (windows firewall rejects them)</p>
              <button class="cmd">[ enter ]</button>
            </form>
          </div>
          <table class="list">
            <thead><tr><th>address</th><th>by</th><th>added</th><th>time left</th><th>status</th><th></th></tr></thead>
            <tbody>${data.whitelist.map((entry, index) => {
              const left = Kit.minutesLeft(entry.expires);
              const share = Math.max(0, Math.min(1, left / data.whitelistMinutes));
              return `
                <tr>
                  <td class="name">${entry.ip}${entry.ip === data.myIp ? ` <span class="dim">(you)</span>` : ""}</td>
                  <td>${entry.by}</td>
                  <td class="dim">${Kit.relative(entry.added)}</td>
                  <td><span class="ascii-bar">${bar(share, 12)}</span> <span class="dim">${left > 0 ? `${left}m` : "0m"}</span></td>
                  <td>${left > 0 ? `<span class="ok">allowed</span>` : entry.connected ? `<span class="warn">expired, connected</span>` : `<span class="dim">expired</span>`}</td>
                  <td class="actions"><button class="cmd small danger" data-action="remove-ip" data-index="${index}">[ remove ]</button></td>
                </tr>`;
            }).join("")}</tbody>
          </table>
          <p class="dim hint"># an address leaves the rule after ${data.whitelistMinutes} minutes, unless an rdp connection from it is still open</p>`,
      };
    },

    profile() {
      const me = state.me;
      const current = document.documentElement.dataset.theme;
      return {
        title: "profile",
        status: "~/.config/profile",
        body: `
          <div class="prompt-line"><span class="user">${me.name}@kecske-projects</span>:<span class="dim">~$ cat ~/.config/profile</span></div>
          <div class="config">
            <div class="section">[account]</div>
            <div class="kv"><span>name</span><span>= ${me.name}</span></div>
            <div class="kv"><span>roles</span><span>= ${me.roles.join(", ")}</span></div>
            <div class="kv"><span>member_since</span><span>= ${Kit.isoDate(me.created)}</span></div>
            <div class="kv"><span>last_login</span><span>= ${me.lastLogin ? Kit.relative(me.lastLogin) : "now"}</span></div>

            <div class="section">[security]</div>
            <form class="kv" data-form="password">
              <span>password</span>
              <span class="inline-form"><input type="password" name="current" placeholder="current"><input type="password" name="new" placeholder="new"><input type="password" name="repeat" placeholder="repeat"><button class="cmd">[ change ]</button></span>
            </form>
            <div class="kv"><span>secret_key</span><span><span class="dim">= ******** </span><button class="cmd" data-action="my-key">[ regenerate ]</button> <span class="dim"># the old key stops working</span></span></div>

            <div class="section">[appearance]</div>
            <div class="kv"><span>theme</span><span>= ${current}</span></div>
            <div class="theme-list">${Object.entries(themes).map(([key, label]) => `
              <button class="theme-option theme-${key} ${current === key ? "active" : ""}" data-action="theme" data-value="${key}">
                <span class="swatches"><i></i><i></i><i></i><i></i></span><span>${current === key ? "●" : "○"} ${label}</span>
              </button>`).join("")}</div>
          </div>`,
      };
    },

    notes() {
      return { title: "notes", status: "design notes", body: document.getElementById("notes").innerHTML };
    },
  };

  function drawer() {
    const { items, index } = state.drawer;
    const file = items[index];
    return `
      <aside class="drawer">
        <div class="drawer-head">
          <span class="tag tag-${file.type}">${tags[file.type]}</span>
          <strong>${Kit.esc(file.name)}</strong>
          <button class="cmd small" data-action="fullscreen">[ f ]</button>
          <button class="cmd small" data-action="close">[ esc ]</button>
        </div>
        <div class="meta">
          <span>type</span><span>${Kit.typeLabel(file)}</span>
          <span>size</span><span>${Kit.size(file.size)} (${file.size.toLocaleString("en-GB")} bytes)</span>
          <span>added</span><span>${Kit.dateTime(file.created)}</span>
          <span>path</span><span>~/${Kit.esc(file.path)}</span>
        </div>
        <div class="drawer-body">${Kit.preview(file)}</div>
        <div class="drawer-foot">
          <button class="cmd" data-action="previous" ${index === 0 ? "disabled" : ""}>[ ← prev ]</button>
          <span class="dim">${index + 1}/${items.length}</span>
          <button class="cmd" data-action="next" ${index === items.length - 1 ? "disabled" : ""}>[ next → ]</button>
          <span class="spacer"></span>
          <button class="cmd primary" data-action="download-current">[ d ] download</button>
        </div>
      </aside>`;
  }

  function transfers() {
    return `
      <section class="transfers">
        <div class="transfers-head"><span>transfers</span><span class="dim">chunks of ${Kit.size(data.chunkSize)}, one request each</span><span class="spacer"></span><button class="cmd small" data-action="transfers">[ t ] hide</button></div>
        ${state.uploads.length ? state.uploads.map((upload) => `
          <div class="transfer"><span class="${upload.done ? "ok" : "warn"}">${upload.done ? "done" : "up  "}</span>
            <span class="name">${Kit.esc(upload.name)}</span>
            <span class="ascii-bar">${bar(upload.progress, 24)}</span>
            <span>${String(Math.round(upload.progress * 100)).padStart(3, " ")}%</span>
            <span class="dim">chunk ${upload.chunk}/${upload.chunks} → ~/${Kit.esc(upload.folder)}</span></div>`).join("")
          : `<div class="dim">-- no transfers. press u in a folder, or drop files on the list --</div>`}
      </section>`;
  }

  // ---- The command palette

  function commands() {
    const list = [
      { label: "go files", hint: "the category list", run: () => { location.hash = "#/files"; } },
      { label: "go admin", hint: `${pendingCount()} pending`, run: () => { location.hash = "#/admin"; } },
      { label: "go whitelist", hint: "rdp", run: () => { location.hash = "#/firewall"; } },
      { label: "go profile", hint: "", run: () => { location.hash = "#/profile"; } },
      { label: "go notes", hint: "design notes", run: () => { location.hash = "#/notes"; } },
      { label: "allow my ip", hint: data.myIp, run: () => allowMine() },
      { label: "upload", hint: "into the open folder", run: () => document.getElementById("file-input").click() },
      { label: "sign out", hint: "", run: () => { location.hash = "#/login"; } },
    ];
    Object.keys(data.tree).forEach((path) => list.push({ label: `open ~/${path}`, hint: "folder", run: () => { location.hash = Kit.link("files", path); } }));
    Object.entries(themes).forEach(([key, label]) => list.push({ label: `theme ${key}`, hint: label, run: () => setTheme(key) }));
    return list;
  }

  function renderPalette() {
    if (!state.palette) {
      overlay.innerHTML = "";
      return;
    }
    const input = overlay.querySelector(".palette input");
    const query = input ? input.value : "";
    const matches = commands().filter((command) => fuzzy(command.label, query)).slice(0, 12);
    state.paletteIndex = Math.min(state.paletteIndex, Math.max(0, matches.length - 1));
    state.matches = matches;
    const listMarkup = matches.map((command, index) =>
      `<div class="palette-item ${index === state.paletteIndex ? "selected" : ""}" data-action="run" data-index="${index}"><span>${command.label}</span><span class="dim">${command.hint}</span></div>`).join("")
      || `<div class="dim palette-item">-- no match --</div>`;
    if (input) {
      overlay.querySelector(".palette-list").innerHTML = listMarkup;
      return;
    }
    overlay.innerHTML = `
      <div class="scrim" data-action="close-palette">
        <div class="palette window">
          <label class="prompt"><span>&gt;</span><input placeholder="type a command: go, open, theme, upload…" autocomplete="off"></label>
          <div class="palette-list">${listMarkup}</div>
        </div>
      </div>`;
    overlay.querySelector(".palette input").focus();
  }

  function fuzzy(text, query) {
    let position = 0;
    for (const char of query.toLowerCase()) {
      position = text.toLowerCase().indexOf(char, position);
      if (position < 0) {
        return false;
      }
      position++;
    }
    return true;
  }

  function renderDialog() {
    if (!state.dialog) {
      if (!state.palette) {
        overlay.innerHTML = "";
      }
      return;
    }
    overlay.innerHTML = `
      <div class="scrim" data-action="close">
        <div class="window dialog">
          <div class="titlebar"><span class="lights"><i></i><i></i><i></i></span><span>${state.dialog.title}</span><span></span></div>
          <div class="window-body">${state.dialog.body}<div class="dialog-buttons">${state.dialog.buttons}</div></div>
        </div>
      </div>`;
  }

  // ---- Actions

  function setTheme(key) {
    Kit.store("co-theme", key);
    applyTheme();
    render();
  }

  function allowMine() {
    const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
    const expires = new Date(data.now.getTime() + data.whitelistMinutes * 60000);
    if (mine) {
      mine.expires = expires;
    } else {
      data.whitelist.unshift({ ip: data.myIp, by: state.me.name, added: data.now, expires: expires, connected: false });
    }
    Kit.toast(`ok: ${data.myIp} allowed for ${data.whitelistMinutes} min`, "success");
    render();
  }

  function openSelected() {
    const entry = state.listed[state.selected];
    if (!entry) {
      return;
    }
    if (entry.kind === "folder") {
      state.selected = 0;
      location.hash = Kit.link("files", entry.path);
      return;
    }
    const files = state.listed.filter((item) => item.kind === "file");
    state.drawer = { items: files, index: files.indexOf(entry) };
    renderShell(Kit.route());
  }

  function startUploads(fileList) {
    const folder = Kit.route().path;
    if (!folder) {
      Kit.toast("error: open a folder first", "error");
      return;
    }
    state.transfers = true;
    Array.from(fileList).forEach((file) => {
      const upload = { name: file.name, size: file.size || 50 * 1024 * 1024, folder: folder, progress: 0, chunk: 1, chunks: 1, done: false };
      state.uploads.push(upload);
      let last = 0;
      Kit.simulateUpload(upload, (fraction, chunk, chunks) => {
        Object.assign(upload, { progress: fraction, chunk: chunk, chunks: chunks });
        if (performance.now() - last > 100) {
          last = performance.now();
          refreshTransfers();
        }
      }, () => {
        upload.done = true;
        Kit.toast(`ok: ${upload.name} → ~/${upload.folder}`, "success");
        renderShell(Kit.route());
      });
    });
    renderShell(Kit.route());
  }

  function refreshTransfers() {
    const pane = document.querySelector(".transfers");
    if (pane) {
      pane.outerHTML = transfers();
    }
  }

  function openDialog(title, body, buttons) {
    state.dialog = { title: title, body: body, buttons: buttons };
    renderDialog();
  }

  function closeDialog() {
    state.dialog = null;
    renderDialog();
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode], tr.row");
    if (!target) {
      return;
    }
    if (target.dataset.mode) {
      event.preventDefault();
      document.getElementById("login-form").innerHTML = loginForm(target.dataset.mode);
      return;
    }
    const action = target.dataset.action;
    if ((action === "close" || action === "close-palette") && event.target !== target && !event.target.closest("button")) {
      return;
    }
    const user = data.users.find((candidate) => String(candidate.id) === target.dataset.user);
    switch (action) {
      case "replay":
        renderLogin();
        break;
      case "copy":
        navigator.clipboard?.writeText(target.dataset.value);
        Kit.toast("ok: copied");
        break;
      case "palette":
        event.preventDefault();
        state.palette = true;
        state.paletteIndex = 0;
        renderPalette();
        break;
      case "close-palette":
        state.palette = false;
        renderPalette();
        break;
      case "run":
        state.palette = false;
        renderPalette();
        state.matches[Number(target.dataset.index)].run();
        break;
      case "theme":
        setTheme(target.dataset.value);
        break;
      case "pick-files":
        document.getElementById("file-input").click();
        break;
      case "up": {
        const path = Kit.route().path;
        location.hash = Kit.link("files", path.split("/").slice(0, -1).join("/"));
        break;
      }
      case "transfers":
        event.preventDefault();
        state.transfers = !state.transfers;
        renderShell(Kit.route());
        break;
      case "download":
        Kit.toast(`ok: downloading ${state.listed[Number(target.dataset.index)].name}`);
        break;
      case "download-current":
        Kit.toast(`ok: downloading ${state.drawer.items[state.drawer.index].name}`);
        break;
      case "fullscreen":
        state.fullscreen = !state.fullscreen;
        renderShell(Kit.route());
        break;
      case "close":
        if (state.dialog) {
          closeDialog();
        } else {
          state.drawer = null;
          state.fullscreen = false;
          renderShell(Kit.route());
        }
        break;
      case "previous":
      case "next":
        state.drawer.index = Math.min(state.drawer.items.length - 1, Math.max(0, state.drawer.index + (action === "next" ? 1 : -1)));
        renderShell(Kit.route());
        break;
      case "approve":
      case "roles":
        openDialog(action === "approve" ? `approve ${user.name}` : `roles ${user.name}`,
          `<p class="dim"># ${action === "approve" ? "pick the roles the account starts with" : "roles open the categories that list them"}</p>
           <div class="checks">${data.roles.map((role) => `<label class="checkbox"><input type="checkbox" value="${role}" ${user.roles.includes(role) || (action === "approve" && role === "Friends") ? "checked" : ""}><span></span> ${role}</label>`).join("")}</div>`,
          `<button class="cmd" data-action="close">[ cancel ]</button><button class="cmd primary" data-action="save-roles" data-user="${user.id}" ${action === "approve" ? 'data-approve="true"' : ""}>[ ${action === "approve" ? "approve" : "save"} ]</button>`);
        break;
      case "save-roles":
        user.roles = Array.from(overlay.querySelectorAll(".checks input:checked")).map((input) => input.value);
        if (target.dataset.approve) {
          user.approved = true;
        }
        closeDialog();
        render();
        Kit.toast(`ok: ${user.name} ${target.dataset.approve ? "approved" : "updated"}`, "success");
        break;
      case "decline":
        openDialog(`decline ${user.name}`, `<p>delete the registration of <b>${user.name}</b>? they can register again.</p>`,
          `<button class="cmd" data-action="close">[ cancel ]</button><button class="cmd danger" data-action="confirm-decline" data-user="${user.id}">[ decline ]</button>`);
        break;
      case "confirm-decline":
        data.users.splice(data.users.indexOf(user), 1);
        closeDialog();
        render();
        Kit.toast(`ok: declined ${user.name}`);
        break;
      case "new-key":
      case "my-key": {
        const who = user || state.me;
        openDialog(`new key ${who.name}`, `<p class="warn">! the current key of ${who.name} stops working</p>`,
          `<button class="cmd" data-action="close">[ cancel ]</button><button class="cmd primary" data-action="confirm-key" data-user="${who.id}">[ generate ]</button>`);
        break;
      }
      case "confirm-key":
        openDialog(`new key ${user.name}`, `<p class="dim"># shown only now</p>${secretKeyBox(Kit.guid())}`, `<button class="cmd primary" data-action="close">[ done ]</button>`);
        break;
      case "allow-me":
        allowMine();
        break;
      case "remove-ip": {
        const [entry] = data.whitelist.splice(Number(target.dataset.index), 1);
        render();
        Kit.toast(`ok: removed ${entry.ip}`);
        break;
      }
      default:
        if (target.matches("tr.row")) {
          state.selected = Number(target.dataset.index);
          openSelected();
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
        Kit.toast("ok: password reset", "success");
        break;
      case "password":
        Kit.toast(values.new && values.new === values.repeat ? "ok: password changed" : "error: the new passwords differ",
          values.new && values.new === values.repeat ? "success" : "error");
        break;
      case "allow-ip":
        if (!Kit.validIpv4(values.ip)) {
          Kit.toast("error: not an ipv4 address windows firewall takes", "error");
          return;
        }
        data.whitelist.push({ ip: values.ip, by: state.me.name, added: data.now, expires: new Date(data.now.getTime() + data.whitelistMinutes * 60000), connected: false });
        render();
        Kit.toast(`ok: ${values.ip} allowed`, "success");
        break;
    }
  });

  document.addEventListener("change", (event) => {
    if (event.target.id === "file-input") {
      startUploads(event.target.files);
      event.target.value = "";
    }
  });

  let filterTimer;
  document.addEventListener("input", (event) => {
    if (event.target.closest(".palette")) {
      state.paletteIndex = 0;
      renderPalette();
      return;
    }
    if (event.target.dataset.action === "filter") {
      clearTimeout(filterTimer);
      filterTimer = setTimeout(() => {
        state.selected = 0;
        const value = event.target.value;
        location.hash = Kit.link("files", Kit.route().path, value ? { filter: value } : undefined);
      }, 250);
    }
  });

  // The keyboard drives the list: selection, opening, paging, uploading; ctrl+k opens the palette
  document.addEventListener("keydown", (event) => {
    const typing = event.target instanceof Element && event.target.matches("input, textarea, select");
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      state.palette = !state.palette;
      state.paletteIndex = 0;
      renderPalette();
      return;
    }
    if (state.palette) {
      if (event.key === "Escape") {
        state.palette = false;
        renderPalette();
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        state.paletteIndex = Math.max(0, Math.min(state.matches.length - 1, state.paletteIndex + (event.key === "ArrowDown" ? 1 : -1)));
        renderPalette();
      } else if (event.key === "Enter" && state.matches[state.paletteIndex]) {
        const command = state.matches[state.paletteIndex];
        state.palette = false;
        renderPalette();
        command.run();
      }
      return;
    }
    if (event.key === "Escape") {
      if (state.dialog) {
        closeDialog();
      } else if (state.drawer) {
        state.drawer = null;
        state.fullscreen = false;
        renderShell(Kit.route());
      } else if (typing) {
        event.target.blur();
      }
      return;
    }
    if (typing || state.dialog || Kit.route().view === "login") {
      return;
    }

    const route = Kit.route();
    if (state.drawer) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        state.drawer.index = Math.min(state.drawer.items.length - 1, Math.max(0, state.drawer.index + (event.key === "ArrowRight" ? 1 : -1)));
        renderShell(route);
      } else if (event.key === "f") {
        state.fullscreen = !state.fullscreen;
        renderShell(route);
      } else if (event.key === "d") {
        Kit.toast(`ok: downloading ${state.drawer.items[state.drawer.index].name}`);
      }
      return;
    }
    if (event.key === "?") {
      openDialog("keys", `<div class="keys">${[["↑ ↓ / j k", "select"], ["enter", "open"], ["backspace", "up a folder"], ["d", "download"], ["u", "upload"],
        ["t", "transfers"], ["/", "filter"], ["[ ]", "previous / next page"], ["ctrl+k", "command palette"], ["esc", "close"]]
        .map(([key, label]) => `<span class="key">${key}</span><span>${label}</span>`).join("")}</div>`, `<button class="cmd primary" data-action="close">[ ok ]</button>`);
      return;
    }
    if (event.key === "t") {
      state.transfers = !state.transfers;
      renderShell(route);
    }
    if (route.view !== "files") {
      return;
    }
    const move = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[event.key];
    if (move) {
      event.preventDefault();
      state.selected = Math.max(0, Math.min(state.listed.length - 1, state.selected + move));
      renderShell(route);
    } else if (event.key === "Enter") {
      openSelected();
    } else if (event.key === "Backspace" && route.path) {
      location.hash = Kit.link("files", route.path.split("/").slice(0, -1).join("/"));
    } else if (event.key === "d" && state.listed[state.selected]?.kind === "file") {
      Kit.toast(`ok: downloading ${state.listed[state.selected].name}`);
    } else if (event.key === "u" && route.path) {
      document.getElementById("file-input").click();
    } else if (event.key === "/") {
      event.preventDefault();
      document.querySelector("[data-action=filter]")?.focus();
    } else if ((event.key === "]" || event.key === "[") && state.result) {
      const page = state.result.page + (event.key === "]" ? 1 : -1);
      if (page >= 1 && page <= state.result.pages) {
        state.selected = 0;
        location.hash = Kit.link("files", route.path, Object.assign({ page: page }, route.query.get("filter") ? { filter: route.query.get("filter") } : {}));
      }
    }
  });

  ["dragover", "drop"].forEach((type) => document.addEventListener(type, (event) => {
    if (Kit.route().view !== "files" || !Kit.route().path) {
      return;
    }
    event.preventDefault();
    if (type === "drop") {
      startUploads(event.dataTransfer.files);
    }
  }));

  function render() {
    const route = Kit.route();
    const filtering = document.activeElement?.dataset.action === "filter";
    state.drawer = null;
    state.fullscreen = false;
    if (route.view === "login") {
      overlay.innerHTML = "";
      renderLogin();
      return;
    }
    renderShell(route);
    renderDialog();
    const filter = filtering && document.querySelector("[data-action=filter]");
    if (filter) {
      filter.focus();
      filter.setSelectionRange(filter.value.length, filter.value.length);
    }
  }

  window.addEventListener("hashchange", () => {
    state.dialog = null;
    render();
  });
  applyTheme();
  render();
})();
