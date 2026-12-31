# src/ — Mistwood front-door UI and wood scene

Front-door UI for `accounts.mistwood.link`, styled in `src/app.css`.
Owns `/sign-in`, `/allow`, account views, primitives (`src/ui/primitives/`), shared UI (`src/ui/`), and the wood scene (`src/wood.ts`).
Never holds secrets, queries Postgres, loads third-party assets, or uses state/CSS libraries. Tests mirror `src/` under `tests/unit/` and `tests/integration/`.

## Routing and auth

- `/sign-in` (`src/views/SignIn.tsx`) and `/allow` (`src/views/Allow.tsx`) mount outside `preact-iso` in `src/main.tsx` (zero-latency sign-in, manifesto §4). Account views live in `VIEWS` (`src/views/Account.tsx`) and must stay in sync with `ACCOUNT_PATHS` (`worker/index.ts`) and `run_worker_first` (`wrangler.jsonc`).
- `onNavClick` in `src/views/Account.tsx` calls both `preventDefault()` and `stopPropagation()` because `preact-iso`'s window click listener ignores `defaultPrevented` and would skip `data-leaving` exit transitions.
- `src/auth.ts` calls Better Auth's endpoints by hand instead of through `@neon/auth`, whose client was over half the page's script. Its `signedQuery` must send exactly the parameters the app's `sig` covers.
- `src/views/Account.tsx` loads as its own chunk, preloaded at low priority by the `wood` plugin: import it only dynamically, or the sign-in form waits for the whole account area.
- `/about/terms` and `/about/privacy` import `terms.html?raw` and `privacy.html?raw` and extract sections with `DOMParser`.
- `useEffect` is banned: use derived values, event handlers, `key`, refs, or a top-level subscription (`src/scene.ts`, `src/parallax.ts`).

## Primitives and shared UI

- Primitives live in `src/ui/primitives/`: `AlertDialog`, `Button`, `Dialog`, `DropdownMenu`, `Input`, `Select`, `Switch`, `Tabs`, and `Tooltip` (`Tip`, `TooltipProvider`), skinned by classes in `src/app.css` (`.btn`, `.input`, `.dialog`, `.menu`, `.menu-item`, `.select-trigger`, `.switch`, `.tabs`/`.tab`, `.tip`).
- Shared components in `src/ui/` (`AppChip`, `AvatarEditor`, `CodeField`, `Field`, `Icon`, `IconRail`, `Notice`, `ThemePicker`, `ThemeToggle`, `Trail`) compose primitives and set layout only, never overriding fill, border, focus, or shadow. `cx` (`src/ui/primitives/cx.ts`) joins class names.
- `MarkSvg` (`src/ui/Icon.tsx`) inlines `src/assets/mistwood-logo.svg`, the one copy of the logo (`vite.config.ts` also serves/emits it at `/mistwood-logo.svg` and `src/assets/mistwood-logo-light.svg` at `/mistwood-logo-light.svg`). Its pigments are `light-dark()` values in its `style` attribute, because the CSP blocks a `<style>`. `public/favicon.svg` is a simpler drawing for small sizes.
- Radix runs on Preact via the Preact compat alias in `tsconfig.json` and Vite's Preact preset; import Radix prop types as `ComponentProps` from `react`.
- `Dialog` and `AlertDialog` share `.dialog` (docks to the bottom edge under 520px); `DropdownMenu` and `Select` share `.menu` and `.menu-item`; floating surfaces portal to `<body>` so their CSS is global and text sizes use the `--t-*` ladder only.
- Manifesto §3: one page, one purpose, no tabs or dashboards. `Tabs` and `IconRail` exist for reuse and stay unmounted in views.

## Scene and motion

- `src/wood.ts` (`paint(COMPOSITION)`) is injected into `index.html` at build time by the `wood` plugin in `vite.config.ts`, its path data rewritten as relative commands by `compactPaths` and its shapes' `opacity` moved onto their paint by `flatOpacity` (`src/svg-path.ts`), because Chrome groups every element with an `opacity`.
- `markBeyond` (`src/crop.ts`) then marks each shape that a portrait phone never shows, worked out from `pose` and the shapes' own geometry, and `.beyond` in `src/app.css` skips it there. Change the home pose, `--dolly` or an arrival's scale in both places; a shape that CSS moves sideways by more than 60 units needs to be left out of it.
- `src/shapes.ts` draws the wood's pines, tufts, stones, drifts, boughs and leaves at build time. Place packed pines and blooms with `use`; `stamp` anything that stands apart, because Chrome gives each scattered `<use>` its own layer (204 became 366).
- `src/treeline.ts` places the midwood's trees (`STAND`, three ranks from pale to dark) and the meadow's low growth by hand for `COMPOSITION`; keep neighbours unlike and gaps uneven, which `tests/unit/wood.test.ts` checks.
- `src/surfaces.ts` paints what things are made of: bark, log grain, stone wear, snow glints and the forest floor's patches, all from the `rt` stream so wear never moves the layout.
- `src/moon.ts` paints the night moon, its mist and its shafts around 0,0. Keep its filters in small fixed boxes, because a blur sized by percentage covers half the sky and slows the first draw.
- `src/lamplight.ts` paints what each lantern lights: its ground pool, the sides that face it and the short shadows. A new lantern needs a `Light`, and anything it should light a `Piece`.
- Hide night snow with the `--rime` pigment, not only `.frost`: theme rules never reach the copies `<use>` draws.
- `src/undergrowth.ts` adds the elder trees, ivy, flowers, lamps and pond keepers to `paint`, at coordinates set for `COMPOSITION`: move the path, pond or trunks and it must move too. Wrap each new group in `backed` (`src/surfaces.ts`) with a box fitted to it, or Chrome layers every piece.
- Keep the `.wrap` blends in the ridge and midwood panes: each holds its pane in one piece, and removing them cost the walk home about 15% more GPU time.
- `src/walk.ts` and `src/parallax.ts` read `.wood > .layer` CSS `--d`, `--dolly`, and `translate` directly; `src/transition.ts` coordinates View Transitions.
- Move the wood's panes only through Web Animations (`walk`, `chase`): a transform written from script re-layerizes every SVG shape on the main thread, 8 ms a frame on desktop.
- `src/scene.ts` is its own entry, injected ahead of the app bundle by the `wood` plugin: it plays the held opening (`open` in `src/steady.ts`) and rests the wood through the Web Animations API, never a root attribute, which would re-raster every layer.
