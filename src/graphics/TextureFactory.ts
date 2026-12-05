import * as THREE from 'three';
import { DepartmentDef, DepartmentId } from '../game/types';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isDataMap = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isDataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable grayscale bump map for floor tiles & terrazzo grout micro-relief.
 */
export function createFloorBumpTexture(repeatX = 12, repeatY = 10): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let i = 0; i < 240; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#e4e4e4' : '#c4c4c4';
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.strokeStyle = '#555555';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(256, i * step);
    ctx.stroke();
  }
  return finalizeTexture(canvas, repeatX, repeatY, true);
}

/**
 * Tileable grayscale bump map for oak planks and wooden warehouse crates.
 */
export function createWoodBumpTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);
  const planks = 4;
  const h = 256 / planks;
  for (let i = 0; i < planks; i++) {
    for (let g = 0; g < 18; g++) {
      const y = i * h + ((g * 7) % (h - 6)) + 2;
      ctx.fillStyle = g % 2 === 0 ? '#dcdcdc' : '#b2b2b2';
      ctx.fillRect(0, y, 256, 2);
    }
    ctx.fillStyle = '#4a4a4a';
    ctx.fillRect(0, i * h + h - 3, 256, 3);
  }
  return finalizeTexture(canvas, repeatX, repeatY, true);
}

/**
 * Warm flagship terrazzo market floor tiles with clean grout lines and subtle specular variation.
 */
export function createFloorTileTexture(repeatX = 14, repeatY = 12): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#fbf7ef';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const step = 512 / tiles;
  const shades = ['#f6efe2', '#efe5d4', '#f3eadb', '#ece0cd'];

  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      ctx.fillStyle = shades[(x + y) % shades.length];
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(148, 122, 88, 0.18)';
      for (let i = 0; i < 10; i++) {
        const fx = x * step + 10 + ((x * 41 + y * 29 + i * 37) % (step - 20));
        const fy = y * step + 10 + ((x * 19 + y * 53 + i * 23) % (step - 20));
        ctx.fillRect(fx, fy, 4, 3);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(x * step + 6, y * step + 6, step - 12, 4);
    }
  }

  ctx.strokeStyle = '#cabba3';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(512, i * step);
    ctx.stroke();
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Warm terracotta & cream checkerboard mosaic for the West Artisan Bakery & Juice Wing.
 */
export function createBakeryTileTexture(repeatX = 7, repeatY = 10): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const step = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const isWarm = (x + y) % 2 === 0;
      ctx.fillStyle = isWarm ? '#f7e5d0' : '#e6b891';
      ctx.fillRect(x * step, y * step, step, step);
      ctx.strokeStyle = '#d49d75';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * step + 1, y * step + 1, step - 2, step - 2);
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Sunlit limestone cobblestone patio for the South Outdoor Farmers Market & Espresso Cafe Plaza.
 */
export function createCobblestonePatioTexture(repeatX = 12, repeatY = 6): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ddd2bf';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#efe5d5', '#e7dac6', '#f4ece0', '#e3d5be'];
  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c < 5; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      ctx.fillStyle = tones[(r * 3 + c + 5) % tones.length];
      ctx.fillRect(bx + 3, by + 3, 58, rowH - 6);
    }
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Bright clean industrial safety concrete with crisp bay seams for the open North Warehouse.
 */
export function createWarehouseFloorTexture(repeatX = 12, repeatY = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(100,116,139,0.1)' : 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, y, 4, 4);
  }

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Chilled frosty ice-blue diamond-plate floor for the Cold Storage Wing expansion!
 */
export function createColdStorageFloorTexture(repeatX = 6, repeatY = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#dff2fe';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle metallic frost tiles
  ctx.fillStyle = '#cbeafe';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);

  // Diamond-plate industrial tread marks
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 32) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillRect(-7, -2, 14, 4);
      ctx.restore();
    }
  }

  // Crisp frost-blue tile seams
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Sleek obsidian dark-slate cyber-grid floor with cyan/violet tech accents for the Electronics Wing!
 */
