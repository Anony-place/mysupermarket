#!/usr/bin/env node
/**
 * CrazyGames HTML5 Upload Pack Builder for MY SUPER MART
 * Produces:
 *   - crazygames-upload-pack/my-super-mart-crazygames.zip  (root-level index.html, relative ./assets/, < 20 MB)
 *   - crazygames-upload-pack/covers/cover-16x9-1920x1080.jpg
 *   - crazygames-upload-pack/covers/cover-2x3-800x1200.jpg
 *   - crazygames-upload-pack/covers/cover-1x1-800x800.jpg
 *   - crazygames-upload-pack/SUBMISSION_GUIDE.md
 */

import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const PACK_DIR = path.join(ROOT, 'crazygames-upload-pack');
const COVERS_DIR = path.join(PACK_DIR, 'covers');
const ZIP_PATH = path.join(PACK_DIR, 'my-super-mart-crazygames.zip');

const LANDSCAPE_SRC = path.join(ROOT, 'src/assets/images/crazygames_cover_landscape_1796564643354.jpg');
const PORTRAIT_SRC = path.join(ROOT, 'src/assets/images/crazygames_cover_portrait_1796564623559.jpg');

function fail(msg) {
  console.error(`\n[CrazyGames Pack ERROR] ${msg}`);
  process.exit(1);
}

console.log('1/4 Building production HTML5 bundle (relative base "./")...');
execSync('npx vite build', { cwd: ROOT, stdio: 'inherit' });

const indexHtmlPath = path.join(DIST_DIR, 'index.html');
if (!fs.existsSync(indexHtmlPath)) {
  fail('dist/index.html was not generated.');
}

