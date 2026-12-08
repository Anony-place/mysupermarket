# MY SUPER MART — CrazyGames Submission Pack

Everything inside `crazygames-upload-pack/` is built and verified for the **CrazyGames Developer Portal** (`https://developer.crazygames.com`).

## 1. Included Files
- **HTML5 Game Build ZIP**: `crazygames-upload-pack/my-super-mart-crazygames.zip` (1.41 MB compressed · 4 files · build launch mode: `basic` · `index.html` at ZIP root · relative `./assets/` paths)
- **Previous Known-Good Backup**: `crazygames-upload-pack/backup/my-super-mart-crazygames.prev.zip`
- **Storefront Cover Art (Verified Pixel Dimensions)**:
  - `covers/cover-16x9-1920x1080.jpg` — Landscape cover (`1920x1080`, 16:9)
  - `covers/cover-2x3-800x1200.jpg` — Portrait cover (`800x1200`, 2:3)
  - `covers/cover-1x1-800x800.jpg` — Square cover (`800x800`, 1:1)

## 2. Ready-to-Paste Storefront Metadata
- **Game Title**: `My Super Mart`
- **Primary Category**: `Casual` (Secondary: `Management`, `Simulation`, `Idle`, `3D`)
- **Suggested Tags**: `supermarket`, `tycoon`, `idle`, `management`, `3d`, `shopping`, `casual`, `hypercasual`
- **Short Description**:
  Run your own bustling 3D supermarket with live neighborhood Market Trends, dynamic shopper archetypes (Deal Hunters, Trend Followers, Bulk Buyers & VIPs), price-elasticity strategy, Spotlight Aisles, Cross-Aisle Combo Bundles, and Quality Inspections! Restock shelves, order flash-discounted wholesale crates, scan shoppers at checkout, collect cash stacks, clean up spills and litter, hire crew, and expand across 7 physical Mega-Mall wings.
- **Controls**:
  - **Desktop**: `WASD` / `Arrow Keys` or **Click & Drag** to move · `Space` / `Shift` to Dash · `E` for Turbo Scooter · `Esc` to Pause
  - **Mobile / Touch**: Touch & Drag anywhere for floating virtual joystick

## 3. CrazyGames SDK v3, Basic Launch & Full Launch Compliance
- [x] Official `https://sdk.crazygames.com/crazygames-sdk-v3.js` loaded in `index.html`
- [x] Single-flight async `await CrazyGames.SDK.init()` with late-script recovery, timeout retry, and clean standalone fallback — zero SDK calls before `init()` resolves, never caches failed init as successful
- [x] Deduplicated `loadingStart()` / `loadingStop()` (fired once after Cloud Save hydration & scene readiness)
- [x] Deduplicated, 1000ms-throttle-safe `gameplayStart()` / `gameplayStop()` synced with Title, Pause, and Ads (does NOT fire on browser tab focus/visibility switches or quick in-game shop drawers per CrazyGames SDK v3 docs)
- [x] `happytime()` fired on milestones, world unlocks, A+ Inspections, Rush Hour & rewarded boosts (1.5s anti-spam throttle)
- [x] **Platform Audio Mute Priority**: respects `SDK.game.settings.muteAudio`, `addSettingsChangeListener`, and `?muteAudio=true`
- [x] **Basic Launch (Ads Disabled) Compliance**: default build (`npm run pack:crazygames`) sets `VITE_CRAZYGAMES_LAUNCH_MODE=basic`, hiding rewarded-ad CTAs from Frame 0 with zero reliance on query parameters and zero unearned rewards
- [x] **Full Launch Monetization Ready**: `npm run pack:crazygames:full` sets `VITE_CRAZYGAMES_LAUNCH_MODE=full` (or QA with `?fullLaunch=true`), showing a UI-blocking ad overlay during requests, pausing/muting during ads, resetting the `180s` midgame cooldown after rewarded ads, keeping transient `unfilled`/`adCooldown` errors retryable, and gracefully hiding ads if platform returns `adsDisabled`
- [x] **Authoritative Cloud Save**: CrazyGames `SDK.data` is authoritative inside CrazyGames sessions with timestamp-first conflict resolution (newer Cloud Save is never overwritten by an older local snapshot), empty/corrupt save protection, and standalone `localStorage` fallback

## 4. Rebuild Commands
- **Basic Launch submission ZIP (default)**:
  ```bash
  npm run pack:crazygames
  ```
- **Full Launch submission ZIP (when promoted from Basic Launch to Full Launch)**:
  ```bash
  npm run pack:crazygames:full
  ```
