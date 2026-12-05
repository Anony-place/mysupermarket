import * as THREE from 'three';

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
}

interface FlyingArc {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  peakHeight: number;
  t: number;
  duration: number;
  spin: number;
}

const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
const confettiGeo = new THREE.PlaneGeometry(0.2, 0.11);
const arcBoxGeo = new THREE.BoxGeometry(0.34, 0.26, 0.26);
const billGeo = new THREE.BoxGeometry(0.46, 0.12, 0.26);
const steamGeo = new THREE.SphereGeometry(0.24, 8, 6);

const CONFETTI_COLORS = [0xf43f5e, 0xfbbf24, 0x22c55e, 0x38bdf8, 0xa855f7, 0xf97316];

export class VFXManager {
  private readonly scene: THREE.Scene;
  private readonly particles: Particle[] = [];
  private readonly labels: FloatingLabel[] = [];
  private readonly arcs: FlyingArc[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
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
    if (this.arcs.length > 42) return;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.28,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(arcBoxGeo, mat);
    mesh.position.set(fromX, fromY, fromZ);
    this.scene.add(mesh);

    const dist = Math.hypot(toX - fromX, toZ - fromZ);
    this.arcs.push({
      mesh,
      from: new THREE.Vector3(fromX, fromY, fromZ),
      to: new THREE.Vector3(toX, toY, toZ),
      peakHeight: Math.min(3.4, 1.3 + dist * 0.28),
      t: 0,
      duration,
      spin: 9.5,
    });
  }

  /**
   * Magnetic green 3D cash bundle vacuuming straight into the player!
   */
  public spawnFlyingCashArc(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
  ): void {
    if (this.arcs.length > 50) return;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.45,
      roughness: 0.28,
    });
    const mesh = new THREE.Mesh(billGeo, mat);
    mesh.position.set(fromX, fromY, fromZ);
    this.scene.add(mesh);

    this.arcs.push({
      mesh,
      from: new THREE.Vector3(fromX, fromY, fromZ),
      to: new THREE.Vector3(toX, toY, toZ),
      peakHeight: 1.5,
      t: 0,
      duration: 0.26,
      spin: 12,
    });
  }

  /**
   * Warm rising steam puffs above the live Bakery Oven & Espresso Cafe!
   */
  public spawnSteamPuff(x: number, y: number, z: number, colorHex = 0xfff7ed): void {
    if (this.particles.length > 120) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
    });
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

  public spawnBurst(x: number, y: number, z: number, colorHex: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 150) break;
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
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
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 175) break;
      const colorHex = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(confettiGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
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
        (a.mesh.material as THREE.Material).dispose();
        this.arcs.splice(i, 1);
        continue;
      }
      const u = a.t;
      const x = a.from.x + (a.to.x - a.from.x) * u;
      const z = a.from.z + (a.to.z - a.from.z) * u;
      const baseY = a.from.y + (a.to.y - a.from.y) * u;
      const arcOffset = Math.sin(u * Math.PI) * a.peakHeight;
      a.mesh.position.set(x, baseY + arcOffset, z);
      a.mesh.rotation.y += dt * a.spin;
      a.mesh.rotation.x += dt * a.spin * 0.6;
      const s = 0.88 + Math.sin(u * Math.PI) * 0.42;
      a.mesh.scale.setScalar(s);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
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
        l.sprite.material.map?.dispose();
        l.sprite.material.dispose();
        this.labels.splice(i, 1);
        continue;
      }
      const age = l.maxLife - l.life;
      const pop = age < 0.16 ? 0.55 + (age / 0.16) * 0.62 : Math.max(1, 1.17 - (age - 0.16) * 0.7);
      l.sprite.scale.set(l.baseScaleX * pop, l.baseScaleY * pop, 1);
      l.sprite.position.y += l.vy * dt;
      l.sprite.material.opacity = Math.min(1, (l.life / l.maxLife) * 1.5);
    }
  }
}
