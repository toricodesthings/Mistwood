try {
    var t = localStorage.getItem("theme");
    document.documentElement.dataset.theme =
        t || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
} catch {
    document.documentElement.dataset.theme = "dark";
}
