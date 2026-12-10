import { render } from "preact";
import "./app.css";
import { auth } from "./auth";
import { canContinue } from "./consent";
import { parallax } from "./parallax";
import { openAccount } from "./views/Account";
import { steady } from "./walk";
import { Allow } from "./views/Allow";
import { SignIn, resume } from "./views/SignIn";

// Top-level subscriptions rather than useEffect: the wood rests while nobody is looking at it.
const rest = () => document.documentElement.toggleAttribute("data-rest", document.hidden || !document.hasFocus());
rest();
for (const type of ["blur", "focus"]) addEventListener(type, rest);
document.addEventListener("visibilitychange", rest);

// The wood's opening is held in CSS until its first paint settles: started mid-raster, it stutters.
const OPENING = new Set(["wood-fade", "wood-surface", "arrive-near", "arrive-canopy", "expose", "fog-lift"]);
steady().then(() => {
    for (const a of document.getAnimations()) if (a instanceof CSSAnimation && OPENING.has(a.animationName)) a.play();
});

const root = document.getElementById("root")!;
const path = location.pathname;

if (path === "/sign-in") {
    document.title = "Sign in · Mistwood";
    const params = new URLSearchParams(location.search);
    const hasVerifier = Boolean(params.get("neon_auth_session_verifier"));
    const freshSignIn = params.has("sig") && !canContinue(params);
    if (!hasVerifier) render(<SignIn />, root);
    // A signed-in person who reached the page anyway (the Worker's fast path missed) moves on.
    if (hasVerifier || !freshSignIn) {
        auth.getSession().then(async ({ data }) => {
            if (!data) {
                if (hasVerifier) render(<SignIn />, root);
                return;
            }
            const next = await resume(hasVerifier);
            if (next?.error) location.replace("/");
        });
    }
} else if (path === "/allow") {
    document.title = "Allow · Mistwood";
    render(<Allow />, root);
    auth.getSession().then(({ data }) => {
        if (data) render(<Allow email={data.user.email} />, root);
        else location.replace(`/sign-in${location.search}`);
    });
} else {
    const params = new URLSearchParams(location.search);
    const play = params.has("arrive");
    if (play) {
        params.delete("arrive");
        const search = params.toString();
        history.replaceState(null, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
    }
    openAccount(root, play);
}

if (matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) parallax();
