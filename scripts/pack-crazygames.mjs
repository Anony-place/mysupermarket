#!/usr/bin/env node
/**
 * CrazyGames HTML5 Upload Pack Builder & Validator for MY SUPER MART
 *
 * Modes:
 *   - Default / Basic Launch (`--mode=basic`): VITE_CRAZYGAMES_LAUNCH_MODE=basic
 *   - Full Launch (`--mode=full`): VITE_CRAZYGAMES_LAUNCH_MODE=full
 *
 * Strict Atomic Packaging & Validation:
 *   1. Builds into `dist/` and stages candidate ZIP at `my-super-mart-crazygames.candidate.zip`.
 *   2. Validates candidate ZIP integrity, root `index.html`, CrazyGames SDK v3 script tag,
 *      zero dev/source-map files, <= 20 MB size cap, and verifies EVERY local asset referenced
 *      by `index.html`, `.css`, and `.js` chunks exists inside the candidate ZIP with non-zero bytes.
 *   3. Generates/verifies storefront covers into candidate files and parses ACTUAL image pixel
 *      dimensions from binary headers (`1920x1080`, `800x1200`, `800x800`) — never size-only.
 *   4. If ANY validation fails, cleans up candidate artifacts and exits non-zero WITHOUT modifying
 *      the existing `my-super-mart-crazygames.zip` or covers.
 *   5. Only after all validations pass: backs up previous known-good ZIP to
 *      `crazygames-upload-pack/backup/my-super-mart-crazygames.prev.zip` and atomically promotes
 *      the validated candidate ZIP and covers into place.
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

export const COVER_SPECS = [
  { filename: 'cover-16x9-1920x1080.jpg', width: 1920, height: 1080 },
  { filename: 'cover-2x3-800x1200.jpg', width: 800, height: 1200 },
  { filename: 'cover-1x1-800x800.jpg', width: 800, height: 800 },
];

/**
 * Reads actual pixel dimensions from JPEG (SOF0/SOF1/SOF2) or PNG (IHDR) binary headers.
 * Throws if file is missing, unreadable, truncated, or not a valid JPEG/PNG image.
 */
export function readImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24) {
    throw new Error(`Image file too small (${buf.length} bytes): ${filePath}`);
  }

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), format: 'png' };
  }

  // JPEG signature: FF D8
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length - 8) {
      while (offset < buf.length && buf[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= buf.length) break;
      const marker = buf[offset];
      offset += 1;
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (offset + 2 > buf.length) break;
      const segmentLength = buf.readUInt16BE(offset);
      if (segmentLength < 2 || offset + segmentLength > buf.length) break;
      if (
        marker === 0xc0 ||
        marker === 0xc1 ||
        marker === 0xc2 ||
        marker === 0xc3 ||
        marker === 0xc5 ||
        marker === 0xc6 ||
        marker === 0xc7 ||
        marker === 0xc9 ||
        marker === 0xca ||
        marker === 0xcb
      ) {
        if (offset + 7 > buf.length) break;
        const height = buf.readUInt16BE(offset + 3);
        const width = buf.readUInt16BE(offset + 5);
        return { width, height, format: 'jpeg' };
      }
      offset += segmentLength;
    }
  }

  throw new Error(`Unable to parse JPEG/PNG dimensions from ${filePath}`);
}

/**
 * Validates a candidate CrazyGames ZIP archive:
 *  - Archive CRC integrity (`testzip() is None`)
 *  - Size <= maxZipBytes (default 20 MB)
 *  - Root `index.html` with CrazyGames SDK v3 script tag
 *  - Zero absolute `/assets/` URLs or disallowed dev files (`.map`, `src/`, `node_modules/`, `.git/`, `.ts`)
 *  - EVERY local relative asset referenced by `index.html`, `.css`, and `.js` entries exists in the ZIP with size > 0
 */
