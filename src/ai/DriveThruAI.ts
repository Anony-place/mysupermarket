import * as THREE from 'three';
import { SaveState } from '../game/types';
import { MarketWorld } from '../world/MarketWorld';
import { createDriveThruCar } from '../graphics/MarketPropsFactory';
import { getDriveThruOrderPayout, getEffectivePriceMultiplier } from '../systems/marketEconomy';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';

const CAR_COLORS = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x0ea5e9];

interface DriveThruCar {
  id: number;
  mesh: THREE.Group;
  bubble: THREE.Sprite;
  x: number;
  z: number;
  targetZ: number;
  state: 'APPROACHING' | 'WAITING' | 'LEAVING';
  serveProgress: number;
  honked: boolean;
}

/**
 * Animated East Express Drive-Thru Car Queue:
 * Cars roll NORTH from the South Boulevard (z = 21 -> 1.6) along x = 16.6, stop right at the
 * illuminated Pickup Window (z = 1.6), honk playfully, receive a flying grocery bag arc, drop a
 * Giant 3D Cash Tower, then turn EAST along z = 1.6 (completely clear of the NE Luxury Galleria!).
 */
export class DriveThruManager {
  private readonly scene: THREE.Scene;
  private readonly world: MarketWorld;
  private readonly vfx: VFXManager;
  private readonly sound: SoundEngine;

  public readonly cars: DriveThruCar[] = [];
  private nextCarId = 1;
  private spawnTimer = 1.2;

  private readonly laneX = 16.6;
  private readonly windowZ = 1.6;
  private readonly spawnZ = 21.0;
  private readonly exitX = 42.0;

  constructor(scene: THREE.Scene, world: MarketWorld, vfx: VFXManager, sound: SoundEngine) {
    this.scene = scene;
    this.world = world;
    this.vfx = vfx;
    this.sound = sound;
  }

  public getWaitingQueueCount(): number {
    return this.cars.filter((c) => c.state !== 'LEAVING').length;
  }

  public hasCarWaitingAtWindow(): boolean {
    const front = this.getFrontCar();
    return Boolean(front && front.state === 'WAITING');
  }

  public getFrontServeRatio(speedMultiplier: number, hasTurboLane = false): number {
    const front = this.getFrontCar();
    if (!front || front.state !== 'WAITING') return 0;
    const effMult = speedMultiplier * (hasTurboLane ? 1.8 : 1.0);
    const serveDuration = Math.max(0.24, 0.85 / effMult);
    return Math.min(1, Math.max(0.08, front.serveProgress / serveDuration));
  }

  private getFrontCar(): DriveThruCar | null {
    for (const c of this.cars) {
      if (c.state !== 'LEAVING') return c;
    }
    return null;
  }

