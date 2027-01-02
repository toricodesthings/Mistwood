# developer-docs/design — wireframes and design iterations

For wireframes only: the user asked for options, or the task is mainly design, such as a new screen. Any other change, scene work included, is built directly in `src/` as one version. Only the user approves a wireframe. Wireframes live in `wireframes/`, in stage folders `drafts/<feature>/NN-<name>/`, `final/` and `archive/`, beside `index.html` and `app-kit/`.

## Inputs

- The request, `../../MANIFESTO.md` §5 and the real app code: **a wireframe runs the real app code.** Tokens, glass, controls, primitives, shared components, views and the scene all come from `src/`; the kit copies none of them.
- Only the PNGs in `wireframes/archive/entrance/` and `wireframes/final/entrance/04-lit-clearing` still show those options; their HTML no longer renders. Do not revive it.

Skip: `wireframes/archive/` unless continuing a prior direction.

## Process

- `app-kit/` (every new option): `vite.config.ts` aliases `src/auth.ts` to `fixtures.ts` (`?fail=social|code|erase`); `screens.ts` + `drive.ts` drive real views; `mount.tsx` paints `paint(COMPOSITION)` merged with the option's `wood`; `kit.css` styles captions and `?still` only (never tokens); `option.html` is the starter and `components.html` + `components.tsx` render the catalogue.
- URL params: `?page=` (a key of `SCREENS`), `?fail=`, `?still` (no animation or transition, for shots), `?bare` (no caption), `?mx=&my=` (frozen parallax), `?open=<button text>` (catalogue: opens a menu or dialog). The theme follows the system scheme (`prefers-color-scheme`); `shoot.mjs` forces dark, or light for `theme=dawn` shots.

1. Once a task needs wireframes (above): at least **3** genuinely different options in `drafts/<feature>/NN-<name>/`, before any plan is final. Option numbers within a feature never repeat (highest in `drafts/` + `final/` + `archive/`, plus one).
2. An option is `index.html` copied from `app-kit/option.html`, plus `option.css` holding only what that option changes over `src/app.css`. Options load only `app-kit/` and `/src/`: no CDN, font service or third-party script (manifesto §4); fonts come from `@fontsource-variable` through `src/app.css`.
3. Add each option to `iterations` in `app-kit/shoot.mjs` (`"<feature>/<NN-name>": ["index.html", 800, [["01-name", ""]]]`) and render: from the repo root, `node developer-docs/design/wireframes/app-kit/shoot.mjs <feature>/<NN-name>` starts the app-kit Vite server on `127.0.0.1:8766` and writes PNGs beside the page.
   Browse with `pnpm exec vite --config developer-docs/design/wireframes/app-kit/vite.config.ts` and open `/developer-docs/design/wireframes/`.
4. Prepend the set to `SETS` (`wireframes/index.html`) with `status: "review"`, `stage: "drafts"`; archive the previously active set. Ask the user to pick.
5. Approved: winner → `final/<feature>/`, others → `archive/<feature>/`; update `stage` and `options`; `status: "dev"` while implementing. Merge `option.css` into `src/`; the page then needs no overlay.
6. Shipped: `status: "archive"`, `archiveReason: "Shipped · X.Y.Z"`.

Move folders between stages; never delete one or edit `archive/`.

## Outputs

- Option folders with their PNG shots, and one `SETS` entry per set.
- **`SETS` schema:** `id`, `page` (feature bucket), `title`, `status` (`review` | `dev` | `archive`), `version`, `archiveReason` (required when archived), `note`, `stage` (`drafts` | `final` | `archive`), `feature`, `options`, `files`, `shots` (PNG basenames, in order).
- **Split sets:** a set asking for separate choices replaces `options`, `files`, and `shots` with `parts` (each `{ title, note, options, files, shots }`, shown as its own grid).
- `app-kit/components.html` shows every `src/ui/primitives` export, every shared component in `src/ui/*.tsx` and every `IconName`, in their states. Render with `shoot.mjs components` (closed, menu, dialog, alert dialog, dawn). A new component is not done until it is on the catalogue.

## Check

- `tests/integration/ui/primitives.test.ts` fails when `components.tsx` misses a primitive, a shared component or an icon, or when `app-kit/` defines a token or an icon path.
- **Single-active rule:** at most **one** entry in `SETS` may have `status: "review"` or `"dev"`; every other entry is `"archive"` with an `archiveReason`. The page shows a warning when this breaks.
- **Text sizes:** at most 5 on a page, each a visibly different role (title, body and controls, labels, fine print); fine print is the smallest. Two sizes within 1.5px of each other merge into one. Anything needing more distinction gets a different layer (surface step, ink role, weight, placement), never a sixth size. Glyphs inside a logo or app badge are marks, not text.
