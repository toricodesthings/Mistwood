# Changelog

All notable changes to Mistwood are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- A light/dark switch on the sign-in page, with a soft reveal when you flip it.

### Changed

- Buttons and rows now show a clear hover state, and provider icons glow on hover.
- Pages and the wood settle in faster on load.

## [1.0.1] - 2026-12-09

### Fixed

- If the sign-in service is briefly unreachable, you now get a clear error instead of a failed page.

## [1.0.0] - 2026-12-09

### Added

- Mistwood now opens onto a calm wood at night, or at first light in light mode.
- One account for every app in the family: sign in with Google, GitHub or an emailed code.
- The allow screen now shows which account is signed in and lets you sign out to switch accounts.
- Added a Sign out button to the top of the Mistwood account page.
- Cadence now signs in with Mistwood, carrying over existing accounts automatically.

### Changed

- Privacy and Terms pages now load the Mistwood fonts, and signed-out visits redirect straight to sign-in.
- The wood moves smoothly, without flicker, and rests while you look at another window or tab.
- Lighter, softer snowfall, and the card is a plain frosted pane in every browser.

### Fixed

- Improved error messages on sign-in and account actions, and hardened request and session handling.
- The night meadow no longer shows bright patches of light with no source.
- Disconnecting an app now keeps it listed if the app didn't confirm, so you can try again.
- Deleting your account after your session expired now takes you back to sign in.