export function validateCandidateZip(zipPath, maxZipBytes = 20 * 1024 * 1024) {
  if (!fs.existsSync(zipPath)) {
    throw new Error(`Candidate ZIP not found: ${zipPath}`);
  }
  const zipBytes = fs.statSync(zipPath).size;
  if (zipBytes <= 0 || zipBytes > maxZipBytes) {
    throw new Error(
      `Candidate ZIP size (${(zipBytes / (1024 * 1024)).toFixed(2)} MB) outside allowed (0, ${(maxZipBytes / (1024 * 1024)).toFixed(0)} MB] range.`,
    );
  }

  const pyValidateScript = `
import json, posixpath, re, sys, zipfile

zip_path = sys.argv[1]
with zipfile.ZipFile(zip_path, 'r') as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f"Corrupt ZIP entry: {bad}")

    infos = {info.filename: info.file_size for info in zf.infolist() if not info.is_dir()}
    names = sorted(infos.keys())

    if 'index.html' not in infos:
        raise RuntimeError("Missing root-level index.html in candidate ZIP")

    for n in names:
        if (
            n.endswith('.map')
            or n.endswith('.ts')
            or n.endswith('.tsx')
            or n.startswith('src/')
            or n.startswith('node_modules/')
            or n.startswith('.git/')
            or n == '.DS_Store'
            or n.endswith('/.DS_Store')
        ):
            raise RuntimeError(f"Disallowed dev file inside candidate ZIP: {n}")

    html = zf.read('index.html').decode('utf-8')
    if 'sdk.crazygames.com/crazygames-sdk-v3.js' not in html:
        raise RuntimeError("index.html inside ZIP is missing CrazyGames SDK v3 script tag")

    if re.search(r'(?:src|href)=["\\']/assets/', html):
        raise RuntimeError("index.html inside ZIP contains root-absolute /assets/ paths")

    def normalize_local_ref(base_file, ref):
        ref = ref.strip().split('#', 1)[0].split('?', 1)[0]
        if not ref or ref.startswith(('http://', 'https://', '//', 'data:', 'mailto:', 'javascript:', 'blob:')):
            return None
        if ref.startswith('/'):
            raise RuntimeError(f"Disallowed root-absolute reference '{ref}' inside {base_file}")
        base_dir = posixpath.dirname(base_file)
        resolved = posixpath.normpath(posixpath.join(base_dir, ref))
        if resolved.startswith('../') or resolved == '..':
            raise RuntimeError(f"Path traversal reference '{ref}' inside {base_file}")
        return resolved

    referenced = set()
    # 1. Verify every src / href inside index.html
    for match in re.finditer(r'(?:src|href)=["\\']([^"\\']+)["\\']', html):
        target = normalize_local_ref('index.html', match.group(1))
        if target:
            referenced.add(('index.html', target))

    # 2. Verify every CSS url(...) reference inside bundled CSS files
    for css_name in [n for n in names if n.endswith('.css')]:
        css_text = zf.read(css_name).decode('utf-8', errors='ignore')
        for match in re.finditer(r'url\\(\\s*["\\']?([^)"\\']+)["\\']?\\s*\\)', css_text):
            target = normalize_local_ref(css_name, match.group(1))
            if target:
                referenced.add((css_name, target))

    # 3. Verify every Vite-emitted relative assets/<file>.<ext> AND new URL(..., import.meta.url) reference inside JS bundles
    asset_ext_re = re.compile(
        r'["\\'\x60](\\.?/?assets/[A-Za-z0-9._/-]+\\.(?:js|css|jpg|jpeg|png|webp|svg|woff2?|ttf|mp3|ogg|wav|json|wasm|glb|gltf))["\\'\x60]'
    )
    import_meta_url_re = re.compile(
        r'new\\s+URL\\(\\s*["\\'\x60](\\.?/?[A-Za-z0-9._/-]+\\.(?:js|css|jpg|jpeg|png|webp|svg|woff2?|ttf|mp3|ogg|wav|json|wasm|glb|gltf))["\\'\x60]\\s*,\\s*import\\.meta\\.url\\s*\\)'
    )
    for js_name in [n for n in names if n.endswith('.js')]:
        js_text = zf.read(js_name).decode('utf-8', errors='ignore')
        for match in asset_ext_re.finditer(js_text):
            raw_ref = match.group(1)
            # Vite resolves root-relative assets/... strings from index.html (base "./")
            target = normalize_local_ref('index.html', raw_ref)
            if target:
                referenced.add((js_name, target))
        for match in import_meta_url_re.finditer(js_text):
            raw_ref = match.group(1)
            # new URL("file.jpg", import.meta.url) resolves relative to the JS chunk's directory
            target = normalize_local_ref(js_name, raw_ref)
            if target:
                referenced.add((js_name, target))

    missing = []
    empty = []
    for source_file, target in sorted(referenced):
        if target not in infos:
            missing.append(f"{source_file} -> {target}")
        elif infos[target] <= 0:
            empty.append(f"{source_file} -> {target}")

    if missing:
        raise RuntimeError("Missing referenced asset(s) inside candidate ZIP: " + "; ".join(missing))
    if empty:
        raise RuntimeError("Empty (0-byte) referenced asset(s) inside candidate ZIP: " + "; ".join(empty))

    if not any(t.startswith('assets/') for _, t in referenced):
        raise RuntimeError("index.html inside ZIP does not reference any local ./assets/ files")

    print(json.dumps({
        "entries": names,
        "referencedAssets": sorted({t for _, t in referenced}),
        "zipBytes": len(open(zip_path, "rb").read()),
    }))
`;

  const res = spawnSync('python3', ['-c', pyValidateScript, zipPath], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    throw new Error((res.stderr || res.stdout || 'ZIP validation failed').trim());
  }
  return JSON.parse(res.stdout.trim());
}