export function createElectronicsFloorTexture(repeatX = 6, repeatY = 7): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  // Checkerboard subtle dark slate panels
  ctx.fillStyle = '#243247';
  ctx.fillRect(4, 4, 120, 120);
  ctx.fillRect(132, 132, 120, 120);

  // Crisp glowing cyan grid lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1.5, 1.5, 253, 253);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Circuit corner nodes
  ctx.fillStyle = '#38bdf8';
  for (const [cx, cy] of [
    [128, 128],
    [4, 4],
    [252, 4],
    [4, 252],
    [252, 252],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Surveyed adjacent plot blueprint texture shown BEFORE a player unlocks an expansion plot!
 */
export function createExpansionPlotLotTexture(
  title: string,
  priceText: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 384);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle blueprint survey grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.lineWidth = 2;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 384);
    ctx.stroke();
  }
  for (let y = 32; y < 384; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Bold dashed property boundary
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.setLineDash([28, 16]);
  ctx.strokeRect(14, 14, 484, 356);
  ctx.setLineDash([]);

  // Center stamped blueprint badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(56, 108, 400, 168, 22);
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText('ADJACENT PLOT FOR SALE', 256, 152);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(title.toUpperCase(), 256, 198);

  ctx.fillStyle = '#34d399';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`UNLOCK ${priceText}`, 256, 244);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Crisp asphalt for the East Express Drive-Thru Car Lane & South VIP Boulevard.
 */
export function createAsphaltTexture(repeatX = 12, repeatY = 6): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = (i * 59) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.18)';
    ctx.fillRect(x, y, 3, 3);
  }

  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Striped canvas awning texture for produce stalls, farmers market & patio umbrellas.
 */
export function createAwningStripeTexture(colorHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorHex : '#fffdf8';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(0, 232, 256, 24);
  return finalizeTexture(canvas, 1, 1);
}

/**
 * Velvet crimson red carpet with gold trim for VIP Limousine curb arrivals.
 */
export function createRedCarpetTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, 0, 12, 256);
  ctx.fillRect(234, 0, 12, 256);

  ctx.fillStyle = '#991b1b';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(28, y, 200, 14);
  }
  return finalizeTexture(canvas, 1, 2);
}

/**
 * Warm oak wood paneling for timber beams, trim, and artisan counters.
 */
export function createWoodFloorTexture(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d4a373';
  ctx.fillRect(0, 0, 256, 256);
  const planks = 4;
  const h = 256 / planks;
  const tones = ['#d9a978', '#cf9b69', '#deb182', '#c89362'];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, i * h, 256, h - 2);
    ctx.fillStyle = 'rgba(120, 66, 18, 0.14)';
    ctx.fillRect(0, i * h + h - 2, 256, 2);
  }
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Clean flagship architectural wall panel texture.
 */
export function createWallPanelTexture(repeatX = 8, repeatY = 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#efe9de';
  ctx.fillRect(0, 194, 256, 62);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 188, 256, 8);
  ctx.strokeStyle = '#e5ded0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 188);
  ctx.stroke();
  return finalizeTexture(canvas, repeatX, repeatY);
}

/**
 * Crisp high-contrast store marquee signage (Mega Plaza / Drive-Thru).
 */
