import { render } from "preact";
import "/src/app.css";
import { APPS } from "/src/apps";
import { COMPOSITION, paint, type Composition } from "/src/wood";
import { drive } from "./drive";
import { SCREENS } from "./screens";

export interface Option {
    name: string;
    caption?: string;
    wood?: Partial<Composition>;
    /** Adds to the painted wood's markup before it lands in the page. */
    dress?: (html: string) => string;
}

// Views read location.search once, at import, so the screen's query is set before they load.
async function view(name: "signin" | "allow") {
    if (name === "signin") return (await import("/src/views/SignIn")).SignIn;
    return (await import("/src/views/Allow")).Allow;
}

export function frame(option: Option, label: string) {
    const root = document.getElementById("root")!;
    // A dressed option brings its own undergrowth, so the shipped one steps aside.
    const wood = paint({ ...COMPOSITION, undergrowth: !option.dress, ...option.wood });
    root.insertAdjacentHTML("beforebegin", option.dress?.(wood) ?? wood);
    const query = new URLSearchParams(location.search);
    // public/theme.js does this in the app; the kit has no theme.js.
    if (query.get("theme") === "dawn") document.documentElement.dataset.theme = "light";
    if (query.has("still")) document.documentElement.dataset.still = "";
    if (query.has("mx")) {
        document.documentElement.style.setProperty("--mx", query.get("mx")!);
        document.documentElement.style.setProperty("--my", query.get("my") ?? "0");
    }
    if (!query.has("bare")) {
        document.body.insertAdjacentHTML(
            "beforeend",
            `<aside class="wf-caption"><b>${option.name} · ${label}</b>${option.caption ? `<p>${option.caption}</p>` : ""}</aside>`,
        );
    }
    return root;
}

export async function mount(option: Option) {
    const query = new URLSearchParams(location.search);
    const page = query.get("page") ?? "signin";
    const screen = SCREENS[page] ?? SCREENS.signin;
    const next = new URLSearchParams(query);
    if (screen.fail) next.set("fail", screen.fail);
    if (screen.app) next.set("client_id", APPS.find((app) => app.id === "cadence")!.clientIds[0]);
    history.replaceState(null, "", `?${next}`);
    const root = frame(option, page);
    // ?home: the wood alone, from where the camera rests on the account page.
    if (query.has("home")) return (await import("/src/walk")).arrive(false);
    if (screen.view === "account") {
        (await import("/src/views/Account")).openAccount(root, false);
    } else {
        const View = await view(screen.view);
        render(<View />, root);
    }
    if (screen.steps) await drive(screen.steps);
}