/**
 * Validates exact pixel dimensions (not merely byte size) of all 3 required CrazyGames storefront covers.
 */
export function validateCoverDimensions(coverFiles) {
  const verified = [];
  for (const spec of coverFiles) {
    if (!fs.existsSync(spec.path)) {
      throw new Error(`Missing storefront cover: ${spec.path}`);
    }
    const bytes = fs.statSync(spec.path).size;
    if (bytes < 5_000) {
      throw new Error(`Storefront cover file suspiciously small (${bytes} bytes): ${spec.path}`);
    }
    const dims = readImageDimensions(spec.path);
    if (dims.width !== spec.width || dims.height !== spec.height) {
      throw new Error(
        `Cover dimension mismatch for ${path.basename(spec.path)}: expected ${spec.width}x${spec.height}, got ${dims.width}x${dims.height}`,
      );
    }
    verified.push({ path: spec.path, ...dims, bytes });
  }
  return verified;
}

/**
 * Atomically promotes a validated candidate ZIP over `finalZipPath`, preserving the previous
 * known-good ZIP in `backupZipPath`. Never touches `finalZipPath` if validation fails.
 */
export function promoteValidatedPack({
  candidateZipPath,
  finalZipPath,
  backupZipPath,
  coverFiles,
  maxZipBytes = 20 * 1024 * 1024,
}) {
  const zipReport = validateCandidateZip(candidateZipPath, maxZipBytes);
  const coverReport = validateCoverDimensions(coverFiles);

  fs.mkdirSync(path.dirname(finalZipPath), { recursive: true });
  fs.mkdirSync(path.dirname(backupZipPath), { recursive: true });

  if (fs.existsSync(finalZipPath)) {
    fs.copyFileSync(finalZipPath, backupZipPath);
  }
  fs.renameSync(candidateZipPath, finalZipPath);

  return { zipReport, coverReport };
}

