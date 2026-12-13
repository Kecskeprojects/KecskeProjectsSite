// Fake data for the v2 mockups. Nothing here talks to a backend; a seeded generator keeps every reload the same.
(function () {
  "use strict";

  let seed = 20261201;
  function random() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }
  function pick(list) {
    return list[Math.floor(random() * list.length)];
  }
  function between(min, max) {
    return Math.floor(min + random() * (max - min));
  }

  const now = new Date("2026-12-01T10:30:00Z");
  const minutesAgo = (minutes) => new Date(now.getTime() - minutes * 60000);
  const daysAgo = (days) => minutesAgo(days * 1440 + between(0, 1440));

  const MB = 1024 * 1024;
  const GB = 1024 * MB;

  function makeFile(name, size, ageDays, extra) {
    return Object.assign({ name: name, size: size, created: daysAgo(ageDays) }, extra || {});
  }

  function videos(count, prefix) {
    const subjects = ["Summer trip", "Birthday party", "Lake Balaton", "Game night", "Hiking in the Bükk", "Christmas eve",
      "Road trip", "Drone flight", "Wedding", "Sunset timelapse", "Board games", "Cooking with Anna", "Garden party"];
    const extensions = ["mp4", "mp4", "mkv", "webm"];
    const files = [];
    for (let index = 1; index <= count; index++) {
      const name = `${prefix ?? ""}${pick(subjects)} – part ${between(1, 9)}.${pick(extensions)}`;
      files.push(makeFile(name, between(180, 4200) * MB, between(1, 700), { duration: between(45, 3600) }));
    }
    return files;
  }

  function songs(count) {
    const artists = ["Quimby", "Tankcsapda", "Kispál és a Borz", "Ivan & The Parazol", "Margaret Island", "Bohemian Betyars"];
    const titles = ["Autó egy szerpentinen", "Most múlik pontosan", "Szerelem első vérig", "Zsebcselek", "Hajnal", "Messze"];
    const files = [];
    for (let index = 1; index <= count; index++) {
      const ext = random() < 0.7 ? "mp3" : "flac";
      files.push(makeFile(`${pick(artists)} – ${pick(titles)}.${ext}`, between(3, ext === "flac" ? 60 : 12) * MB, between(1, 900),
        { duration: between(150, 420) }));
    }
    return files;
  }

  function pictures(count, prefix) {
    const files = [];
    for (let index = 1; index <= count; index++) {
      const ext = pick(["jpg", "jpg", "jpg", "png", "webp"]);
      const day = `2025${String(between(1, 13)).padStart(2, "0")}${String(between(1, 29)).padStart(2, "0")}`;
      files.push(makeFile(`${prefix}_${day}_${between(100000, 999999)}.${ext}`, between(1, 14) * MB + between(0, MB), between(1, 400),
        { width: pick([4032, 3024, 1920, 2560]), height: pick([3024, 4032, 1080, 1440]) }));
    }
    return files;
  }

  const documents = [
    makeFile("server-setup.md", 18 * 1024, 40),
    makeFile("iis-notes.txt", 6 * 1024, 12),
    makeFile("budget-2026.pdf", 2 * MB, 30),
    makeFile("deploy.log", 340 * 1024, 1),
    makeFile("backup-2026-11.zip", 3 * GB, 5),
    makeFile("appsettings.example.json", 2 * 1024, 60),
    makeFile("recipes.md", 44 * 1024, 210),
    makeFile("windows-11.iso", 6 * GB, 120),
    makeFile("game-saves.zip", 820 * MB, 75),
    makeFile("shopping-list.txt", 1024, 2),
    makeFile("tax-return-2025.pdf", 900 * 1024, 300),
    makeFile("network-diagram.png", 1 * MB, 90, { width: 1920, height: 1080 }),
    makeFile("installer.exe", 140 * MB, 18),
    makeFile("readme.txt", 3 * 1024, 400),
  ];

  const publicFiles = [
    makeFile("Welcome.txt", 2 * 1024, 500),
    makeFile("House rules.md", 5 * 1024, 480),
    makeFile("Group photo 2025.jpg", 6 * MB, 200, { width: 4032, height: 3024 }),
    makeFile("Christmas greeting.mp4", 420 * MB, 6, { duration: 95 }),
    makeFile("Wi-Fi setup.pdf", 300 * 1024, 340),
    makeFile("Party playlist.mp3", 9 * MB, 25, { duration: 240 }),
    makeFile("Map to the cabin.png", 3 * MB, 160, { width: 2560, height: 1440 }),
    makeFile("Photos for printing.zip", 1 * GB, 44),
  ];

  // The folder tree; the first level are the categories, each open to the roles it lists (none: every logged-in user)
  const tree = {
    "Videos": { roles: ["Admin", "Friends"], folders: ["2024", "2025", "Concerts"], files: videos(64) },
    "Videos/2024": { files: videos(18) },
    "Videos/2025": { files: videos(22) },
    "Videos/Concerts": { files: videos(9, "Concert – ") },
    "Music": { roles: ["Friends", "Family"], folders: ["Albums", "Mixes"], files: songs(30) },
    "Music/Albums": { files: songs(40) },
    "Music/Mixes": { files: songs(6) },
    "Pictures": { roles: ["Family"], folders: ["Holidays", "Screenshots"], files: pictures(75, "IMG") },
    "Pictures/Holidays": { files: pictures(33, "HOL") },
    "Pictures/Screenshots": { files: pictures(12, "Screenshot") },
    "Documents": { roles: ["Admin"], files: documents },
    "Public": { roles: [], files: publicFiles },
  };

  const names = ["kecske", "anna", "bence", "csilla", "dani", "eszter", "feri", "gabi", "hanna", "imre", "jutka", "kristof",
    "lilla", "mate", "nora", "oliver", "panni", "reka", "sanyi", "timi", "vilma", "zoli", "agi", "balazs", "dora",
    "emese", "gergo", "ildi", "janos", "kata", "levente", "marci", "niki", "peti", "robi", "szabi", "tunde", "viki"];
  const users = names.map(function (name, index) {
    const pending = ["peti", "robi", "szabi", "tunde"].includes(name);
    const roles = name === "kecske" ? ["Admin", "Friends"]
      : pending ? []
        : random() < 0.12 ? ["Admin"] : [pick(["Friends", "Family"])].concat(random() < 0.2 ? ["Family"] : []);
    return {
      id: index + 1,
      name: name,
      roles: Array.from(new Set(roles)),
      approved: !pending,
      created: pending ? minutesAgo(between(60, 4 * 1440)) : daysAgo(between(30, 600)),
      lastLogin: pending ? null : random() < 0.1 ? null : minutesAgo(between(5, 60 * 24 * 40)),
    };
  });

  const whitelist = [
    { ip: "84.3.112.47", by: "kecske", added: minutesAgo(18), expires: minutesAgo(-42), connected: true },
    { ip: "188.6.42.19", by: "bence", added: minutesAgo(55), expires: minutesAgo(-5), connected: false },
    { ip: "91.82.7.203", by: "kecske", added: minutesAgo(80), expires: minutesAgo(20), connected: true },
    { ip: "37.76.21.150", by: "agi", added: minutesAgo(9), expires: minutesAgo(-51), connected: false },
  ];

  // Enough to overflow the navigation: a category with many folders, a nested level, and more categories.
  // Made after the users, so the seeded users stay as they were
  const trips = ["Balaton 2019", "Balaton 2020", "Balaton 2021", "Balaton 2022", "Balaton 2023", "Balaton 2024", "Balaton 2025",
    "Christmas 2024", "Christmas 2025", "Hiking", "Garden", "Pets"];
  tree["Pictures"].folders = tree["Pictures"].folders.concat(trips);
  trips.forEach((trip) => { tree[`Pictures/${trip}`] = { files: pictures(between(3, 9), trip.replace(/\s/g, "")) }; });
  tree["Videos/2024"].folders = ["Summer", "Winter"];
  tree["Videos/2024/Summer"] = { files: videos(6) };
  tree["Videos/2024/Winter"] = { files: videos(4) };
  tree["Games"] = { roles: ["Friends"], files: [makeFile("minecraft-world.zip", 640 * MB, 20), makeFile("saves-2026.zip", 90 * MB, 3), makeFile("retro-collection.iso", 4 * GB, 210)] };
  tree["Books"] = { roles: ["Family"], files: [makeFile("cookbook.pdf", 24 * MB, 50), makeFile("garden-guide.pdf", 12 * MB, 90), makeFile("reading-list.md", 3 * 1024, 7)] };
  tree["Backups"] = { roles: ["Admin"], files: [makeFile("database-2026-12-01.bak", 220 * MB, 1), makeFile("site-config.zip", 2 * MB, 12)] };

  window.MockData = {
    now: now,
    tree: tree,
    categories: ["Videos", "Music", "Pictures", "Documents", "Public", "Games", "Books", "Backups"],
    users: users,
    currentUser: users[0],
    roles: ["Admin", "Friends", "Family"],
    whitelist: whitelist,
    whitelistMinutes: 60,
    myIp: "84.3.112.47",
    // VITE_MAX_FILE_UPLOAD_SIZE_IN_GB in production: about 92 MB per request
    chunkSize: 0.09 * GB,
  };
})();