export function createStoreSignTexture(
  title: string,
  subtitle = 'FRESH · BAKERY · DRIVE-THRU',
  bgHex = '#0f766e',
  accentHex = '#fbbf24',
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(title, 512, 104);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 32px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(subtitle, 512, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Hanging aisle & wing banner texture.
 */
export function createAisleBannerTexture(
  label: string,
  sublabel: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 146, 512, 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 46px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(label, 256, 76, 468);

  ctx.fillStyle = '#475569';
  ctx.font = '700 22px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(sublabel, 256, 122, 468);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painted architectural floor zone decal so players instantly know every wing & aisle!
 */
export function createFloorZoneLabelTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(768, 192);
  ctx.clearRect(0, 0, 768, 192);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.roundRect(12, 14, 744, 164, 34);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Left accent bar
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(28, 34, 20, 124, 10);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 54px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(title, 72, 76);

  ctx.fillStyle = accentHex;
  ctx.font = '800 28px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(subtitle, 72, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Draws a crisp, unmistakable hand-crafted vector icon for any of the 10 store products!
 */
export function drawProductIcon(
  ctx: CanvasRenderingContext2D,
  deptId: DepartmentId,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (deptId) {
    case 'grocery': {
      // Crisp red apple with green leaf & glossy highlight
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-r * 0.14, r * 0.08, r * 0.56, 0, Math.PI * 2);
      ctx.arc(r * 0.14, r * 0.08, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Stem
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.lineTo(r * 0.08, -r * 0.72);
      ctx.stroke();
      // Leaf
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(r * 0.28, -r * 0.56, r * 0.24, r * 0.12, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Specular gleam
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.08, r * 0.12, r * 0.22, 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'beverages': {
      // Fizzy orange soda bottle / can with white cap & wave stripe
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.38, -r * 0.54, r * 0.76, r * 1.18, 12);
      ctx.fill();
      ctx.stroke();
      // Metallic top rim
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-r * 0.32, -r * 0.64, r * 0.64, r * 0.16);
      ctx.strokeRect(-r * 0.32, -r * 0.64, r * 0.64, r * 0.16);
      // Fizzy cream stripe
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-r * 0.36, -r * 0.12, r * 0.72, r * 0.3);
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(0, r * 0.03, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'dairy': {
      // Classic blue & white organic milk carton
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.28);
      ctx.lineTo(0, -r * 0.68);
      ctx.lineTo(r * 0.42, -r * 0.28);
      ctx.lineTo(r * 0.42, r * 0.64);
      ctx.lineTo(-r * 0.42, r * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Blue milk band
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-r * 0.39, -r * 0.05, r * 0.78, r * 0.42);
      // Milk drop
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, r * 0.16, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'snacks': {
      // Crisp gold potato chip bag with red stripe
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.46, -r * 0.62, r * 0.92, r * 1.24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-r * 0.44, -r * 0.16, r * 0.88, r * 0.36);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.02, r * 0.26, r * 0.14, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'frozen': {
      // Frosty turquoise ice cream scoop cone
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, 0);
      ctx.lineTo(r * 0.36, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'household': {
      // Teal detergent jug with yellow cap & sparkle
      ctx.fillStyle = '#0f766e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.42, -r * 0.38, r * 0.84, r * 1.02, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-r * 0.18, -r * 0.64, r * 0.36, r * 0.26);
      ctx.strokeRect(-r * 0.18, -r * 0.64, r * 0.36, r * 0.26);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'electronics': {
      // Purple wireless smart headphones
      ctx.strokeStyle = '#7c3aed';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, r * 0.05, r * 0.5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.64, -r * 0.04, r * 0.28, r * 0.54, 10);
      ctx.roundRect(r * 0.36, -r * 0.04, r * 0.28, r * 0.54, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(-r * 0.56, r * 0.08, r * 0.12, r * 0.28);
      ctx.fillRect(r * 0.44, r * 0.08, r * 0.12, r * 0.28);
      break;
    }
    case 'croissant': {
      // Golden flaky croissant crescent
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.06, r * 0.62, r * 0.36, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.24);
      ctx.lineTo(-r * 0.14, r * 0.36);
      ctx.moveTo(r * 0.22, -r * 0.26);
      ctx.lineTo(r * 0.14, r * 0.34);
      ctx.stroke();
      break;
    }
    case 'smoothie': {
      // Berry pink smoothie cup with dome lid & green straw
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(r * 0.06, -r * 0.35);
      ctx.lineTo(r * 0.22, -r * 0.78);
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.18);
      ctx.lineTo(r * 0.38, -r * 0.18);
      ctx.lineTo(r * 0.26, r * 0.66);
      ctx.lineTo(-r * 0.26, r * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fce7f3';
      ctx.beginPath();
      ctx.arc(0, -r * 0.18, r * 0.38, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'espresso': {
      // Warm ceramic espresso cup with rising steam
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.42, -r * 0.18, r * 0.72, r * 0.72, 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.34, r * 0.14, r * 0.2, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.38, r * 0.04, r * 0.64, r * 0.26);
      // Steam lines
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, -r * 0.32);
      ctx.lineTo(-r * 0.16, -r * 0.62);
      ctx.moveTo(r * 0.08, -r * 0.36);
      ctx.lineTo(r * 0.08, -r * 0.66);
      ctx.stroke();
      break;
    }
    case 'pizza': {
      // Melty golden pepperoni pizza slice
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.66);
      ctx.lineTo(-r * 0.56, -r * 0.42);
      ctx.quadraticCurveTo(0, -r * 0.68, r * 0.56, -r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.56);
      ctx.lineTo(-r * 0.46, -r * 0.24);
      ctx.lineTo(r * 0.46, -r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      for (const [px, py] of [[-0.16, -0.05], [0.16, -0.02], [0, 0.22]]) {
        ctx.beginPath();
        ctx.arc(px * r, py * r, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sushi': {
      // Maki sushi roll with nori wrap & salmon center
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(-r * 0.08, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(r * 0.16, r * 0.06, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'flowers': {
      // Vibrant rose & daisy bouquet
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.68);
      ctx.lineTo(0, -r * 0.1);
      ctx.stroke();
      const petals = ['#f43f5e', '#facc15', '#ec4899', '#a855f7', '#fb7185'];
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.fillStyle = petals[i];
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * r * 0.28, -r * 0.14 + Math.sin(ang) * r * 0.28, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -r * 0.14, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'toys': {
      // Cute golden teddy bear / plushie head
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      for (const ex of [-0.42, 0.42]) {
        ctx.beginPath();
        ctx.arc(ex * r, -r * 0.36, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, r * 0.04, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.26, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.05, r * 0.06, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.05, r * 0.06, 0, Math.PI * 2);
      ctx.arc(0, r * 0.14, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'donuts': {
      // Pink glazed frosted donut with colorful sprinkles
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      for (const [sx, sy] of [[-0.32, -0.18], [0.28, -0.24], [0.3, 0.2], [-0.26, 0.28]]) {
        ctx.fillRect(sx * r, sy * r, r * 0.12, r * 0.06);
      }
      break;
    }
    case 'burgers': {
      // Juicy stacked double cheeseburger
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.56, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-r * 0.56, -r * 0.08, r * 1.12, r * 0.14);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.54, r * 0.06, r * 1.08, r * 0.22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-r * 0.5, r * 0.04, r * 1.0, r * 0.08);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(-r * 0.54, r * 0.28, r * 1.08, r * 0.24, 8);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'gelato': {
      // Triple-scoop pastel gelato waffle cone
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, 0.02 * r);
      ctx.lineTo(r * 0.36, 0.02 * r);
      ctx.lineTo(0, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.12, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(r * 0.18, -r * 0.12, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -r * 0.38, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'jewelry': {
      // Sparkling gold diamond ring
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.34, -r * 0.36);
      ctx.lineTo(0, -r * 0.14);
      ctx.lineTo(-r * 0.34, -r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sneakers': {
      // Bold red & white hype high-top sneaker
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.32);
      ctx.lineTo(-r * 0.56, -r * 0.44);
      ctx.lineTo(-r * 0.08, -r * 0.44);
      ctx.lineTo(r * 0.14, -r * 0.02);
      ctx.lineTo(r * 0.62, r * 0.06);
      ctx.lineTo(r * 0.62, r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r * 0.58, r * 0.28, r * 1.22, r * 0.18);
      ctx.strokeRect(-r * 0.58, r * 0.28, r * 1.22, r * 0.18);
      break;
    }
    case 'perfume': {
      // Crystal amethyst luxury perfume flacon with gold atomizer
      ctx.fillStyle = '#c084fc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.44, -r * 0.22, r * 0.88, r * 0.82, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-r * 0.18, -r * 0.52, r * 0.36, r * 0.3);
      ctx.strokeRect(-r * 0.18, -r * 0.52, r * 0.36, r * 0.3);
      ctx.fillStyle = '#faf5ff';
      ctx.fillRect(-r * 0.24, r * 0.02, r * 0.48, r * 0.34);
      break;
    }
  }
  ctx.restore();
}

/**
 * Camera-facing diegetic floating shelf badge:
 * Product icon + name + retail price + live stock bar + RESTOCK alert!
 */
export function createShelfSignSpriteTexture(
  dept: DepartmentDef,
  stock: number,
  capacity: number,
  retailPrice: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 152);
  ctx.clearRect(0, 0, 384, 152);

  const isEmpty = stock <= 0;
  const isLow = stock <= 2;
  const ratio = Math.max(0, Math.min(1, stock / Math.max(1, capacity)));

  // Card backing
  ctx.fillStyle = isEmpty ? '#fef2f2' : '#ffffff';
  ctx.beginPath();
  ctx.roundRect(8, 8, 368, 136, 28);
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = isEmpty ? '#ef4444' : '#0f172a';
  ctx.stroke();

  // Left circular icon medallion
  ctx.fillStyle = `${dept.accentHex}22`;
  ctx.beginPath();
  ctx.arc(68, 76, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = dept.accentHex;
  ctx.stroke();

  drawProductIcon(ctx, dept.id, 68, 76, 34);

  // Right text: Product Name + Price
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 30px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(dept.shortLabel, 130, 44);

  // Price tag pill on top-right
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(284, 24, 74, 38, 12);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.textAlign = 'center';
  ctx.font = '900 24px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(`$${retailPrice}`, 321, 44);

  // Subtitle: Exact Product Name
  ctx.textAlign = 'left';
  ctx.fillStyle = isEmpty ? '#dc2626' : '#475569';
  ctx.font = '800 20px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(isEmpty ? 'EMPTY! RESTOCK!' : dept.productName, 130, 78);

  // Live stock progress bar
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(130, 100, 162, 24, 12);
  ctx.fill();

  if (ratio > 0) {
    ctx.fillStyle = isLow ? '#f59e0b' : '#22c55e';
    ctx.beginPath();
    ctx.roundRect(130, 100, Math.max(20, 162 * ratio), 24, 12);
    ctx.fill();
  }

  // Exact count text right of bar
  ctx.textAlign = 'right';
  ctx.fillStyle = isEmpty ? '#dc2626' : '#0f172a';
  ctx.font = '900 24px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(`${stock}/${capacity}`, 358, 113);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Camera-facing diegetic Warehouse Bay badge:
 * Product icon + name + stock count + PICK UP / ORDER IN OFFICE prompt!
 */
export function createWarehouseBayBadgeTexture(
  dept: DepartmentDef,
  count: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 152);
  ctx.clearRect(0, 0, 384, 152);

  const isEmpty = count <= 0;

  ctx.fillStyle = isEmpty ? '#dc2626' : '#0f172a';
  ctx.beginPath();
  ctx.roundRect(8, 8, 368, 136, 28);
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = isEmpty ? '#fef08a' : dept.accentHex;
  ctx.stroke();

  // Icon medallion
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(68, 76, 48, 0, Math.PI * 2);
  ctx.fill();
  drawProductIcon(ctx, dept.id, 68, 76, 34);

  // Product title + count
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(dept.productName.toUpperCase(), 130, 44);

  ctx.fillStyle = isEmpty ? '#fef08a' : '#4ade80';
  ctx.font = '900 32px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(isEmpty ? 'OUT OF STOCK' : `${count} CRATES`, 130, 84);

  ctx.fillStyle = isEmpty ? '#ffffff' : '#cbd5e1';
  ctx.font = '800 18px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(isEmpty ? 'ORDER IN OFFICE →' : 'STEP HERE TO PICK UP', 130, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Camera-facing diegetic Artisan Station badge (Bakery Oven, Juice Press, Espresso Bar).
 */
export function createStationBadgeTexture(
  dept: DepartmentDef,
  inputQueue: number,
  inputShortLabel: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 144);
  ctx.clearRect(0, 0, 384, 144);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(8, 8, 368, 128, 26);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = dept.accentHex;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(66, 72, 44, 0, Math.PI * 2);
  ctx.fill();
  drawProductIcon(ctx, dept.id, 66, 72, 31);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(dept.name.toUpperCase(), 122, 48, 236);

  ctx.fillStyle = inputQueue > 0 ? '#fbbf24' : '#f87171';
  ctx.font = '900 20px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(
    inputQueue > 0 ? `CRAFTING · ${inputQueue} QUEUED` : `LOAD ${inputShortLabel} HERE`,
    122,
    92,
    236,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Walk-on floor unlock pad canvas texture with live progress fill & price tag.
 */
export function createPadTexture(
  title: string,
  sublabel: string,
  costText: string,
  accentHex: string,
  progress = 0,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 320);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 292, 34);
  ctx.fill();

  if (progress > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 292, 34);
    ctx.clip();
    ctx.fillStyle = `${accentHex}38`;
    ctx.fillRect(14, 14, 484 * Math.min(1, progress), 292);
    ctx.restore();
  }

  ctx.lineWidth = 14;
  ctx.strokeStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(18, 18, 476, 284, 32);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(title, 256, 90);

  ctx.fillStyle = '#475569';
  ctx.font = '700 24px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(sublabel, 256, 146);

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(104, 188, 304, 84, 24);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(costText, 256, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Physical walk-up booth mat texture (e.g. UPGRADES, HR DESK, DRIVE-THRU WINDOW).
 */
export function createBoothMatTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 280);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, 256, 28);
  ctx.fill();

  ctx.lineWidth = 12;
  ctx.strokeStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(16, 16, 480, 248, 26);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(title, 256, 108);

  ctx.fillStyle = accentHex;
  ctx.font = '800 28px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
