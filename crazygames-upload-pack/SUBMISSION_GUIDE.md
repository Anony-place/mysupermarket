# MY SUPER MART — CrazyGames Submission Pack

Everything inside `crazygames-upload-pack/` is built and verified for the **CrazyGames Developer Portal** (`https://developer.crazygames.com`).

## 1. Included Files
- **HTML5 Game Build ZIP**: `crazygames-upload-pack/my-super-mart-crazygames.zip` (1.40 MB compressed · 4 files · `index.html` at ZIP root · relative `./assets/` paths)
- **Storefront Cover Art**:
  - `covers/cover-16x9-1920x1080.jpg` — Landscape cover (`1920x1080`, 16:9)
  - `covers/cover-2x3-800x1200.jpg` — Portrait cover (`800x1200`, 2:3)
  - `covers/cover-1x1-800x800.jpg` — Square cover (`800x800`, 1:1)

## 2. Ready-to-Paste Storefront Metadata
- **Game Title**: `My Super Mart`
- **Primary Category**: `Casual` (Secondary: `Management`, `Simulation`, `Idle`, `3D`)
- **Suggested Tags**: `supermarket`, `tycoon`, `idle`, `management`, `3d`, `shopping`, `casual`, `hypercasual`
- **Short Description**:
  Run your own bustling 3D supermarket! Stack towering crates, stock aisles, scan shoppers at checkout, collect cash stacks, clean up spills and litter for tips, hire crew members, and expand into Bakery, Drive-Thru, Food Court, and Mega-Mall wings.
- **Controls**:
  - **Desktop**: `WASD` / `Arrow Keys` or **Click & Drag** to move · `Space` / `Shift` to Dash · `E` for Turbo Scooter · `Esc` to Pause
  - **Mobile / Touch**: Touch & Drag anywhere for floating virtual joystick

## 3. CrazyGames SDK v3 & QA Checklist (Already Wired)
- [x] Official `https://sdk.crazygames.com/crazygames-sdk-v3.js` loaded in `index.html`
- [x] Async `CrazyGames.SDK.init()` + `loadingStart()` / `loadingStop()`
- [x] `gameplayStart()` / `gameplayStop()` synced with Title, Pause, Store Menu Drawer, and Ads
- [x] `happytime()` fired on milestones, world unlocks, Rush Hour & rewarded boosts
- [x] **Platform Audio Mute Priority**: respects `SDK.game.settings.muteAudio`, `addSettingsChangeListener`, and `?muteAudio=true` QA flag
- [x] **Rewarded Ads**: Free 2x Rush Boost card inside Store -> Upgrades tab + free floor offer pads (pauses simulation & mutes audio during ads)
- [x] **Midgame Ads**: Cooldown-gated (`>= 180s`) at natural transitions (World Travel & Stage 3+ milestones; never during tutorial or Rush Hour)
- [x] **Cloud Save**: `SDK.data.getItem / setItem / removeItem` with automatic `localStorage` mirror & best-progress reconciliation

## 4. Upload Steps on CrazyGames Developer Portal
1. Open [developer.crazygames.com](https://developer.crazygames.com) -> **Create New Game** -> enter **My Super Mart**.
2. Go to **Game Files** -> upload `crazygames-upload-pack/my-super-mart-crazygames.zip`.
3. Under **SDK / Features**, enable **CrazyGames SDK v3** and **Cloud Save (Data Module)**.
4. Go to **Media / Covers** -> upload the 3 JPG covers from `crazygames-upload-pack/covers/`.
5. Use CrazyGames' built-in **QA Tool** to test mute (`?muteAudio=true`), rewarded ads, and mobile touch controls, then click **Submit for Review**.

## 5. Rebuild Command
Whenever you update the game, regenerate this entire upload pack with:
```bash
npm run pack:crazygames
```