  private makeCarBubble(text: string, bgHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 84;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 64, 24);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 43);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(2.2, 0.72, 1);
    sprite.position.set(0, 2.55, 0);
    sprite.renderOrder = 25;
    return sprite;
  }

  public spawnInitialCars(): void {
    // Spawn 2 cars right away approaching from South Boulevard!
    this.spawnCar(4.2);
    this.spawnCar(10.6);
  }

  private spawnCar(startZ = this.spawnZ): void {
    const color = CAR_COLORS[this.nextCarId % CAR_COLORS.length];
    const mesh = createDriveThruCar(color);
    mesh.position.set(this.laneX, 0, startZ);
    mesh.rotation.y = Math.PI; // Facing North (-Z) toward Drive-Thru window

    const bubble = this.makeCarBubble('EXPRESS BAG', '#fef3c7');
    bubble.visible = false;
    mesh.add(bubble);

    this.scene.add(mesh);
    this.cars.push({
      id: this.nextCarId++,
      mesh,
      bubble,
      x: this.laneX,
      z: startZ,
      targetZ: this.windowZ,
      state: 'APPROACHING',
      serveProgress: 0,
      honked: false,
    });
  }

  public update(dt: number, save: SaveState, rushActive = false): void {
    if (!save.unlockedZones.includes('drive_thru')) return;
    const hasTurboLane = save.unlockedZones.includes('drivethru_lane2');
    const activeQueue = this.cars.filter((c) => c.state !== 'LEAVING');
    const maxCars = Math.min(
      5,
      (hasTurboLane ? 3 : 2) + Math.floor(save.upgrades.storeMarketing / 2) + (rushActive ? 1 : 0),
    );

    this.spawnTimer -= dt * (rushActive ? 1.75 : 1.0);
    if (this.spawnTimer <= 0 && activeQueue.length < maxCars) {
      const lastCar = activeQueue[activeQueue.length - 1];
      if (!lastCar || lastCar.z < this.spawnZ - 6.0) {
        this.spawnCar();
        const baseInterval = hasTurboLane ? 3.2 : 5.0;
        this.spawnTimer = Math.max(1.5, baseInterval - save.upgrades.storeMarketing * 0.4);
      }
    }

    // Assign sequential target Z slots heading south from windowZ
    let slotIdx = 0;
    for (const car of this.cars) {
      if (car.state !== 'LEAVING') {
        car.targetZ = this.windowZ + slotIdx * 5.6;
        slotIdx++;
      }
    }

    const approachSpeed = (hasTurboLane ? 8.5 : 6.4) * (rushActive ? 1.25 : 1.0);
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      if (car.state === 'APPROACHING') {
        const dz = car.z - car.targetZ;
        if (dz <= 0.12) {
          car.z = car.targetZ;
          if (Math.abs(car.targetZ - this.windowZ) < 0.25) {
            car.state = 'WAITING';
            car.bubble.visible = true;
            if (!car.honked) {
              car.honked = true;
              this.sound.playCarHorn();
            }
          }
        } else {
          car.z -= Math.min(dz, approachSpeed * dt);
        }
        car.mesh.position.set(car.x, 0, car.z);
        car.mesh.rotation.y = Math.PI;
      } else if (car.state === 'WAITING') {
        car.mesh.position.set(car.x, 0, this.windowZ);
        car.mesh.rotation.y = Math.PI;
      } else if (car.state === 'LEAVING') {
        // Turn cleanly right (East, +X) along z = 1.6 — completely south of NE Luxury Galleria!
        const targetRot = Math.PI / 2;
        car.mesh.rotation.y += (targetRot - car.mesh.rotation.y) * Math.min(1, dt * 8);
        car.x += 12.2 * dt;
        car.mesh.position.set(car.x, 0, car.z);
        if (car.x >= this.exitX) {
          this.scene.remove(car.mesh);
          this.cars.splice(i, 1);
        }
      }
    }
  }

  /**
   * Serve the car waiting at the Drive-Thru window!
   * Returns revenue earned when order finishes, or 0 while bagging.
   */
  public processService(
    dt: number,
    speedMultiplier: number,
    save: SaveState,
    fever2x: boolean,
  ): number {
    const front = this.getFrontCar();
    if (!front || front.state !== 'WAITING') return 0;

    const hasTurboLane = save.unlockedZones.includes('drivethru_lane2');
    const effMult = speedMultiplier * (hasTurboLane ? 1.8 : 1.0);
    const serveDuration = Math.max(0.24, 0.85 / effMult);
    front.serveProgress += dt;

    if (front.serveProgress >= serveDuration) {
      const payout = getDriveThruOrderPayout(
        save.level,
        save.upgrades.storeRemodel ?? 0,
        fever2x,
        save.activeWorldId,
        getEffectivePriceMultiplier(save),
        hasTurboLane,
      );

      // Launch flying paper grocery bag arc right out the Drive-Thru window into the car!
      this.vfx.spawnFlyingItemArc(
        this.world.driveThruWindowPos.x,
        1.5,
        this.world.driveThruWindowPos.z,
        this.laneX - 0.8,
        1.3,
        this.windowZ,
        0xd4a373,
        0.34,
      );

      this.world.addCashToDriveThru(payout);
      this.sound.playCash();
      this.vfx.spawnCashSparkle(
        this.world.driveThruCashPos.x,
        0.85,
        this.world.driveThruCashPos.z,
      );
      this.vfx.spawnFloatingText(
        this.world.driveThruWindowPos.x,
        2.6,
        this.world.driveThruWindowPos.z,
        `DRIVE-THRU +$${payout}`,
        '#22c55e',
      );

      front.bubble.visible = false;
      front.state = 'LEAVING';
      return payout;
    }

    return 0;
  }

  public clearAll(): void {
    for (const c of this.cars) {
      this.scene.remove(c.mesh);
    }
    this.cars.length = 0;
  }
}
