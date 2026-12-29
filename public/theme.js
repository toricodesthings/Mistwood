try {
    var t = localStorage.getItem("theme");
    var root = document.documentElement;
    root.dataset.theme =
        t === "light" || t === "dark" ? t : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    if (localStorage.getItem("reduced-motion") === "1") root.dataset.motion = "reduce";
    if (localStorage.getItem("reduced-transparency") === "1") root.dataset.transparency = "reduce";
} catch {
    document.documentElement.dataset.theme = "dark";
}
var account = location.pathname !== "/sign-in" && location.pathname !== "/allow";
var params = new URLSearchParams(location.search);
if (account || params.has("neon_auth_session_verifier")) {
    document.documentElement.dataset.wood = "settled";
}
// Account pages open on the camera already home; ?arrive walks there from the sign-in view instead.
if (account && !params.has("arrive")) {
    document.documentElement.dataset.home = "";
}