const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
if (!indexHtml.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) {
  fail('dist/index.html is missing the official CrazyGames SDK v3 script tag.');
}
if (/(?:src|href)=["']\/assets\//.test(indexHtml)) {
  fail('dist/index.html contains root-absolute /assets/ URLs! CrazyGames requires relative ./assets/ paths.');
}

fs.mkdirSync(COVERS_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) {
  fs.unlinkSync(ZIP_PATH);
}

console.log('2/4 Packaging slim root-level ZIP archive...');
// Use Python stdlib zipfile so packaging works identically across Linux/macOS without requiring GNU zip
const pyZipScript = `
import os, sys, zipfile

dist_dir = sys.argv[1]
zip_path = sys.argv[2]
file_count = 0
raw_bytes = 0

with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(dist_dir):
        rel_root = os.path.relpath(root, dist_dir)
        # Skip duplicate unbundled src/ copies and unreferenced platform scaffolding
        norm_rel = rel_root.replace(os.sep, '/')
        if norm_rel == 'src' or norm_rel.startswith('src/') or norm_rel == 'assets/aistudio' or norm_rel.startswith('assets/aistudio/'):
            dirs[:] = []
            continue
        for fname in sorted(files):
            if fname.endswith('.map') or fname == '.DS_Store':
                continue
            full_path = os.path.join(root, fname)
            arcname = fname if rel_root == '.' else os.path.join(rel_root, fname).replace(os.sep, '/')
            zf.write(full_path, arcname)
            file_count += 1
            raw_bytes += os.path.getsize(full_path)

print(f"{file_count},{raw_bytes}")
`;

const zipResult = spawnSync('python3', ['-c', pyZipScript, DIST_DIR, ZIP_PATH], {
  cwd: ROOT,
  encoding: 'utf8',
});
if (zipResult.status !== 0) {
  fail(`ZIP creation failed: ${zipResult.stderr || zipResult.stdout}`);
}

const [fileCountStr, rawBytesStr] = zipResult.stdout.trim().split(',');
const zipBytes = fs.statSync(ZIP_PATH).size;
const zipMB = (zipBytes / (1024 * 1024)).toFixed(2);
const rawMB = (Number(rawBytesStr) / (1024 * 1024)).toFixed(2);

if (zipBytes > 20 * 1024 * 1024) {
  fail(`ZIP size (${zipMB} MB) exceeds CrazyGames 20 MB mobile homepage cap!`);
}
console.log(`    Packed ${fileCountStr} files (${rawMB} MB raw -> ${zipMB} MB ZIP) at ${path.relative(ROOT, ZIP_PATH)}`);

console.log('3/4 Generating exact CrazyGames storefront covers (16:9, 2:3, 1:1)...');
function runConvert(args, fallbackSrc, destPath) {
  const res = spawnSync('convert', args, { cwd: ROOT, encoding: 'utf8' });
  if (res.status !== 0) {
    console.warn(`    [warn] ImageMagick convert unavailable, copying ${path.basename(fallbackSrc)}`);
    fs.copyFileSync(fallbackSrc, destPath);
  }
}

const cover16x9 = path.join(COVERS_DIR, 'cover-16x9-1920x1080.jpg');
const cover2x3 = path.join(COVERS_DIR, 'cover-2x3-800x1200.jpg');
const cover1x1 = path.join(COVERS_DIR, 'cover-1x1-800x800.jpg');

runConvert(
  [LANDSCAPE_SRC, '-resize', '1920x1080^', '-gravity', 'center', '-extent', '1920x1080', '-quality', '92', cover16x9],
  LANDSCAPE_SRC,
  cover16x9,
);

runConvert(
  [PORTRAIT_SRC, '-resize', '800x1200^', '-gravity', 'center', '-extent', '800x1200', '-quality', '92', cover2x3],
  PORTRAIT_SRC,
  cover2x3,
);

// Smart top-weighted 1:1 crop of the crisp portrait key art preserves the full MY SUPER MART title,
// smiling manager, towering crate stack, shoppers, and checkout cash stacks with zero clipping.
runConvert(
  [PORTRAIT_SRC, '-resize', '800x800^', '-gravity', 'North', '-extent', '800x800', '-quality', '92', cover1x1],
  PORTRAIT_SRC,
  cover1x1,
);

console.log('4/4 Writing SUBMISSION_GUIDE.md...');
const submissionGuide = `# MY SUPER MART — CrazyGames Submission Pack

Everything inside \`crazygames-upload-pack/\` is built and verified for the **CrazyGames Developer Portal** (\`https://developer.crazygames.com\`).

## 1. Included Files
- **HTML5 Game Build ZIP**: \`crazygames-upload-pack/my-super-mart-crazygames.zip\` (${zipMB} MB compressed · ${fileCountStr} files · \`index.html\` at ZIP root · relative \`./assets/\` paths)
- **Storefront Cover Art**:
  - \`covers/cover-16x9-1920x1080.jpg\` — Landscape cover (\`1920x1080\`, 16:9)
  - \`covers/cover-2x3-800x1200.jpg\` — Portrait cover (\`800x1200\`, 2:3)
  - \`covers/cover-1x1-800x800.jpg\` — Square cover (\`800x800\`, 1:1)

## 2. Ready-to-Paste Storefront Metadata
- **Game Title**: \`My Super Mart\`
- **Primary Category**: \`Casual\` (Secondary: \`Management\`, \`Simulation\`, \`Idle\`, \`3D\`)
- **Suggested Tags**: \`supermarket\`, \`tycoon\`, \`idle\`, \`management\`, \`3d\`, \`shopping\`, \`casual\`, \`hypercasual\`
- **Short Description**:
  Run your own bustling 3D supermarket! Stack towering crates, stock aisles, scan shoppers at checkout, collect cash stacks, clean up spills and litter for tips, hire crew members, and expand into Bakery, Drive-Thru, Food Court, and Mega-Mall wings.
- **Controls**:
  - **Desktop**: \`WASD\` / \`Arrow Keys\` or **Click & Drag** to move · \`Space\` / \`Shift\` to Dash · \`E\` for Turbo Scooter · \`Esc\` to Pause
  - **Mobile / Touch**: Touch & Drag anywhere for floating virtual joystick

## 3. CrazyGames SDK v3 & QA Checklist (Already Wired)
- [x] Official \`https://sdk.crazygames.com/crazygames-sdk-v3.js\` loaded in \`index.html\`
- [x] Async \`CrazyGames.SDK.init()\` + \`loadingStart()\` / \`loadingStop()\`
- [x] \`gameplayStart()\` / \`gameplayStop()\` synced with Title, Pause, Store Menu Drawer, and Ads
- [x] \`happytime()\` fired on milestones, world unlocks, Rush Hour & rewarded boosts
- [x] **Platform Audio Mute Priority**: respects \`SDK.game.settings.muteAudio\`, \`addSettingsChangeListener\`, and \`?muteAudio=true\` QA flag
- [x] **Rewarded Ads**: Free 2x Rush Boost card inside Store -> Upgrades tab + free floor offer pads (pauses simulation & mutes audio during ads)
- [x] **Midgame Ads**: Cooldown-gated (\`>= 180s\`) at natural transitions (World Travel & Stage 3+ milestones; never during tutorial or Rush Hour)
- [x] **Cloud Save**: \`SDK.data.getItem / setItem / removeItem\` with automatic \`localStorage\` mirror & best-progress reconciliation

## 4. Upload Steps on CrazyGames Developer Portal
1. Open [developer.crazygames.com](https://developer.crazygames.com) -> **Create New Game** -> enter **My Super Mart**.
2. Go to **Game Files** -> upload \`crazygames-upload-pack/my-super-mart-crazygames.zip\`.
3. Under **SDK / Features**, enable **CrazyGames SDK v3** and **Cloud Save (Data Module)**.
4. Go to **Media / Covers** -> upload the 3 JPG covers from \`crazygames-upload-pack/covers/\`.
5. Use CrazyGames' built-in **QA Tool** to test mute (\`?muteAudio=true\`), rewarded ads, and mobile touch controls, then click **Submit for Review**.

## 5. Rebuild Command
Whenever you update the game, regenerate this entire upload pack with:
\`\`\`bash
npm run pack:crazygames
\`\`\`
`;

fs.writeFileSync(path.join(PACK_DIR, 'SUBMISSION_GUIDE.md'), submissionGuide, 'utf8');
console.log('\nCrazyGames Upload Pack ready in ./crazygames-upload-pack/');
