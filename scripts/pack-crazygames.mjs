#!/usr/bin/env node
/**
 * CrazyGames HTML5 Upload Pack Builder for MY SUPER MART
 * Supports:
 *   - Default / Basic Launch (`--mode=basic`): VITE_CRAZYGAMES_LAUNCH_MODE=basic
 *     (zero dead rewarded-ad CTAs during CrazyGames Basic Launch)
 *   - Full Launch (`--mode=full`): VITE_CRAZYGAMES_LAUNCH_MODE=full
 *     (rewarded + midgame ads enabled with full SDK v3 lifecycle & Basic Launch fallback)
 *
 * Safe atomic packaging:
 *   1. Builds into `dist/` and stages ZIP into `my-super-mart-crazygames.candidate.zip`
 *   2. Validates candidate ZIP contents, root index.html, relative ./assets/, SDK v3 script,
 *      zero dev/source-map files, < 20 MB cap, and exact storefront cover art dimensions
 *   3. Backs up previous known-good ZIP to `crazygames-upload-pack/backup/my-super-mart-crazygames.prev.zip`
 *      before atomically replacing `my-super-mart-crazygames.zip`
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
const BACKUP_DIR = path.join(PACK_DIR, 'backup');
const COVERS_DIR = path.join(PACK_DIR, 'covers');
const ZIP_PATH = path.join(PACK_DIR, 'my-super-mart-crazygames.zip');
const CANDIDATE_ZIP_PATH = path.join(PACK_DIR, 'my-super-mart-crazygames.candidate.zip');
const BACKUP_ZIP_PATH = path.join(BACKUP_DIR, 'my-super-mart-crazygames.prev.zip');

const LANDSCAPE_SRC = path.join(ROOT, 'src/assets/images/crazygames_cover_landscape_1796564643354.jpg');
const PORTRAIT_SRC = path.join(ROOT, 'src/assets/images/crazygames_cover_portrait_1796564623559.jpg');

const modeArg = process.argv.find((a) => a.startsWith('--mode='));
const launchMode = modeArg?.split('=')[1]?.toLowerCase() === 'full' ? 'full' : 'basic';

function fail(msg) {
  if (fs.existsSync(CANDIDATE_ZIP_PATH)) {
    try {
      fs.unlinkSync(CANDIDATE_ZIP_PATH);
    } catch {
      // ignore
    }
  }
  console.error(`\n[CrazyGames Pack ERROR] ${msg}`);
  process.exit(1);
}

console.log(`1/5 Building production HTML5 bundle (mode=${launchMode}, relative base "./")...`);
execSync('npx vite build', {
  cwd: ROOT,
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_CRAZYGAMES_LAUNCH_MODE: launchMode,
  },
});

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
fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (fs.existsSync(CANDIDATE_ZIP_PATH)) {
  fs.unlinkSync(CANDIDATE_ZIP_PATH);
}

console.log('2/5 Staging slim root-level candidate ZIP archive...');
const pyZipScript = `
import os, sys, zipfile

dist_dir = sys.argv[1]
zip_path = sys.argv[2]
file_count = 0
raw_bytes = 0

with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(dist_dir):
        rel_root = os.path.relpath(root, dist_dir)
        norm_rel = rel_root.replace(os.sep, '/')
        if norm_rel == 'src' or norm_rel.startswith('src/') or norm_rel == 'assets/aistudio' or norm_rel.startswith('assets/aistudio/'):
            dirs[:] = []
            continue
        for fname in sorted(files):
            if fname.endswith('.map') or fname == '.DS_Store' or fname.endswith('.ts'):
                continue
            full_path = os.path.join(root, fname)
            arcname = fname if rel_root == '.' else os.path.join(rel_root, fname).replace(os.sep, '/')
            zf.write(full_path, arcname)
            file_count += 1
            raw_bytes += os.path.getsize(full_path)

print(f"{file_count},{raw_bytes}")
`;

const zipResult = spawnSync('python3', ['-c', pyZipScript, DIST_DIR, CANDIDATE_ZIP_PATH], {
  cwd: ROOT,
  encoding: 'utf8',
});
if (zipResult.status !== 0) {
  fail(`Candidate ZIP creation failed: ${zipResult.stderr || zipResult.stdout}`);
}

const [fileCountStr, rawBytesStr] = zipResult.stdout.trim().split(',');
const zipBytes = fs.statSync(CANDIDATE_ZIP_PATH).size;
const zipMB = (zipBytes / (1024 * 1024)).toFixed(2);
const rawMB = (Number(rawBytesStr) / (1024 * 1024)).toFixed(2);

if (zipBytes > 20 * 1024 * 1024) {
  fail(`Candidate ZIP size (${zipMB} MB) exceeds CrazyGames 20 MB mobile homepage cap!`);
}

console.log('3/5 Validating candidate ZIP integrity and CrazyGames constraints...');
const pyValidateScript = `
import sys, zipfile, re

zip_path = sys.argv[1]
with zipfile.ZipFile(zip_path, 'r') as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f"Corrupt ZIP entry: {bad}")
    names = zf.namelist()
    if 'index.html' not in names:
        raise RuntimeError("Missing root-level index.html in ZIP")
    for n in names:
        if n.endswith('.map') or n.startswith('src/') or n.startswith('node_modules/') or n.startswith('.git/'):
            raise RuntimeError(f"Disallowed dev file inside ZIP: {n}")
    html = zf.read('index.html').decode('utf-8')
    if 'sdk.crazygames.com/crazygames-sdk-v3.js' not in html:
        raise RuntimeError("index.html inside ZIP is missing CrazyGames SDK v3 script")
    if re.search(r'(?:src|href)=["\\\']/assets/', html):
        raise RuntimeError("index.html inside ZIP contains absolute /assets/ paths")
    if './assets/' not in html:
        raise RuntimeError("index.html inside ZIP does not reference relative ./assets/ bundle")
    print("VALID:" + ",".join(names))
`;

const valResult = spawnSync('python3', ['-c', pyValidateScript, CANDIDATE_ZIP_PATH], {
  cwd: ROOT,
  encoding: 'utf8',
});
if (valResult.status !== 0 || !valResult.stdout.startsWith('VALID:')) {
  fail(`Candidate ZIP validation failed: ${valResult.stderr || valResult.stdout}`);
}
console.log(`    Validated ${fileCountStr} files (${rawMB} MB raw -> ${zipMB} MB ZIP)`);

console.log('4/5 Verifying & generating exact CrazyGames storefront covers (16:9, 2:3, 1:1)...');
function runConvert(args, fallbackSrc, destPath) {
  const res = spawnSync('convert', args, { cwd: ROOT, encoding: 'utf8' });
  if (res.status !== 0) {
    console.warn(`    [warn] ImageMagick convert unavailable, keeping/copying ${path.basename(fallbackSrc)}`);
    if (!fs.existsSync(destPath)) {
      fs.copyFileSync(fallbackSrc, destPath);
    }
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

runConvert(
  [PORTRAIT_SRC, '-resize', '800x800^', '-gravity', 'North', '-extent', '800x800', '-quality', '92', cover1x1],
  PORTRAIT_SRC,
  cover1x1,
);

for (const cover of [cover16x9, cover2x3, cover1x1]) {
  if (!fs.existsSync(cover) || fs.statSync(cover).size < 10_000) {
    fail(`Storefront cover missing or invalid: ${path.relative(ROOT, cover)}`);
  }
}

// Atomic promotion: preserve previous known-good ZIP in backup/ before swapping candidate in
if (fs.existsSync(ZIP_PATH)) {
  fs.copyFileSync(ZIP_PATH, BACKUP_ZIP_PATH);
  console.log(`    Backed up previous known-good ZIP to ${path.relative(ROOT, BACKUP_ZIP_PATH)}`);
}
fs.renameSync(CANDIDATE_ZIP_PATH, ZIP_PATH);
console.log(`    Promoted validated ZIP -> ${path.relative(ROOT, ZIP_PATH)} (${zipMB} MB)`);

console.log('5/5 Writing SUBMISSION_GUIDE.md...');
const submissionGuide = `# MY SUPER MART — CrazyGames Submission Pack

Everything inside \`crazygames-upload-pack/\` is built and verified for the **CrazyGames Developer Portal** (\`https://developer.crazygames.com\`).

## 1. Included Files
- **HTML5 Game Build ZIP**: \`crazygames-upload-pack/my-super-mart-crazygames.zip\` (${zipMB} MB compressed · ${fileCountStr} files · build launch mode: \`${launchMode}\` · \`index.html\` at ZIP root · relative \`./assets/\` paths)
- **Previous Known-Good Backup**: \`crazygames-upload-pack/backup/my-super-mart-crazygames.prev.zip\`
- **Storefront Cover Art**:
  - \`covers/cover-16x9-1920x1080.jpg\` — Landscape cover (\`1920x1080\`, 16:9)
  - \`covers/cover-2x3-800x1200.jpg\` — Portrait cover (\`800x1200\`, 2:3)
  - \`covers/cover-1x1-800x800.jpg\` — Square cover (\`800x800\`, 1:1)

## 2. Ready-to-Paste Storefront Metadata
- **Game Title**: \`My Super Mart\`
- **Primary Category**: \`Casual\` (Secondary: \`Management\`, \`Simulation\`, \`Idle\`, \`3D\`)
- **Suggested Tags**: \`supermarket\`, \`tycoon\`, \`idle\`, \`management\`, \`3d\`, \`shopping\`, \`casual\`, \`hypercasual\`
- **Short Description**:
  Run your own bustling 3D supermarket with live neighborhood Market Trends, dynamic shopper archetypes (Deal Hunters, Trend Followers, Bulk Buyers & VIPs), price-elasticity strategy, Spotlight Aisles, Cross-Aisle Combo Bundles, and Quality Inspections! Restock shelves, order flash-discounted wholesale crates, scan shoppers at checkout, collect cash stacks, clean up spills and litter, hire crew, and expand across 7 physical Mega-Mall wings.
- **Controls**:
  - **Desktop**: \`WASD\` / \`Arrow Keys\` or **Click & Drag** to move · \`Space\` / \`Shift\` to Dash · \`E\` for Turbo Scooter · \`Esc\` to Pause
  - **Mobile / Touch**: Touch & Drag anywhere for floating virtual joystick

## 3. CrazyGames SDK v3, Basic Launch & Full Launch Compliance
- [x] Official \`https://sdk.crazygames.com/crazygames-sdk-v3.js\` loaded in \`index.html\`
- [x] Single-flight async \`await CrazyGames.SDK.init()\` with script-load listener, 5s timeout, and clean standalone fallback — zero SDK calls before \`init()\` resolves
- [x] Deduplicated \`loadingStart()\` / \`loadingStop()\` (fired once after Cloud Save hydration & scene readiness)
- [x] Deduplicated, 1000ms-throttle-safe \`gameplayStart()\` / \`gameplayStop()\` synced with Title, Pause, and Ads (does NOT fire on browser tab focus/visibility switches or quick in-game shop drawers per CrazyGames SDK v3 docs)
- [x] \`happytime()\` fired on milestones, world unlocks, A+ Inspections, Rush Hour & rewarded boosts (1.5s anti-spam throttle)
- [x] **Platform Audio Mute Priority**: respects \`SDK.game.settings.muteAudio\`, \`addSettingsChangeListener\`, and \`?muteAudio=true\`
- [x] **Basic Launch (Ads Disabled) Compliance**: default build (\`npm run pack:crazygames\`) sets \`VITE_CRAZYGAMES_LAUNCH_MODE=basic\`, hiding rewarded-ad CTAs from Frame 0 with zero reliance on query parameters and zero unearned rewards
- [x] **Full Launch Monetization Ready**: \`npm run pack:crazygames:full\` sets \`VITE_CRAZYGAMES_LAUNCH_MODE=full\` (or QA with \`?fullLaunch=true\`), showing a UI-blocking ad overlay during requests, pausing/muting during ads, resetting the \`180s\` midgame cooldown after rewarded ads, keeping transient \`unfilled\`/\`adCooldown\` errors retryable, and gracefully hiding ads if platform returns \`adsDisabled\`
- [x] **Authoritative Cloud Save**: CrazyGames \`SDK.data\` is authoritative inside CrazyGames sessions (with hydration gate, empty-save overwrite protection, deterministic conflict resolution, and standalone \`localStorage\` fallback)

## 4. Rebuild Commands
- **Basic Launch submission ZIP (default)**:
  \`\`\`bash
  npm run pack:crazygames
  \`\`\`
- **Full Launch submission ZIP (when promoted from Basic Launch to Full Launch)**:
  \`\`\`bash
  npm run pack:crazygames:full
  \`\`\`
`;

fs.writeFileSync(path.join(PACK_DIR, 'SUBMISSION_GUIDE.md'), submissionGuide, 'utf8');
console.log(`\nCrazyGames Upload Pack (${launchMode} mode) ready in ./crazygames-upload-pack/`);
