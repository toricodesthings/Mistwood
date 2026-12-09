import { render } from "preact";
import "./app.css";
import { auth } from "./auth";
import { parallax } from "./parallax";
import { Account, loadAccount } from "./views/Account";
import { Allow } from "./views/Allow";
import { SignIn, resume } from "./views/SignIn";

if (matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) parallax();

// Top-level subscriptions rather than useEffect: the wood rests while nobody is looking at it.
const rest = () => document.documentElement.toggleAttribute("data-rest", document.hidden || !document.hasFocus());
rest();
for (const type of ["blur", "focus"]) addEventListener(type, rest);
document.addEventListener("visibilitychange", rest);

const root = document.getElementById("root")!;
const path = location.pathname;

if (path === "/sign-in") {
    document.title = "Sign in · Mistwood";
    render(<SignIn />, root);
    // A signed-in person who reached the page anyway (the Worker's fast path missed) moves on.
    auth.getSession().then(async ({ data }) => {
        if (!data) return;
        const next = await resume();
        if (next?.error) location.replace("/");
    });
} else if (path === "/allow") {
    document.title = "Allow · Mistwood";
    render(<Allow />, root);
    auth.getSession().then(({ data }) => {
        if (data) render(<Allow email={data.user.email} />, root);
        else location.replace(`/sign-in${location.search}`);
    });
} else {
    document.title = "Your account · Mistwood";
    loadAccount().then((initial) =>
        initial ? render(<Account initial={initial} />, root) : location.replace("/sign-in"),
    );
}
