import { render } from "preact";
import "./app.css";
import { auth } from "./auth";
import { canContinue, inTransit } from "./consent";
import { ensureParallax } from "./parallax";
import { prefersReducedMotion, watchSettings } from "./settings";
import { Allow } from "./views/Allow";
import { SignIn, resume } from "./views/SignIn";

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
        void auth.getSession().then(async ({ data }) => {
            if (!data) {
                // The handover page came without the wood: fetch the whole sign-in page instead.
                if (inTransit(params)) {
                    params.delete("neon_auth_session_verifier");
                    location.replace(`/sign-in?${params}`);
                } else if (hasVerifier) render(<SignIn />, root);
                return;
            }
            const next = await resume(hasVerifier);
            if (next?.error) location.replace("/");
        });
    }
} else if (path === "/allow") {
    document.title = "Allow · Mistwood";
    render(<Allow />, root);
    void auth.getSession().then(({ data }) => {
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
    void import("./views/Account").then(({ openAccount }) => openAccount(root, play));
}

watchSettings();
if (!prefersReducedMotion()) ensureParallax();
