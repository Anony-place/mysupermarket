import * as THREE from 'three';
import { ComicIconType } from '../systems/shopperEmotes';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  spinX: number;
  spinY: number;
  flutter?: boolean;
}

interface FloatingLabel {
  sprite: THREE.Sprite;
  vy: number;
  life: number;
  maxLife: number;
  baseScaleX: number;
  baseScaleY: number;
  sharedTexture?: boolean;
  swayPhase?: number;
}

interface FlyingArc {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  peakHeight: number;
  sideOffsetX: number;
  sideOffsetZ: number;
  t: number;
  duration: number;
  spin: number;
}

const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const confettiGeo = new THREE.PlaneGeometry(0.2, 0.11);
const arcBoxGeo = new THREE.BoxGeometry(0.34, 0.26, 0.26);
const billGeo = new THREE.BoxGeometry(0.46, 0.12, 0.26);
const steamGeo = new THREE.SphereGeometry(0.24, 8, 6);
const dustPuffGeo = new THREE.SphereGeometry(0.15, 7, 5);
const windStreakGeo = new THREE.BoxGeometry(0.075, 0.055, 0.78);

const CONFETTI_COLORS = [0xf43f5e, 0xfbbf24, 0x22c55e, 0x38bdf8, 0xa855f7, 0xf97316];

export class VFXManager {
  private readonly scene: THREE.Scene;
  private readonly particles: Particle[] = [];
  private readonly labels: FloatingLabel[] = [];
  private readonly arcs: FlyingArc[] = [];
  private readonly comicIconTextures = new Map<ComicIconType, THREE.CanvasTexture>();
  private readonly sharedBasicMats = new Map<string, THREE.MeshBasicMaterial>();
  private readonly sharedStdMats = new Map<number, THREE.MeshStandardMaterial>();
  private qualityScale = 1.0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public setQualityScale(scale: number): void {
    this.qualityScale = Math.max(0.4, Math.min(1.0, scale));
  }

  public getActiveStats(): { particles: number; labels: number; arcs: number } {
    return {
      particles: this.particles.length,
      labels: this.labels.length,
      arcs: this.arcs.length,
    };
  }

