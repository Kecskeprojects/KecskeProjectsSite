// The main script, which knows the themes, takes a while to load. ThemeStore keeps the choice under this key
document.documentElement.dataset.theme = localStorage.getItem("theme") ?? "";