function runCli() {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='));
  const launchMode = modeArg?.split('=')[1]?.toLowerCase() === 'full' ? 'full' : 'basic';

  const cleanupCandidates = (candidateCovers = []) => {
    for (const p of [CANDIDATE_ZIP_PATH, ...candidateCovers]) {
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
  };

  const fail = (msg, candidateCovers = []) => {
    cleanupCandidates(candidateCovers);
    console.error(`\n[CrazyGames Pack ERROR] ${msg}`);
    process.exit(1);
  };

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

  fs.mkdirSync(COVERS_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  cleanupCandidates();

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
            if fname.endswith('.map') or fname == '.DS_Store' or fname.endswith('.ts') or fname.endswith('.tsx'):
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

  console.log('3/5 Generating candidate storefront covers (16:9, 2:3, 1:1)...');
  const candidateCovers = [
    {
      finalPath: path.join(COVERS_DIR, 'cover-16x9-1920x1080.jpg'),
      path: path.join(COVERS_DIR, 'cover-16x9-1920x1080.candidate.jpg'),
      width: 1920,
      height: 1080,
      convertArgs: (dest) => [
        LANDSCAPE_SRC, '-resize', '1920x1080^', '-gravity', 'center', '-extent', '1920x1080', '-quality', '92', dest,
      ],
    },
    {
      finalPath: path.join(COVERS_DIR, 'cover-2x3-800x1200.jpg'),
      path: path.join(COVERS_DIR, 'cover-2x3-800x1200.candidate.jpg'),
      width: 800,
      height: 1200,
      convertArgs: (dest) => [
        PORTRAIT_SRC, '-resize', '800x1200^', '-gravity', 'center', '-extent', '800x1200', '-quality', '92', dest,
      ],
    },
    {
      finalPath: path.join(COVERS_DIR, 'cover-1x1-800x800.jpg'),
      path: path.join(COVERS_DIR, 'cover-1x1-800x800.candidate.jpg'),
      width: 800,
      height: 800,
      convertArgs: (dest) => [
        PORTRAIT_SRC, '-resize', '800x800^', '-gravity', 'North', '-extent', '800x800', '-quality', '92', dest,
      ],
    },
  ];

  const candidateCoverPaths = candidateCovers.map((c) => c.path);
  for (const c of candidateCovers) {
    const res = spawnSync('convert', c.convertArgs(c.path), { cwd: ROOT, encoding: 'utf8' });
    if (res.status !== 0) {
      if (fs.existsSync(c.finalPath)) {
        fs.copyFileSync(c.finalPath, c.path);
      } else {
        fail(`ImageMagick convert failed and no existing cover found for ${path.basename(c.finalPath)}`, candidateCoverPaths);
      }
    }
  }

  console.log('4/5 Validating candidate ZIP assets & exact cover image dimensions before promotion...');
  let promotion;
  try {
    promotion = promoteValidatedPack({
      candidateZipPath: CANDIDATE_ZIP_PATH,
      finalZipPath: ZIP_PATH,
      backupZipPath: BACKUP_ZIP_PATH,
      coverFiles: candidateCovers.map((c) => ({ path: c.path, width: c.width, height: c.height })),
    });
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err), candidateCoverPaths);
  }

  // Promote validated candidate covers atomically
  for (const c of candidateCovers) {
    fs.renameSync(c.path, c.finalPath);
  }

  const zipBytes = promotion.zipReport.zipBytes;
  const zipMB = (zipBytes / (1024 * 1024)).toFixed(2);
  const rawMB = (Number(rawBytesStr) / (1024 * 1024)).toFixed(2);
  console.log(
    `    Validated ${fileCountStr} files (${rawMB} MB raw -> ${zipMB} MB ZIP); verified ${promotion.zipReport.referencedAssets.length} referenced assets`,
  );
  for (const cr of promotion.coverReport) {
    console.log(
      `    Verified cover ${path.basename(cr.path).replace('.candidate', '')}: ${cr.width}x${cr.height} (${cr.format}, ${cr.bytes} bytes)`,
    );
  }
  console.log(`    Preserved backup -> ${path.relative(ROOT, BACKUP_ZIP_PATH)}`);
  console.log(`    Promoted validated ZIP -> ${path.relative(ROOT, ZIP_PATH)} (${zipMB} MB)`);

  console.log('5/5 Writing SUBMISSION_GUIDE.md...');
  const submissionGuide = `# MY SUPER MART — CrazyGames Submission Pack

Everything inside \`crazygames-upload-pack/\` is built and verified for the **CrazyGames Developer Portal** (\`https://developer.crazygames.com\`).

## 1. Included Files
- **HTML5 Game Build ZIP**: \`crazygames-upload-pack/my-super-mart-crazygames.zip\` (${zipMB} MB compressed · ${fileCountStr} files · build launch mode: \`${launchMode}\` · \`index.html\` at ZIP root · relative \`./assets/\` paths)
- **Previous Known-Good Backup**: \`crazygames-upload-pack/backup/my-super-mart-crazygames.prev.zip\`
- **Storefront Cover Art (Verified Pixel Dimensions)**:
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
- [x] Single-flight async \`await CrazyGames.SDK.init()\` with late-script recovery, timeout retry, and clean standalone fallback — zero SDK calls before \`init()\` resolves, never caches failed init as successful
- [x] Deduplicated \`loadingStart()\` / \`loadingStop()\` (fired once after Cloud Save hydration & scene readiness)
- [x] Deduplicated, 1000ms-throttle-safe \`gameplayStart()\` / \`gameplayStop()\` synced with Title, Pause, and Ads (does NOT fire on browser tab focus/visibility switches or quick in-game shop drawers per CrazyGames SDK v3 docs)
- [x] \`happytime()\` fired on milestones, world unlocks, A+ Inspections, Rush Hour & rewarded boosts (1.5s anti-spam throttle)
- [x] **Platform Audio Mute Priority**: respects \`SDK.game.settings.muteAudio\`, \`addSettingsChangeListener\`, and \`?muteAudio=true\`
- [x] **Basic Launch (Ads Disabled) Compliance**: default build (\`npm run pack:crazygames\`) sets \`VITE_CRAZYGAMES_LAUNCH_MODE=basic\`, hiding rewarded-ad CTAs from Frame 0 with zero reliance on query parameters and zero unearned rewards
- [x] **Full Launch Monetization Ready**: \`npm run pack:crazygames:full\` sets \`VITE_CRAZYGAMES_LAUNCH_MODE=full\` (or QA with \`?fullLaunch=true\`), showing a UI-blocking ad overlay during requests, pausing/muting during ads, resetting the \`180s\` midgame cooldown after rewarded ads, keeping transient \`unfilled\`/\`adCooldown\` errors retryable, and gracefully hiding ads if platform returns \`adsDisabled\`
- [x] **Authoritative Cloud Save**: CrazyGames \`SDK.data\` is authoritative inside CrazyGames sessions with timestamp-first conflict resolution (newer Cloud Save is never overwritten by an older local snapshot), empty/corrupt save protection, and standalone \`localStorage\` fallback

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
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runCli();
}
