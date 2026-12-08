# MY SUPER MART — CrazyGames Submission Pack

Everything inside `crazygames-upload-pack/` is built and verified for the **CrazyGames Developer Portal** (`https://developer.crazygames.com`).

## 1. Included Files
- **HTML5 Game Build ZIP**: `crazygames-upload-pack/my-super-mart-crazygames.zip` (1.41 MB compressed · 4 files · `index.html` at ZIP root · relative `./assets/` paths)
- **Storefront Cover Art**:
  - `covers/cover-16x9-1920x1080.jpg` — Landscape cover (`1920x1080`, 16:9)
  - `covers/cover-2x3-800x1200.jpg` — Portrait cover (`800x1200`, 2:3)
  - `covers/cover-1x1-800x800.jpg` — Square cover (`800x800`, 1:1)

## 2. Ready-to-Paste Storefront Metadata
- **Game Title**: `My Super Mart`
- **Primary Category**: `Casual` (Secondary: `Management`, `Simulation`, `Idle`, `3D`)
- **Suggested Tags**: `supermarket`, `tycoon`, `idle`, `management`, `3d`, `shopping`, `casual`, `hypercasual`
- **Short Description**:
  Run your own bustling 3D supermarket with live neighborhood Market Trends, dynamic shopper archetypes, price-elasticity strategy, Spotlight Aisles, Cross-Aisle Combo Bundles, and Quality Inspections! Restock shelves, order flash-discounted wholesale crates, scan shoppers at checkout, collect cash stacks, clean up spills and litter, hire crew, and expand into Bakery, Drive-Thru, Food Court, and Mega-Mall wings.
- **Controls**:
  - **Desktop**: `WASD` / `Arrow Keys` or **Click & Drag** to move · `Space` / `Shift` to Dash · `E` for Turbo Scooter · `Esc` to Pause
  - **Mobile / Touch**: Touch & Drag anywhere for floating virtual joystick

## 3. CrazyGames SDK v3, Basic Launch & Full Launch Compliance (Verified)
- [x] Official `https://sdk.crazygames.com/crazygames-sdk-v3.js` loaded in `index.html`
- [x] Explicit async `await CrazyGames.SDK.init()` before touching any SDK module, plus `loadingStart()` / `loadingStop()`
- [x] `gameplayStart()` / `gameplayStop()` synced with Title, Pause, Store Menu Drawer, Browser Tab Visibility (`visibilitychange`), and Ads
- [x] `happytime()` fired on milestones, world unlocks, A+ Inspections, Rush Hour & rewarded boosts (1.5s anti-spam throttle)
- [x] **Platform Audio Mute Priority**: respects `SDK.game.settings.muteAudio`, `addSettingsChangeListener`, and `?muteAudio=true` QA flag
- [x] **Basic Launch (Ads Disabled) Compliance**: automatically detects `adsDisabled` / `adblock` / `?basicLaunch=true` and hides rewarded-ad buttons cleanly; NEVER grants unearned rewards without explicit `adFinished`; full game loop remains 100% playable without ads
- [x] **Full Launch Rewarded & Midgame Ads**: single-flight ad lock prevents duplicate requests & duplicate grants; pauses simulation & mutes audio during ads; rewarded ads reset the `180s` midgame cooldown
- [x] **Cloud Save**: `SDK.data.getItem / setItem / removeItem` with `localStorage` mirror & lossless union reconciliation

## 4. Upload Steps on CrazyGames Developer Portal
1. Open [developer.crazygames.com](https://developer.crazygames.com) -> select **My Super Mart** -> **Game Files** -> upload `crazygames-upload-pack/my-super-mart-crazygames.zip`.
2. Under **SDK / Features**, ensure **CrazyGames SDK v3** and **Progress Save (Data Module)** are enabled.
3. Under **Media / Covers**, upload the 3 JPG covers from `crazygames-upload-pack/covers/`.
4. Verify in CrazyGames **QA Tool**:
   - Test Basic Launch (`?basicLaunch=true` or CrazyGames QA Basic Launch toggle): confirm zero broken rewarded-ad buttons and full gameplay loop.
   - Test Platform Mute (`?muteAudio=true`): confirm game stays muted even when toggling in-game audio.
   - Test Full Launch rewarded/midgame ads & tab switching: confirm gameplay pauses & mutes during ads and tab switches.
   - Test Cloud Save across reload.

## 5. Rebuild Command
Whenever you update the game, regenerate this entire upload pack with:
```bash
npm run pack:crazygames
```
