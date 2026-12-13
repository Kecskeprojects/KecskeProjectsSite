// What the round 3 Theater variants share: themes, the login card, thumbnails, the viewer's state, dialogs,
// the user and whitelist actions, uploads and dropping files
(function () {
  "use strict";

  const data = window.MockData;
  const me = data.currentUser;
  const $ = (id) => document.getElementById(id);

  // Dark themes first, light ones last
  const themes = {
    midnight: { label: "Midnight", note: "Deep blue, violet glow" },
    noir: { label: "Noir", note: "Black and gold" },
    aurora: { label: "Aurora", note: "Teal and pink lights" },
    ember: { label: "Ember", note: "Glowing orange and red" },
    forest: { label: "Forest", note: "Deep green and lime" },
    ocean: { label: "Ocean", note: "Navy, blue and cyan" },
    daylight: { label: "Daylight", note: "Warm white, violet and pink", light: true },
    paper: { label: "Paper", note: "Cream, teal and gold", light: true },
  };

  // The themes as [heading, [[key, theme], ...]] groups, for lists that show Dark and Light apart
  function themeGroups() {
    const entries = Object.entries(themes);
    return [["Dark", entries.filter(([, theme]) => !theme.light)], ["Light", entries.filter(([, theme]) => theme.light)]];
  }

  // What gives an element a theme's colors: the page, a swatch or a preview
  const themeAttributes = (key) => `data-theme="${key}" data-scheme="${themes[key].light ? "light" : "dark"}"`;
  const swatch = (key) => `<span class="swatch" ${themeAttributes(key)}></span>`;

  // A stored theme that no longer exists falls back to Midnight
  function applyTheme() {
    const stored = Kit.stored("v3-theme", "midnight");
    const key = themes[stored] ? stored : "midnight";
    document.documentElement.dataset.theme = key;
    document.documentElement.dataset.scheme = themes[key].light ? "light" : "dark";
  }

  // The light ones start a row of their own
  function themeDots() {
    const current = document.documentElement.dataset.theme;
    return themeGroups().map(([, entries]) => entries.map(([key, theme]) =>
      `<button class="theme-dot" aria-pressed="${current === key}" data-action="theme" data-value="${key}" title="${theme.label}">${swatch(key)}</button>`).join("")).join(`<span class="theme-break"></span>`);
  }

  const initial = (name) => name.charAt(0).toUpperCase();
  const avatar = (name, size) => `<span class="avatar ${size || ""}" style="--hue:${Kit.hash(name) % 360}">${initial(name)}</span>`;
  const pendingCount = () => data.users.filter((user) => !user.approved).length;

  // ---- Login

  function loginScene() {
    return `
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
        <p class="muted lead">An admin lets new accounts in. You'll get a secret key; keep it, it resets your password.</p>
        <form data-form="register">
          <div class="field"><input name="name" placeholder=" " required><label>User name</label></div>
          <div class="field"><input name="password" type="password" placeholder=" " required><label>Password</label></div>
          <button class="button glow wide">Create account</button>
        </form>${back}`;
    }
    if (mode === "reset") {
      return `
        <h1>Forgot your password?</h1>
        <p class="muted lead">Your secret key from the registration sets a new one.</p>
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
        <p class="muted lead">This is your secret key. It's shown only now, and it's the only way to reset your password.</p>
        ${secretKeyBox(Kit.guid())}
        <p class="muted small">You can sign in once an admin approves the account.</p>${back}`;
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

  // ---- Thumbnails

  function thumbnail(entry, className) {
    const css = `thumb ${className || ""}`;
    if (entry.kind === "folder") {
      const inside = Kit.listing(entry.path).filter((item) => item.kind === "file").slice(0, 3);
      return `<div class="${css} folder-thumb">${inside.map((item) => `<span>${Kit.picture(item.name, "art")}</span>`).join("")}${Kit.icon("folder", "corner")}</div>`;
    }
    switch (entry.type) {
      case "video":
        return `<div class="${css}">${Kit.picture(entry.name, "art")}<span class="play">${Kit.icon("play")}</span><span class="badge">${Kit.duration(entry.duration)}</span></div>`;
      case "image":
        return `<div class="${css}">${Kit.picture(entry.name, "art")}</div>`;
      case "audio":
        return `<div class="${css} tile audio" style="--hue:${Kit.hash(entry.name) % 360}">${Kit.icon("audio")}<span class="badge">${Kit.duration(entry.duration)}</span></div>`;
      case "text":
        return `<div class="${css} tile text"><pre>${Kit.esc(Kit.textPreview(entry.name).slice(0, 120))}</pre></div>`;
      default:
        return `<div class="${css} tile other">${Kit.icon("other")}<span>.${Kit.esc(Kit.extensionOf(entry.name))}</span></div>`;
    }
  }

  function meta(entry) {
    return entry.kind === "folder" ? `${entry.count} items` : `${Kit.typeLabel(entry)} · ${Kit.size(entry.size)} · ${Kit.date(entry.created)}`;
  }

  // ---- The viewer: the state and keys are shared, each variant draws it its own way

  const viewer = {
    items: null,
    index: 0,
    draw: null,
    open(items, index, draw) {
      viewer.items = items;
      viewer.index = index;
      viewer.draw = draw;
      viewer.render();
    },
    close() {
      viewer.items = null;
      if ($("overlay").open) {
        $("overlay").close();
      }
      $("overlay").innerHTML = "";
    },
    get isOpen() {
      return viewer.items !== null;
    },
    get current() {
      return viewer.items?.[viewer.index];
    },
    move(step) {
      viewer.index = Math.min(viewer.items.length - 1, Math.max(0, viewer.index + step));
      viewer.render();
    },
    render() {
      $("overlay").innerHTML = viewer.draw(viewer.items, viewer.index);
      if (!$("overlay").open) {
        $("overlay").showModal();
      }
      $("overlay").querySelector(".frame[aria-current], .up-next [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
    },
  };

  // Esc closes the viewer's <dialog> by itself: "cancel" comes at once, "close" after (or alone, where a browser skips "cancel")
  $("overlay").addEventListener("cancel", () => viewer.close());
  $("overlay").addEventListener("close", () => {
    // A late "close" from an earlier viewer is ignored
    if (viewer.isOpen && !$("overlay").open) {
      viewer.close();
    }
  });

  // A click on a modal <dialog>'s backdrop lands on the dialog itself, outside its box
  function isBackdropClick(event) {
    if (!(event.target instanceof HTMLDialogElement)) {
      return false;
    }
    const box = event.target.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  }

  function lightbox(items, index) {
    const file = items[index];
    return `
      <div class="lightbox">
        <header>
          <div class="titles"><strong>${Kit.esc(file.name)}</strong><small>${meta(file)}</small></div>
          <button class="button" data-action="download-current">${Kit.icon("download")} Download</button>
          <button class="icon-button" data-action="viewer-close" title="Close (Esc)">${Kit.icon("close")}</button>
        </header>
        <div class="stage">
          <button class="nav-arrow left" data-action="viewer-previous" ${index === 0 ? "disabled" : ""}>${Kit.icon("left")}</button>
          <div class="stage-content">${Kit.preview(file)}</div>
          <button class="nav-arrow right" data-action="viewer-next" ${index === items.length - 1 ? "disabled" : ""}>${Kit.icon("right")}</button>
        </div>
        <footer class="filmstrip">${items.map((item, itemIndex) =>
          `<button class="frame" ${itemIndex === index ? `aria-current="true"` : ""} data-action="viewer-jump" data-index="${itemIndex}" title="${Kit.esc(item.name)}">${thumbnail(item)}</button>`).join("")}</footer>
      </div>`;
  }

  // ---- Dialogs, in their own layer over the viewer

  let dialog = null;

  function openDialog(title, body, buttons) {
    dialog = { title: title, body: body, buttons: buttons };
    renderDialog();
  }

  function closeDialog() {
    dialog = null;
    renderDialog();
  }

  // Closing by a button, Esc or the backdrop also takes the upload list off the screen
  function dismissDialog() {
    uploadsOpen = false;
    closeDialog();
    renderUploads();
  }

  function renderDialog() {
    const layer = $("dialog");
    if (!dialog) {
      if (layer.open) {
        layer.close();
      }
      layer.innerHTML = "";
      return;
    }
    layer.innerHTML = `
      <div class="dialog">
        <h2 id="dialog-title">${dialog.title}</h2>
        <div class="dialog-body">${typeof dialog.body === "function" ? dialog.body() : dialog.body}</div>
        <footer>${dialog.buttons}</footer>
      </div>`;
    if (!layer.open) {
      layer.showModal();
    }
  }

  $("dialog").addEventListener("cancel", () => dismissDialog());
  $("dialog").addEventListener("close", () => {
    if (dialog && !$("dialog").open) {
      dismissDialog();
    }
  });
  $("dialog").addEventListener("click", (event) => {
    if (isBackdropClick(event)) {
      dismissDialog();
    }
  });

  function roleToggles(user, defaults) {
    return `<div class="role-toggles" data-user="${user.id}">${data.roles.map((role) =>
      `<label class="role-toggle"><input type="checkbox" value="${role}" ${(defaults || user.roles).includes(role) ? "checked" : ""}><span>${role}</span></label>`).join("")}</div>`;
  }

  // ---- Uploads: a pill shows the running ones, and dropped files go into the open folder

  const uploads = [];
  let uploadsOpen = false;

  function startUploads(fileList, folder, onDone) {
    if (!folder) {
      Kit.toast("Open a folder to upload into it", "error");
      return;
    }
    Array.from(fileList).forEach((file) => {
      const upload = { name: file.name, size: file.size || 50 * 1024 * 1024, folder: folder, progress: 0, chunk: 1, chunks: 1, done: false };
      uploads.push(upload);
      Kit.simulateUpload(upload, (fraction, chunk, chunks) => {
        Object.assign(upload, { progress: fraction, chunk: chunk, chunks: chunks });
        renderUploads();
      }, () => {
        upload.done = true;
        renderUploads();
        Kit.toast(`${upload.name} is in ${upload.folder}`, "success");
        onDone?.(folder);
      });
    });
    renderUploads();
  }

  function uploadRows() {
    return uploads.length ? uploads.map((upload) => `
      <div class="upload-row">
        <span>${Kit.esc(upload.name)}</span>
        <div class="meter"><span style="width:${Math.round(upload.progress * 100)}%"></span></div>
        <small class="muted">${upload.done ? "Done" : `Chunk ${upload.chunk}/${upload.chunks}`}</small>
      </div>`).join("") : `<p class="muted">No uploads yet.</p>`;
  }

  function renderUploads() {
    const list = document.getElementById("upload-list");
    if (list) {
      list.innerHTML = uploadRows();
    }
    const running = uploads.filter((upload) => !upload.done);
    let pill = document.getElementById("upload-pill");
    if (!running.length || uploadsOpen) {
      pill?.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement("button");
      pill.id = "upload-pill";
      pill.className = "upload-pill glass";
      pill.dataset.action = "uploads";
      document.body.appendChild(pill);
    }
    const share = running.reduce((sum, upload) => sum + upload.progress, 0) / running.length;
    pill.innerHTML = `${Kit.icon("upload")} Uploading ${running.length} file${running.length > 1 ? "s" : ""} · ${Math.round(share * 100)}%<span class="pill-bar" style="width:${Math.round(share * 100)}%"></span>`;
  }

  function openUploadDialog(folder) {
    uploadsOpen = true;
    openDialog(folder ? `Upload to ${Kit.esc(folder)}` : "Uploads", () => `
      ${folder ? `<div class="drop-target">${Kit.icon("upload")}<strong>Drop videos, photos or anything else</strong>
        <span class="muted">or <a href="#" data-action="pick-files">choose files</a> · big files go up in 92 MB chunks</span></div>` : ""}
      <div id="upload-list">${uploadRows()}</div>`, `<button class="button" data-action="close-dialog">Done</button>`);
  }

  // Only dragged files count, and only where a folder is open
  function enableFileDrop(currentFolder, onDone) {
    let depth = 0;
    const overlay = document.querySelector(".drop-overlay span");
    document.addEventListener("dragenter", (event) => {
      if (!Kit.isFileDrag(event) || !currentFolder()) {
        return;
      }
      event.preventDefault();
      depth++;
      overlay.textContent = `Drop to upload into ${currentFolder()}`;
      document.body.classList.add("dragging");
    });
    document.addEventListener("dragover", (event) => {
      if (document.body.classList.contains("dragging")) {
        event.preventDefault();
      }
    });
    document.addEventListener("dragleave", () => {
      depth = Math.max(0, depth - 1);
      if (!depth) {
        document.body.classList.remove("dragging");
      }
    });
    document.addEventListener("drop", (event) => {
      if (!document.body.classList.contains("dragging")) {
        return;
      }
      event.preventDefault();
      depth = 0;
      document.body.classList.remove("dragging");
      startUploads(event.dataTransfer.files, currentFolder(), onDone);
    });
    document.getElementById("file-input").addEventListener("change", (event) => {
      startUploads(event.target.files, currentFolder(), onDone);
      event.target.value = "";
    });
  }

  // ---- The clicks and forms every variant shares; each returns true when it handled the event

  // The clipboard needs https or localhost, and the browser may refuse it
  function copyText(text) {
    const failed = () => Kit.toast("Couldn't copy: select it and copy it by hand", "error");
    if (!navigator.clipboard) {
      failed();
      return;
    }
    navigator.clipboard.writeText(text).then(() => Kit.toast("Copied"), failed);
  }

  function handleClick(event, target, rerender) {
    const action = target.dataset.action;
    if (target.dataset.mode) {
      event.preventDefault();
      $("login-form").innerHTML = loginForm(target.dataset.mode);
      return true;
    }
    const user = data.users.find((candidate) => String(candidate.id) === target.dataset.user);

    switch (action) {
      case "replay":
        $("app").innerHTML = loginScene();
        return true;
      case "copy":
        copyText(target.dataset.value);
        return true;
      case "theme":
        Kit.store("v3-theme", target.dataset.value);
        applyTheme();
        rerender();
        return true;
      case "close-dialog":
        dismissDialog();
        return true;
      case "uploads":
        openUploadDialog("");
        return true;
      case "pick-files":
        event.preventDefault();
        $("file-input").click();
        return true;
      case "viewer-close":
        viewer.close();
        return true;
      case "viewer-previous":
      case "viewer-next":
        viewer.move(action === "viewer-next" ? 1 : -1);
        return true;
      case "viewer-jump":
        viewer.index = Number(target.dataset.index);
        viewer.render();
        return true;
      case "download-current":
        Kit.toast(`Downloading ${viewer.current.name}`);
        return true;
      case "approve": {
        const toggles = document.querySelector(`.role-toggles[data-user="${user.id}"]`);
        user.roles = toggles ? Array.from(toggles.querySelectorAll("input:checked")).map((input) => input.value) : ["Friends"];
        user.approved = true;
        Kit.toast(`${user.name} is in, as ${user.roles.join(", ") || "no role yet"}`, "success");
        rerender();
        return true;
      }
      case "decline":
        openDialog("Decline the request?", `<p>The registration of <strong>${user.name}</strong> is deleted; they can register again.</p>`,
          `<button class="button" data-action="close-dialog">Keep it</button><button class="button danger" data-action="confirm-decline" data-user="${user.id}">Decline</button>`);
        return true;
      case "confirm-decline":
        data.users.splice(data.users.indexOf(user), 1);
        closeDialog();
        rerender();
        Kit.toast(`Declined ${user.name}`);
        return true;
      case "roles":
        openDialog(`Roles of ${user.name}`, `${roleToggles(user)}<p class="muted small">Roles open the categories that list them. Public is open to everyone.</p>`,
          `<button class="button" data-action="close-dialog">Cancel</button><button class="button glow" data-action="save-roles" data-user="${user.id}">Save</button>`);
        return true;
      case "save-roles": {
        const scope = target.closest(".dialog") || document;
        user.roles = Array.from(scope.querySelectorAll(`.role-toggles[data-user="${user.id}"] input:checked`)).map((input) => input.value);
        closeDialog();
        rerender();
        Kit.toast(`Saved the roles of ${user.name}`, "success");
        return true;
      }
      case "new-key":
      case "my-key": {
        const who = user || me;
        openDialog("A new secret key?", `<p>The current key of <strong>${who.name}</strong> stops working when the new one is made.</p>`,
          `<button class="button" data-action="close-dialog">Cancel</button><button class="button glow" data-action="confirm-key" data-user="${who.id}">Make a new key</button>`);
        return true;
      }
      case "confirm-key":
        openDialog("New secret key", `<p>Shown only now. Give it to <strong>${user.name}</strong>, or keep it if it's yours.</p>${secretKeyBox(Kit.guid())}`,
          `<button class="button glow" data-action="close-dialog">Done</button>`);
        return true;
      case "allow-me": {
        const mine = data.whitelist.find((entry) => entry.ip === data.myIp);
        const expires = new Date(data.now.getTime() + data.whitelistMinutes * 60000);
        if (mine) {
          mine.expires = expires;
        } else {
          data.whitelist.unshift({ ip: data.myIp, by: me.name, added: data.now, expires: expires, connected: false });
        }
        rerender();
        Kit.toast(`Open for ${data.whitelistMinutes} minutes`, "success");
        return true;
      }
      case "remove-ip": {
        const [entry] = data.whitelist.splice(Number(target.dataset.index), 1);
        rerender();
        Kit.toast(`${entry.ip} removed`);
        return true;
      }
      default:
        return false;
    }
  }

  function handleSubmit(form, rerender) {
    const values = Object.fromEntries(new FormData(form));
    switch (form.dataset.form) {
      case "login":
        location.hash = "#/files";
        return true;
      case "register":
        $("login-form").innerHTML = loginForm("registered");
        return true;
      case "reset":
        $("login-form").innerHTML = loginForm("login");
        Kit.toast("New password set", "success");
        return true;
      case "password": {
        const ok = values.new && values.new === values.repeat;
        Kit.toast(ok ? "Password changed" : "The new passwords don't match", ok ? "success" : "error");
        return true;
      }
      case "allow-ip":
        if (!Kit.validIpv4(values.ip)) {
          Kit.toast("Not an IPv4 address Windows Firewall takes", "error");
          return true;
        }
        data.whitelist.push({ ip: values.ip, by: me.name, added: data.now, expires: new Date(data.now.getTime() + data.whitelistMinutes * 60000), connected: false });
        rerender();
        Kit.toast(`${values.ip} allowed`, "success");
        return true;
      default:
        return false;
    }
  }

  // The arrow keys move the viewer; Esc is the <dialog>s' own. True when the key was used
  function handleKey(event) {
    if (dialog) {
      return false;
    }
    if (viewer.isOpen && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      viewer.move(event.key === "ArrowRight" ? 1 : -1);
      return true;
    }
    return false;
  }

  window.TheaterKit = {
    themes, themeGroups, themeAttributes, swatch, applyTheme, themeDots, avatar, initial, pendingCount, me,
    loginScene, secretKeyBox, thumbnail, meta, viewer, lightbox, isBackdropClick,
    openDialog, closeDialog, roleToggles, startUploads, openUploadDialog, renderUploads, enableFileDrop,
    handleClick, handleSubmit, handleKey,
  };
})();
