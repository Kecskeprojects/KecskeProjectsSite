// Helpers the three v2 mockups share: routing, paging, formatting, fake uploads, icons and file previews
(function () {
  "use strict";

  const data = window.MockData;

  const types = {
    mp4: "video", mkv: "video", webm: "video",
    jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image",
    txt: "text", md: "text", log: "text", json: "text",
    mp3: "audio", flac: "audio",
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function extensionOf(name) {
    const dot = name.lastIndexOf(".");
    return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
  }

  function typeOf(name) {
    return types[extensionOf(name)] || "other";
  }

  function hash(text) {
    let value = 0;
    for (const char of text) {
      value = (value * 31 + char.charCodeAt(0)) >>> 0;
    }
    return value;
  }

  function size(bytes) {
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit++;
    }
    return `${value >= 100 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
  }

  function date(value) {
    return value.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function dateTime(value) {
    return `${date(value)}, ${value.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  }

  function isoDate(value) {
    return value.toISOString().slice(0, 10);
  }

  function relative(value) {
    const minutes = Math.round((value.getTime() - data.now.getTime()) / 60000);
    const span = Math.abs(minutes);
    const text = span < 60 ? `${span} min` : span < 1440 ? `${Math.round(span / 60)} h` : `${Math.round(span / 1440)} days`;
    return minutes >= 0 ? `in ${text}` : `${text} ago`;
  }

  function minutesLeft(value) {
    return Math.round((value.getTime() - data.now.getTime()) / 60000);
  }

  function duration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = String(seconds % 60).padStart(2, "0");
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
  }

  // The folders and files of a path ("" is the category list), folders first, as the planned paged endpoint would give them
  function listing(path) {
    if (!path) {
      return data.categories.map((name) => folderEntry(name, name));
    }

    const node = data.tree[path];
    if (!node) {
      return [];
    }

    const folders = (node.folders || []).map((name) => folderEntry(name, `${path}/${name}`));
    const files = node.files.map((file) => Object.assign({ kind: "file", type: typeOf(file.name), path: `${path}/${file.name}` }, file));
    return folders.concat(files);
  }

  function folderEntry(name, path) {
    const node = data.tree[path] || { files: [] };
    const count = (node.folders || []).length + node.files.length;
    return { kind: "folder", name: name, path: path, count: count, roles: node.roles, created: data.now };
  }

  function paginate(items, page, pageSize) {
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    const current = Math.min(Math.max(1, page), pages);
    const from = (current - 1) * pageSize;
    return {
      items: items.slice(from, from + pageSize),
      page: current,
      pages: pages,
      total: items.length,
      from: items.length === 0 ? 0 : from + 1,
      to: Math.min(from + pageSize, items.length),
    };
  }

  // Page numbers to show, with "…" for the gaps: 1 … 4 5 6 … 12
  function pageList(page, pages) {
    const shown = new Set([1, pages, page - 1, page, page + 1].filter((number) => number >= 1 && number <= pages));
    const sorted = Array.from(shown).sort((a, b) => a - b);
    const result = [];
    sorted.forEach((number, index) => {
      if (index > 0 && number - sorted[index - 1] > 1) {
        result.push("…");
      }
      result.push(number);
    });
    return result;
  }

  // The hash is the route: #/files/Videos/2024?page=2, #/admin?tab=pending, #/login
  function route() {
    const hash = decodeURIComponent(location.hash.slice(1) || "/login");
    const [pathPart, queryPart] = hash.split("?");
    const parts = pathPart.split("/").filter(Boolean);
    return { view: parts[0] || "login", path: parts.slice(1).join("/"), query: new URLSearchParams(queryPart || "") };
  }

  function link(view, path, query) {
    const search = query ? `?${new URLSearchParams(query).toString()}` : "";
    return `#/${view}${path ? `/${path.split("/").map(encodeURIComponent).join("/")}` : ""}${search}`;
  }

  // Sends the file in chunks of the production chunk size, as FileService.Upload does, with made-up speed
  function simulateUpload(file, onProgress, onDone) {
    const chunks = Math.max(1, Math.ceil(file.size / data.chunkSize));
    const total = Math.max(1200, Math.min(6000, file.size / (60 * 1024 * 1024) * 1000));
    const started = performance.now();
    function step() {
      const fraction = Math.min(1, (performance.now() - started) / total);
      onProgress(fraction, Math.min(chunks, Math.floor(fraction * chunks) + 1), chunks);
      if (fraction < 1) {
        requestAnimationFrame(step);
      } else {
        const tree = data.tree[file.folder];
        if (tree) {
          tree.files.unshift({ name: file.name, size: file.size, created: data.now });
        }
        onDone();
      }
    }
    requestAnimationFrame(step);
  }

  function guid() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
      const value = Math.floor(Math.random() * 16);
      return (char === "x" ? value : (value & 0x3) | 0x8).toString(16);
    });
  }

  const paths = {
    folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    video: "M3 6h18v12H3z M10 9.5l4.5 2.5-4.5 2.5z",
    image: "M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6 M15.5 8.5a1.5 1.5 0 1 1 0 .01",
    text: "M6 3h9l4 4v14H6z M15 3v4h4 M9 12h7 M9 16h7",
    audio: "M9 17V6l10-2v11 M9 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0 M19 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
    other: "M4 7.5L12 3l8 4.5v9L12 21l-8-4.5z M4 7.5l8 4.5 8-4.5 M12 12v9",
    upload: "M12 16V4 M7 9l5-5 5 5 M4 20h16",
    download: "M12 4v12 M7 11l5 5 5-5 M4 20h16",
    search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z M16.5 16.5L21 21",
    close: "M6 6l12 12 M18 6L6 18",
    left: "M15 6l-6 6 6 6",
    right: "M9 6l6 6-6 6",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
    users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2 20a7 7 0 0 1 14 0 M16 4.5a3.5 3.5 0 0 1 0 6.5 M18 14a6 6 0 0 1 4 6",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4",
    files: "M8 3h8l4 4v12H8z M16 3v4h4 M4 7v14h12",
    logout: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
    sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4",
    moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-.9-.7-1.4-.7-2.2 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01 M17 11h.01",
    key: "M8 16a4 4 0 1 1 3.9-5H21v3h-2v2h-3v-2h-4.1A4 4 0 0 1 8 16z M7 12h.01",
    check: "M5 12l5 5 9-10",
    play: "M8 5l11 7-11 7z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01",
    plus: "M12 5v14 M5 12h14",
    trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
    menu: "M4 6h16 M4 12h16 M4 18h16",
    expand: "M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
    copy: "M9 9h11v11H9z M15 9V4H4v11h5",
    lock: "M6 11h12v10H6z M8 11V7a4 4 0 0 1 8 0v4",
    volume: "M4 9h4l5-4v14l-5-4H4z M17 9a4 4 0 0 1 0 6",
    edit: "M4 20h4L19 9l-4-4L4 16z",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c3 3.5 3 14.5 0 18 M12 3c-3 3.5-3 14.5 0 18",
    more: "M5 12h.01 M12 12h.01 M19 12h.01",
    terminal: "M3 5h18v14H3z M7 9l3 3-3 3 M12 15h5",
    command: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z",
    home: "M3 11l9-7 9 7v9H3z M9 20v-6h6v6",
  };

  function icon(name, className) {
    const filled = name === "play";
    return `<svg class="icon ${className || ""}" viewBox="0 0 24 24" aria-hidden="true" fill="${filled ? "currentColor" : "none"}" ` +
      `stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.other}"/></svg>`;
  }

  // A made-up photo for an image file: hills under a sky, its colors taken from the name
  function picture(name, className) {
    const hue = hash(name) % 360;
    const sun = 20 + (hash(name + "sun") % 60);
    return `<svg class="${className || ""}" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
      `<defs><linearGradient id="sky${hue}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,72%)"/>` +
      `<stop offset="1" stop-color="hsl(${(hue + 40) % 360},80%,88%)"/></linearGradient></defs>` +
      `<rect width="160" height="100" fill="url(#sky${hue})"/>` +
      `<circle cx="${sun + 50}" cy="32" r="11" fill="hsl(${(hue + 60) % 360},90%,92%)"/>` +
      `<path d="M0 70 Q30 48 60 66 T120 58 T160 64 V100 H0z" fill="hsl(${(hue + 180) % 360},35%,42%)"/>` +
      `<path d="M0 82 Q40 66 80 80 T160 76 V100 H0z" fill="hsl(${(hue + 200) % 360},40%,28%)"/></svg>`;
  }

  function textPreview(name) {
    const ext = extensionOf(name);
    if (ext === "json") {
      return '{\n  "Environment": "Production",\n  "LogPath": "log",\n  "RDPAccessExpirationMinutes": 60,\n  "FrontendDomains": [\n    "https://kecske-projects.hu"\n  ]\n}';
    }
    if (ext === "log") {
      return "[10:02:11][Information]: Starting Kecske Backend\n[10:02:12][Information]: Firewall rule expiration watcher is starting\n" +
        "[10:14:40][Warning]:  Refused a request over the rate limit: POST /api/Account/Login from 203.0.113.7\n" +
        "[10:15:02][Information]: Upload of 'Lake Balaton – part 2.mp4' completed, 734003200 bytes.";
    }
    return `# ${name.replace(/\.[^.]+$/, "")}\n\nNotes kept on the server, shared with the family.\n\n- Check the backups every Sunday\n` +
      "- Renew the certificate before March\n- The cabin's Wi-Fi password is on the fridge\n\nLast edited by kecske.";
  }

  // What the viewer shows for a file; each design styles the pv-* classes its own way
  function preview(file) {
    const controls = (total) => `<div class="pv-controls"><button class="pv-button" title="Play">${icon("play")}</button>` +
      `<div class="pv-bar"><span style="width:34%"></span></div>` +
      `<span class="pv-time">${duration(Math.round(total * 0.34))} / ${duration(total)}</span>` +
      `<button class="pv-button" title="Volume">${icon("volume")}</button><button class="pv-button" title="Fullscreen">${icon("expand")}</button></div>`;

    switch (file.type) {
      case "video":
        return `<div class="pv pv-video"><div class="pv-poster">${picture(file.name, "pv-art")}` +
          `<span class="pv-big-play">${icon("play")}</span></div>${controls(file.duration || 600)}</div>`;
      case "image":
        return `<figure class="pv pv-image">${picture(file.name, "pv-art")}` +
          `<figcaption>${file.width || 1920} × ${file.height || 1080} px</figcaption></figure>`;
      case "text":
        return `<pre class="pv pv-text">${esc(textPreview(file.name))}</pre>`;
      case "audio": {
        let bars = "";
        for (let index = 0; index < 64; index++) {
          bars += `<span style="height:${15 + (hash(file.name + index) % 85)}%"></span>`;
        }
        return `<div class="pv pv-audio"><div class="pv-wave">${bars}</div>${controls(file.duration || 240)}</div>`;
      }
      default:
        return `<div class="pv pv-other">${icon("other")}<strong>No preview for .${esc(extensionOf(file.name))} files</strong>` +
          `<span>${size(file.size)}</span><button class="pv-download" data-action="download-current">${icon("download")} Download</button></div>`;
    }
  }

  function typeLabel(entry) {
    if (entry.kind === "folder") {
      return `Folder · ${entry.count} items`;
    }
    const names = { video: "Video", image: "Image", text: "Text", audio: "Audio", other: extensionOf(entry.name).toUpperCase() || "File" };
    const length = entry.duration ? ` · ${duration(entry.duration)}` : "";
    return `${names[entry.type]}${length}`;
  }

  // Only a drag that carries files is an upload; a link or a picture dragged inside the page isn't
  function isFileDrag(event) {
    return Array.from(event.dataTransfer?.types || []).includes("Files");
  }

  // Windows Firewall's form: four numbers 0-255, no leading zeros, as StringTools.ValidateIPv4 checks
  function validIpv4(text) {
    return /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/.test(text);
  }

  function toast(message, kind) {
    // A manual popover, so toasts show above an open <dialog> too
    let container = document.querySelector(".toasts");
    if (!container) {
      container = document.createElement("div");
      container.className = "toasts";
      container.popover = "manual";
      document.body.appendChild(container);
    }
    const element = document.createElement("div");
    element.className = `toast ${kind || ""}`;
    element.textContent = message;
    container.appendChild(element);
    // Shown again, it moves above whatever opened since
    if (container.matches(":popover-open")) {
      container.hidePopover();
    }
    container.showPopover();
    setTimeout(() => element.classList.add("leaving"), 2600);
    setTimeout(() => {
      element.remove();
      if (!container.children.length && container.matches(":popover-open")) {
        container.hidePopover();
      }
    }, 3100);
  }

  function stored(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function store(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // A file:// page may refuse storage; the choice then lasts until the reload
    }
  }

  window.Kit = {
    esc, extensionOf, typeOf, hash, size, date, dateTime, isoDate, relative, minutesLeft, duration,
    listing, paginate, pageList, route, link, simulateUpload, guid, icon, picture, textPreview, preview, typeLabel, validIpv4,
    isFileDrag, toast, stored, store,
  };
})();
