import { execFileSync } from "node:child_process";
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";

const PLANS = "developer-docs/updates";

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
const here = git(".", "rev-parse", "--show-toplevel").trim();
const main = git(here, "worktree", "list", "--porcelain").split("\n")[0].slice("worktree ".length);

const plansIn = (checkout) =>
    git(checkout, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--", PLANS)
        .split("\0")
        .filter(Boolean);

const isLink = (path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;

function link(plan) {
    const [mine, real] = [join(here, plan), join(main, plan)];
    if (isLink(mine) && existsSync(mine)) return "linked";
    if (isLink(mine)) rmSync(mine);
    if (!existsSync(real) && !existsSync(mine)) return "gone";
    if (!existsSync(real)) {
        mkdirSync(dirname(real), { recursive: true });
        copyFileSync(mine, real, constants.COPYFILE_EXCL);
    }
    if (existsSync(mine)) {
        if (!readFileSync(mine).equals(readFileSync(real))) return "differs";
        rmSync(mine);
    }
    mkdirSync(dirname(mine), { recursive: true });
    symlinkSync(real, mine);
    return "linked";
}

if (here !== main) {
    const differs = [...new Set([...plansIn(main), ...plansIn(here)])].filter((plan) => link(plan) === "differs");
    if (differs.length) {
        console.error(
            `These plans differ from the ones in ${main}. Merge each into that one, delete the copy here, and`,
        );
        console.error(`run this again:\n${differs.join("\n")}`);
        process.exitCode = 1;
    }
}