  private getBasicMat(
    colorHex: number,
    opacity = 1,
    doubleSide = false,
    depthWrite = true,
  ): THREE.MeshBasicMaterial {
    const key = `${colorHex}|${opacity.toFixed(2)}|${doubleSide ? 1 : 0}|${depthWrite ? 1 : 0}`;
    let mat = this.sharedBasicMats.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: opacity < 1,
        opacity,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        depthWrite,
      });
      this.sharedBasicMats.set(key, mat);
    }
    return mat;
  }

  private getStdMat(colorHex: number): THREE.MeshStandardMaterial {
    let mat = this.sharedStdMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.32,
        roughness: 0.34,
      });
      this.sharedStdMats.set(colorHex, mat);
    }
    return mat;
  }

  private getComicIconTexture(type: ComicIconType): THREE.CanvasTexture {
    const existing = this.comicIconTextures.get(type);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (type === 'heart') {
      ctx.beginPath();
      ctx.moveTo(64, 102);
      ctx.bezierCurveTo(20, 74, 16, 36, 40, 26);
      ctx.bezierCurveTo(54, 20, 64, 34, 64, 42);
      ctx.bezierCurveTo(64, 34, 74, 20, 88, 26);
      ctx.bezierCurveTo(112, 36, 108, 74, 64, 102);
      ctx.closePath();
      ctx.fillStyle = '#fb7185';
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.fillStyle = '#fff1f2';
      ctx.beginPath();
      ctx.arc(43, 44, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 48 : 22;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = 64 + Math.cos(a) * r;
        const py = 64 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    } else if (type === 'anger_vein') {
      // Classic cartoon 4-corner comic rage vein!
      const drawCorner = (sx: number, sy: number) => {
        ctx.beginPath();
        ctx.moveTo(64 + sx * 12, 64 + sy * 44);
        ctx.quadraticCurveTo(64 + sx * 14, 64 + sy * 14, 64 + sx * 44, 64 + sy * 12);
        ctx.stroke();
      };
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#0f172a';
      drawCorner(-1, -1);
      drawCorner(1, -1);
      drawCorner(-1, 1);
      drawCorner(1, 1);
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#ef4444';
      drawCorner(-1, -1);
      drawCorner(1, -1);
      drawCorner(-1, 1);
      drawCorner(1, 1);
    } else if (type === 'sweat') {
      ctx.beginPath();
      ctx.moveTo(64, 18);
      ctx.bezierCurveTo(96, 56, 98, 96, 64, 108);
      ctx.bezierCurveTo(30, 96, 32, 56, 64, 18);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(52, 72, 7, 14, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // music_note
      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = '#38bdf8';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(48, 86);
      ctx.lineTo(48, 30);
      ctx.lineTo(96, 20);
      ctx.lineTo(96, 74);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(38, 88, 16, 12, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(86, 78, 16, 12, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.comicIconTextures.set(type, tex);
    return tex;
  }

  /**
   * Spawns a pre-cached bouncy comic emote icon (heart, star, anger_vein, sweat, music_note)!
   */
  public spawnComicIcon(x: number, y: number, z: number, type: ComicIconType): void {
    if (this.labels.length > 38) return;
    const tex = this.getComicIconTexture(type);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x + (Math.random() - 0.5) * 0.45, y, z + (Math.random() - 0.5) * 0.3);
    const baseScale = type === 'anger_vein' ? 0.84 : 0.76;
    sprite.scale.set(baseScale * 0.4, baseScale * 0.4, 1);
    sprite.renderOrder = 36;
    this.scene.add(sprite);

    this.labels.push({
      sprite,
      vy: type === 'anger_vein' ? 0.95 : 1.45,
      life: 0.95,
      maxLife: 0.95,
      baseScaleX: baseScale,
      baseScaleY: baseScale,
      sharedTexture: true,
      swayPhase: Math.random() * Math.PI * 2,
    });
  }

  /**
   * Parabolic flying 3D item arc (shelf -> shopper, warehouse -> player, Drive-Thru bag -> car)!
   */
  public spawnFlyingItemArc(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex: number,
    duration = 0.34,
  ): void {
    if (this.arcs.length > Math.round(42 * this.qualityScale)) return;
    const mat = this.getStdMat(colorHex);
    const mesh = new THREE.Mesh(arcBoxGeo, mat);
    mesh.position.set(fromX, fromY, fromZ);
    this.scene.add(mesh);

    const dist = Math.hypot(toX - fromX, toZ - fromZ);
    const dirX = dist > 0.01 ? (toX - fromX) / dist : 1;
    const dirZ = dist > 0.01 ? (toZ - fromZ) / dist : 0;
    const sway = (Math.random() - 0.5) * Math.min(1.6, 0.55 + dist * 0.22);
    this.arcs.push({
      mesh,
      from: new THREE.Vector3(fromX, fromY, fromZ),
      to: new THREE.Vector3(toX, toY, toZ),
      peakHeight: Math.min(3.5, 1.35 + dist * 0.3),
      sideOffsetX: -dirZ * sway,
      sideOffsetZ: dirX * sway,
      t: 0,
      duration,
      spin: 10.5,
    });
  }

  /**
   * Magnetic green 3D cash bundle vacuuming in a curved fountain arc!
   */
  public spawnFlyingCashArc(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
  ): void {
    if (this.arcs.length > Math.round(56 * this.qualityScale)) return;
    const mat = this.getStdMat(0x22c55e);
    const mesh = new THREE.Mesh(billGeo, mat);
    mesh.position.set(fromX, fromY, fromZ);
    this.scene.add(mesh);

    const dist = Math.hypot(toX - fromX, toZ - fromZ);
    const dirX = dist > 0.01 ? (toX - fromX) / dist : 1;
    const dirZ = dist > 0.01 ? (toZ - fromZ) / dist : 0;
    const sway = (Math.random() - 0.5) * Math.min(2.0, 0.8 + dist * 0.28);
    this.arcs.push({
      mesh,
      from: new THREE.Vector3(fromX, fromY, fromZ),
      to: new THREE.Vector3(toX, toY, toZ),
      peakHeight: Math.min(2.6, 1.35 + dist * 0.22),
      sideOffsetX: -dirZ * sway,
      sideOffsetZ: dirX * sway,
      t: 0,
      duration: 0.26 + Math.random() * 0.08,
      spin: 13.5,
    });
  }

  /**
   * Warm rising steam puffs above the live Bakery Oven & Espresso Cafe!
   */
  public spawnSteamPuff(x: number, y: number, z: number, colorHex = 0xfff7ed): void {
    if (this.particles.length > Math.round(120 * this.qualityScale)) return;
    const mat = this.getBasicMat(colorHex, 0.65, false, false);
    const mesh = new THREE.Mesh(steamGeo, mat);
    mesh.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
    this.scene.add(mesh);

    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 1.45 + Math.random() * 0.75,
      vz: (Math.random() - 0.5) * 0.4,
      life: 0.9,
      maxLife: 0.9,
      gravity: -0.4,
      spinX: 1,
      spinY: 1,
    });
  }

  /**
   * Soft cream footstep dust puffs synced to player running stride & sharp turns!
   */
  public spawnFootstepDust(x: number, z: number, count = 1, colorHex = 0xfef3c7): void {
    const cap = Math.round(145 * this.qualityScale);
    const mat = this.getBasicMat(colorHex, 0.62, false, false);
    for (let i = 0; i < count; i++) {
      if (this.particles.length > cap) break;
      const mesh = new THREE.Mesh(dustPuffGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.28,
        0.12 + Math.random() * 0.06,
        z + (Math.random() - 0.5) * 0.28,
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.15,
        vy: 0.55 + Math.random() * 0.45,
        vz: (Math.random() - 0.5) * 1.15,
        life: 0.34 + Math.random() * 0.12,
        maxLife: 0.46,
        gravity: 0.4,
        spinX: 2.2,
        spinY: 2.2,
      });
    }
  }

  /**
   * Sleek oriented wind-streak speed ribbon trailing behind player during Turbo Dash & Rush Hour!
   */
  public spawnDashWindTrail(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    colorHex = 0xe0f2fe,
  ): void {
    if (this.particles.length > Math.round(155 * this.qualityScale)) return;
    const mat = this.getBasicMat(colorHex, 0.72, false, false);
    const mesh = new THREE.Mesh(windStreakGeo, mat);
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const perpX = -nz;
    const perpZ = nx;
    const side = (Math.random() - 0.5) * 0.78;
    mesh.position.set(
      x - nx * 0.55 + perpX * side,
      y + 0.35 + Math.random() * 0.75,
      z - nz * 0.55 + perpZ * side,
    );
    mesh.rotation.y = Math.atan2(nx, nz);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: -nx * 2.4,
      vy: 0.15,
      vz: -nz * 2.4,
      life: 0.24,
      maxLife: 0.24,
      gravity: 0,
      spinX: 0,
      spinY: 0,
    });
  }

  /**
   * Tiny rising lime stink wisp above dropped floor litter so it's playful & easy to spot.
   */
  public spawnStinkWisp(x: number, z: number): void {
    if (this.particles.length > Math.round(130 * this.qualityScale)) return;
    const mat = this.getBasicMat(0xa3e635, 0.52, false, false);
    const mesh = new THREE.Mesh(dustPuffGeo, mat);
    mesh.scale.setScalar(0.65);
    mesh.position.set(x + (Math.random() - 0.5) * 0.22, 0.28, z + (Math.random() - 0.5) * 0.22);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.25,
      vy: 0.95 + Math.random() * 0.35,
      vz: (Math.random() - 0.5) * 0.25,
      life: 0.65,
      maxLife: 0.65,
      gravity: -0.2,
      spinX: 1.5,
      spinY: 2.0,
    });
  }

  public spawnBurst(x: number, y: number, z: number, colorHex: number, count = 12): void {
    const cap = Math.round(150 * this.qualityScale);
    const scaledCount = Math.max(4, Math.round(count * this.qualityScale));
    const mat = this.getStdMat(colorHex);
    for (let i = 0; i < scaledCount; i++) {
      if (this.particles.length > cap) break;
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / scaledCount + Math.random() * 0.4;
      const speed = 1.8 + Math.random() * 3.1;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 2.9 + Math.random() * 3.2,
        vz: Math.sin(angle) * speed,
        life: 0.58 + Math.random() * 0.28,
        maxLife: 0.85,
        gravity: 11,
        spinX: 5,
        spinY: 4,
      });
    }
  }

  /**
   * Multi-color fluttering arcade confetti explosion on unlocks, quests, level-ups & VIP sales!
   */
  public spawnConfettiBurst(x: number, y: number, z: number, count = 24): void {
    const cap = Math.round(175 * this.qualityScale);
    const scaledCount = Math.max(8, Math.round(count * this.qualityScale));
    for (let i = 0; i < scaledCount; i++) {
      if (this.particles.length > cap) break;
      const colorHex = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const mat = this.getBasicMat(colorHex, 1, true, true);
      const mesh = new THREE.Mesh(confettiGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / scaledCount + Math.random() * 0.5;
      const speed = 1.6 + Math.random() * 3.4;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 3.8 + Math.random() * 3.2,
        vz: Math.sin(angle) * speed,
        life: 1.05 + Math.random() * 0.45,
        maxLife: 1.45,
        gravity: 5.5,
        spinX: 9 + Math.random() * 6,
        spinY: 7 + Math.random() * 6,
        flutter: true,
      });
    }
  }

  public spawnTackleBurst(x: number, y: number, z: number): void {
    this.spawnBurst(x, y, z, 0xfbbf24, 14);
    this.spawnConfettiBurst(x, y + 0.5, z, 18);
  }

  public spawnCashSparkle(x: number, y: number, z: number): void {
    this.spawnBurst(x, y, z, 0x22c55e, 10);
    this.spawnBurst(x, y + 0.2, z, 0xfbbf24, 6);
  }

  public spawnUnlockCelebration(x: number, y: number, z: number, accentHex: number): void {
    this.spawnBurst(x, y + 0.6, z, accentHex, 14);
    this.spawnConfettiBurst(x, y + 0.9, z, 28);
  }

  public spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    color = '#22c55e',
  ): void {
    if (this.labels.length > 30) return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 104;
    const ctx = canvas.getContext('2d')!;

    ctx.font = '900 44px Outfit, Plus Jakarta Sans, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeText(text, 256, 52);
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 52);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    const baseScaleX = 3.45;
    const baseScaleY = 0.74;
    sprite.scale.set(baseScaleX * 0.55, baseScaleY * 0.55, 1);
    sprite.renderOrder = 35;
    this.scene.add(sprite);

    this.labels.push({
      sprite,
      vy: 1.85,
      life: 1.2,
      maxLife: 1.2,
      baseScaleX,
      baseScaleY,
    });
  }

  public update(dt: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.t += dt / a.duration;
      if (a.t >= 1) {
        this.scene.remove(a.mesh);
        this.arcs.splice(i, 1);
        continue;
      }
      const u = a.t;
      const arch = Math.sin(u * Math.PI);
      const x = a.from.x + (a.to.x - a.from.x) * u + a.sideOffsetX * arch;
      const z = a.from.z + (a.to.z - a.from.z) * u + a.sideOffsetZ * arch;
      const baseY = a.from.y + (a.to.y - a.from.y) * u;
      const arcOffset = arch * a.peakHeight;
      a.mesh.position.set(x, baseY + arcOffset, z);
      a.mesh.rotation.y += dt * a.spin;
      a.mesh.rotation.x += dt * a.spin * 0.6;
      const s = 0.85 + arch * 0.48;
      a.mesh.scale.setScalar(s);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      if (p.flutter) {
        p.vx *= 1 - Math.min(1, dt * 1.8);
        p.vz *= 1 - Math.min(1, dt * 1.8);
        if (p.vy < -1.4) p.vy = -1.4;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * p.spinX;
      p.mesh.rotation.y += dt * p.spinY;
      const s = Math.max(0.01, Math.min(1, (p.life / p.maxLife) * 1.4));
      p.mesh.scale.setScalar(s);
    }

    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.scene.remove(l.sprite);
        if (!l.sharedTexture) {
          l.sprite.material.map?.dispose();
        }
        l.sprite.material.dispose();
        this.labels.splice(i, 1);
        continue;
      }
      const age = l.maxLife - l.life;
      const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.65 : Math.max(1, 1.2 - (age - 0.16) * 0.72);
      l.sprite.scale.set(l.baseScaleX * pop, l.baseScaleY * pop, 1);
      l.sprite.position.y += l.vy * dt;
      if (l.swayPhase !== undefined) {
        l.sprite.position.x += Math.sin(age * 9 + l.swayPhase) * dt * 0.55;
      }
      l.sprite.material.opacity = Math.min(1, (l.life / l.maxLife) * 1.5);
    }
  }

  public dispose(): void {
    for (const a of this.arcs) this.scene.remove(a.mesh);
    this.arcs.length = 0;
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles.length = 0;
    for (const l of this.labels) {
      this.scene.remove(l.sprite);
      if (!l.sharedTexture) l.sprite.material.map?.dispose();
      l.sprite.material.dispose();
    }
    this.labels.length = 0;
    for (const tex of this.comicIconTextures.values()) tex.dispose();
    this.comicIconTextures.clear();
    for (const mat of this.sharedBasicMats.values()) mat.dispose();
    this.sharedBasicMats.clear();
    for (const mat of this.sharedStdMats.values()) mat.dispose();
    this.sharedStdMats.clear();
  }
}
