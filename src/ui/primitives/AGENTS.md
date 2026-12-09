# Primitives — agent instructions

Cadence's convention, in plain CSS: one Radix wrapper per widget here, each skinned by classes in `src/app.css` (`.dialog`, `.menu`, `.menu-item`, `.select-trigger`, `.switch`, `.tabs`/`.tab`, `.tip`). Shared components in `src/ui/` (`IconRail`, `Field`, …) compose these; never hand-roll a dialog, menu, select, switch, tab strip or tooltip.

- Radix runs on Preact through `preact/compat`: `tsconfig.json` maps `react` to it, and the Preact preset aliases it at build. Import Radix types as `ComponentProps` from `react`.
- Consumers set layout only, never background, border or shadow; `cx` joins class names.
- `Dialog` and `AlertDialog` share `.dialog` (docks to the bottom edge under 520px); `DropdownMenu` and `Select` share `.menu` and `.menu-item`; `DropdownMenu.SwitchItem` is the on/off row.
- `IconRail` takes `items` (`href`, `icon`, `label`, `active`); a toggle expands it from icons (each in a `Tip`) to icons with text.
- Floating surfaces portal to `<body>`, so their CSS is global; text sizes come from the `--t-*` ladder only.
- Manifesto §3: one page, one purpose, no tabs or dashboards. `Tabs` and `IconRail` exist for reuse and are not mounted in any view.
