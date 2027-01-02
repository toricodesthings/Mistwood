// Renders wireframes to PNG with headless Chrome through the app-kit Vite server. From the repo root:
//   node developer-docs/design/wireframes/app-kit/shoot.mjs components
// Names are <feature>/<NN-name>, found under drafts/, final/ or archive/; PNGs land beside the page.
// Adapted from Wisp's developer-docs/design/wireframes/kit/shoot.mjs.
import { spawn, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const wireframes = join(here, "..");
const root = join(wireframes, "../../..");
const PORT = 8766;
const BASE = `http://127.0.0.1:${PORT}/developer-docs/design/wireframes`;

// [png name, extra query, height, width]
const catalogue = [
    ["components", ""],
    ["components-menu", "&open=Menu"],
    ["components-dialog", "&open=Dialog"],
    ["components-alert", "&open=Alert%20dialog"],
    ["components-dawn", "&theme=dawn"],
];

// New options add one entry: "<feature>/<NN-name>": ["index.html", 800, <list of [png, extra]>].
// Account on scene 11: every page settled after the walk, the walk caught midway, first light, and phone.
const accountShell = [
    ["01-profile", ""],
    ["02-ways", "&view=ways"],
    ["03-devices", "&view=devices"],
    ["04-apps", "&view=apps"],
    ["05-help", "&view=help"],
    ["06-terms", "&view=terms"],
    ["07-privacy", "&view=privacy"],
    ["08-delete", "&view=delete"],
    ["09-walk-50", "&at=.5"],
    ["10-profile-dawn", "&theme=dawn"],
    ["11-phone", "&view=devices&bare", 844, 390],
    ["12-phone-browse", "&view=browse&bare", 844, 390],
];

// Account shots of a scene option come from a built page, because the kit has no home pose.
const sceneShots = [
    ["01-signin-night", "&bare", 900, 1440],
    ["02-signin-dawn", "&bare&theme=dawn", 900, 1440],
    ["03-signin-night-phone", "&bare", 844, 390],
    ["04-signin-dawn-phone", "&bare&theme=dawn", 844, 390],
];

const livingWood = [...sceneShots, ["05-account-camera", "&bare&home", 900, 1440]];

const iterations = {
    components: ["components.html", 1900, catalogue],
    "account/15-grouped-rows": ["index.html", 800, accountShell],
    "shapes/02-wind-lifted": ["index.html", 900, sceneShots],
    "logo/01-lantern-gate": ["index.html", 900, sceneShots],
    "logo/02-keyhole-pine": ["index.html", 900, sceneShots],
    "logo/03-key-tree": ["index.html", 900, sceneShots],
    "logo/04-rowan-key": ["index.html", 900, sceneShots],
    "living-wood/01-lantern-lane": ["index.html", 900, livingWood],
    "living-wood/02-old-hollow": ["index.html", 900, livingWood],
    "living-wood/03-spirit-pool": ["index.html", 900, livingWood],
    "living-wood/04-lantern-pool": ["index.html", 900, livingWood],
};

const target = process.argv[2];
if (!iterations[target]) {
    console.error(`Name an iteration: ${Object.keys(iterations).join(", ")}`);
    process.exit(1);
}
const where =
    target === "components"
        ? "app-kit"
        : ["drafts", "final", "archive"].map((stage) => `${stage}/${target}`).find((p) => existsSync(join(wireframes, p)));

const server = spawn("pnpm", ["exec", "vite", "--config", join(here, "vite.config.ts")], { cwd: root, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 4000));
try {
    const [file, height, list] = iterations[target];
    for (const [name, extra = "", h = height, w = 1280] of list) {
        // Scale 1: the film grain makes 2x PNGs several megabytes each.
        execFileSync("google-chrome", [
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            `--window-size=${w},${h}`,
            "--virtual-time-budget=15000",
            // The app follows the system scheme, and headless Chrome reports light: night shots force dark, dawn shots light.
            `--blink-settings=preferredColorScheme=${extra.includes("theme=dawn") ? 1 : 0}`,
            `--screenshot=${join(wireframes, where, name + ".png")}`,
            `${BASE}/${where}/${file}?page=all&still${extra}`,
        ], { stdio: "ignore" });
        console.log(join(where, name + ".png"));
    }
} finally {
    server.kill();
}
