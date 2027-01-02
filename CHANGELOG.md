# Changelog

All notable changes to Mistwood are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.5.9] - 2027-01-01

Updated dependencies.

### Fixed

- Updated dependencies.

## [1.5.8] - 2027-01-01

Cadence moves to plancadence.app, with updated dependencies.

### Changed

- Cadence's Try button and account connection follow it to plancadence.app.

### Fixed

- Updated dependencies.

## [1.5.7] - 2026-12-31

### Fixed

- Disconnecting an app from your account works again.

## [1.5.6] - 2026-12-31

Unified brand icons with a light-mode variant and fixed iPhone card edges.

### Changed

- Unified logo and icon filenames, added a light-mode logo variant, and switched Cadence's chip to SVG.

### Fixed

- A sharp-edged strip and square corner inside the card on iPhone.

## [1.5.5] - 2026-12-30

Phone pages are sized to match the sign-in page.

### Fixed

- Pages on phones are sized in proportion with the sign-in page.
- The account card no longer shows a square corner inside it on iPhone.
- On phones the first and last rows in a card are no longer padded more than the rest.
- On phones, long text on About, Help, Terms and Privacy no longer looks larger than its heading.

## [1.5.4] - 2026-12-30

A calmer, roomier account area on phones.

### Changed

- On phones the account card fills the screen and scrolls inside.
- On phones page titles are centred and each group sits in its own card.
- On phones buttons and fields are fully round, and cards have softer corners.
- Page titles are smaller on phones.
- Choosing a theme in Settings now reveals it smoothly, as on the sign-in page.
- Account pages drop repeated headings and links; explanations are short notes under each card.
- Account pages no longer show a line of text under the title.
- The phone menu is icons only; hold it to see a page's name, or slide to pick one.

## [1.5.3] - 2026-12-30

### Fixed

- Signing in with Google or GitHub no longer keeps returning to the sign-in page after one failed try.

## [1.5.2] - 2026-12-29

### Fixed

- Signing out a device now signs it out of your apps too, and leaves your other devices alone.
- Security hardening.

## [1.5.1] - 2026-12-29

### Changed

- Backend changes.

## [1.5.0] - 2026-12-29

Wisp can now use your Mistwood account.

### Added

- Wisp can use your Mistwood account, and shows under Connected apps.

## [1.4.3] - 2026-12-29

### Added

- Settings page for theme (Night, Daylight, or System), reduced motion, and reduced transparency on this device.

### Changed

- Moved account deletion to Settings and required typing "delete my account" alongside the email code.

## [1.4.2] - 2026-12-29

Smoother panel and dialog animations, and instant Terms and Privacy pages.

### Fixed

- Account panels and dialogs animate smoothly on the compositor, and Terms and Privacy open without collapsing.

## [1.4.1] - 2026-12-29

A new logo for Mistwood: the rowan key.

### Added

- Mistwood has an icon in browser tabs and on phone home screens.
- Mistwood's logo is public at `/logo.svg` for anyone to use, signed in or not.

### Changed

- A new logo: a rowan key whose ring looks into the wood, with small things to find up close.

## [1.4.0] - 2026-12-28

A deeper, calmer wood, with a real moon and a clearer front door.

### Added

- The wood is fuller and warmer: more trees, moss and flowers, lamps on the path, and stone hares by the pond.

### Changed

- Bark, snow, moss, earth and stone each look like themselves, and windows, lanterns and flowers glow from within.
- The wood's trees, boughs, ridge and path have more natural shapes, and the page downloads about a third less.
- Everything in the wood sits in the same moonlight and hearth light, and the pond mirrors what stands on its bank.
- The pond mirrors the trees behind it, and the wood's colours are cooler at night and more golden at first light.
- The wood feels deeper: mist gathers between far trees, lanterns light what is near them, and snow rests on boughs.
- The trees behind the cottage are a wild mix of spires, old firs and pines in clumps, and the meadow has soft detail.
- The wood moves more smoothly on the walk to your account and as the mouse moves.
- Mistwood opens sooner, most of all on phones: you can sign in while the wood is still arriving.
- At night the wood is a quarter dimmer and the sign-in card brighter, so the card comes first.
- The moon looks real: soft seas and craters, a rounded shaded edge, and faint light falling through the mist.
- The wood is calmer: fewer flowers and lights on the ground, softer lamplight, and thinner fog at night.

### Fixed

- The woodpile and bench by the cottage show again on the account page.
- The cottage's chimney stands on its roof, with snow at its foot and a pale thread of smoke.

## [1.3.1] - 2026-12-18

- The wood has finer moonlit detail, consistent shadows, and a smoother walk home through drifting mist.

## [1.3.0] - 2026-12-18

- The wood opens sooner, moves more smoothly, uses less power, and rests while the window is in the background.
- Returning to an app after signing in no longer loads the wood, so the hand-off is quicker.

## [1.2.3] - 2026-12-10

### Changed

- Backend work

## [1.2.2] - 2026-12-10

- Disconnecting an app or signing out now ends that app's access more completely.

## [1.2.1] - 2026-12-10

- Connected apps always lists Cadence: connect it, or try it in one tap if you haven't yet.
- Buttons are one size everywhere, so Connect, Sign out and Disconnect match the rest.

## [1.2.0] - 2026-12-09

- Change your profile picture: click it, crop and zoom, and it is saved as a small WebP.
- A new About page above Help, with what Mistwood is and what's new in each release.
- Help, Terms and Privacy are easier to scan: numbered parts, short lists and a clear "Updated" date.
- Privacy and Terms pages no longer flash while their text settles in.
- Cadence now shows its own logo on the allow screen and in your connected apps.
- Account page: email and "Connected" are highlighted, Sign out and Disconnect turn accent on hover, and the "What Mistwood keeps" note is gone.

## [1.1.0] - 2026-12-09

### Added

- A light/dark switch on the sign-in page, with a soft reveal when you flip it.
- After you sign in, the wood walks you home to your account.
- Help, Terms and Privacy now open right inside your account.

### Changed

- Buttons and rows now show a clear hover state, and provider icons glow on hover.
- Pages and the wood settle in faster on load.
- The wood now opens as if you just walked in: the near trees draw closer and the light comes up.
- The wood's opening now waits until the page has loaded, then plays smoothly.
- Your account now has its own pages in a side bar, or a dock at the bottom on phones.
- Sign out now sits at the bottom of the side bar, and deleting your account is at the end of Profile.
- Account navigation, card steps, and removed rows now transition smoothly without extra dependencies.

### Fixed

- Signing in with Google or GitHub no longer flashes the sign-in screen and its entrance animations before moving on.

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
- Cadence now shows its own logo on the allow screen and in your connected apps.
- Account page: email and "Connected" are highlighted, Sign out and Disconnect turn accent on hover, and the "What Mistwood keeps" note is gone.
- The wood moves smoothly, without flicker, and rests while you look at another window or tab.
- Lighter, softer snowfall, and the card is a plain frosted pane in every browser.

### Fixed

- Improved error messages on sign-in and account actions, and hardened request and session handling.
- The night meadow no longer shows bright patches of light with no source.
- Disconnecting an app now keeps it listed if the app didn't confirm, so you can try again.
- Deleting your account after your session expired now takes you back to sign in.
