import * as THREE from 'three';
import { DepartmentId, SaveState } from '../game/types';
import { CharacterRig } from '../entities/CharacterRig';
import { MarketWorld } from '../world/MarketWorld';
import { DEPARTMENT_DEFS, getDepartmentDef, getThiefBounty } from '../systems/marketEconomy';
import { Waypoint2D, buildMarketPath } from '../systems/navigation';
import { createProductMesh, createVipLimousine } from '../graphics/MarketPropsFactory';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';

export interface ActiveThief {
  rig: CharacterRig;
  state: 'SNEAKING' | 'FLEEING';
  targetDept: DepartmentId;
  stolenDept: DepartmentId | null;
  path: Waypoint2D[];
  speed: number;
}

interface VipLimoState {
  active: boolean;
  mesh: THREE.Group;
  x: number;
  phase: 'ARRIVING' | 'DROPPING' | 'DEPARTING';
  waitTimer: number;
}

export interface WorldEventsCallbacks {
  onThiefSpawned: () => void;
  onThiefTackled: (bounty: number, returnedDept: DepartmentId | null) => void;
  onThiefEscaped: () => void;
  onVipLimoArrived: () => void;
}

/**
 * High-Dopamine Arcade World Events:
 * 1. Shoplifter Bandit Chases (striped burglar steals stock & bolts for exit -> tackle for $75+ bounty!)
 * 2. Golden VIP Limousine Arrivals (glides along South Boulevard to Red Carpet -> spawns 3x Spend VIP!)
 */
export class WorldEventsManager {
  private readonly scene: THREE.Scene;
  private readonly world: MarketWorld;
  private readonly vfx: VFXManager;
  private readonly sound: SoundEngine;

  public activeThief: ActiveThief | null = null;
  private thiefCooldown = 26;

  private vipLimo: VipLimoState;
  private limoCooldown = 34;

  constructor(scene: THREE.Scene, world: MarketWorld, vfx: VFXManager, sound: SoundEngine) {
    this.scene = scene;
    this.world = world;
    this.vfx = vfx;
    this.sound = sound;

    const limoMesh = createVipLimousine();
    limoMesh.visible = false;
    limoMesh.position.set(-34, 0, 22.4);
    this.scene.add(limoMesh);

    this.vipLimo = {
      active: false,
      mesh: limoMesh,
      x: -34,
      phase: 'ARRIVING',
      waitTimer: 0,
    };
  }

  public isLimoActive(): boolean {
    return this.vipLimo.active;
  }

  public triggerShoplifterNow(save: SaveState, callbacks: WorldEventsCallbacks): boolean {
    if (this.activeThief) return false;
    const stockedDepts = DEPARTMENT_DEFS.filter(
      (d) => save.unlockedZones.includes(d.zoneId) && (save.shelfStock[d.id] ?? 0) > 0,
    );
    if (stockedDepts.length === 0) return false;

    const target = stockedDepts[Math.floor(Math.random() * stockedDepts.length)];
    const rig = new CharacterRig({
      shirtColor: 0x0f172a,
      pantsColor: 0x1e293b,
      hatStyle: 'bandit',
      isBandit: true,
      scale: 1.0,
    });
    rig.group.position.set(-1.8, 0, 12.0);
    rig.setBubble('! THIEF', '#ef4444', '#ffffff');
    this.scene.add(rig.group);

    this.activeThief = {
      rig,
      state: 'SNEAKING',
      targetDept: target.id,
      stolenDept: null,
      path: buildMarketPath(-1.8, 12.0, target.shopperStandX, target.shopperStandZ),
      speed: 4.5,
    };

    this.sound.playThiefAlarm();
    this.vfx.spawnFloatingText(-1.8, 2.5, 10.2, 'SHOPLIFTER!', '#ef4444');
    callbacks.onThiefSpawned();
    return true;
  }

  public triggerVipLimoNow(): boolean {
    if (this.vipLimo.active) return false;
    this.vipLimo.active = true;
    this.vipLimo.phase = 'ARRIVING';
    this.vipLimo.x = -32;
    this.vipLimo.waitTimer = 0;
    this.vipLimo.mesh.position.set(-32, 0, 22.4);
    this.vipLimo.mesh.visible = true;
    return true;
  }

  public tackleActiveThief(save: SaveState, callbacks: WorldEventsCallbacks): number {
    if (!this.activeThief) return 0;
    const pos = this.activeThief.rig.group.position;
    const bounty = getThiefBounty(save.level, save.activeWorldId);
    const returnedDept = this.activeThief.stolenDept;

    if (returnedDept) {
      save.shelfStock[returnedDept] = (save.shelfStock[returnedDept] ?? 0) + 1;
    }

    this.sound.playThiefTackle();
    this.vfx.spawnTackleBurst(pos.x, 1.0, pos.z);
    this.vfx.spawnFloatingText(pos.x, 2.5, pos.z, `CAUGHT! +$${bounty}`, '#fbbf24');

    this.scene.remove(this.activeThief.rig.group);
    this.activeThief = null;
    this.thiefCooldown = 36 + Math.random() * 14;

    callbacks.onThiefTackled(bounty, returnedDept);
    return bounty;
  }

  public update(
    dt: number,
    save: SaveState,
    playerPos: THREE.Vector3,
    callbacks: WorldEventsCallbacks,
  ): void {
    // 1. Shoplifter Spawn & Chase Loop
    if (!this.activeThief) {
      this.thiefCooldown -= dt;
      if (this.thiefCooldown <= 0 && save.customersServed >= 1) {
        this.triggerShoplifterNow(save, callbacks);
        this.thiefCooldown = 42;
      }
    } else {
      const t = this.activeThief;
      const pos = t.rig.group.position;

      // Player tackle check!
      if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) < 1.65) {
        this.tackleActiveThief(save, callbacks);
      } else {
        // Move along thief path
        if (t.path.length > 0) {
          const wp = t.path[0];
          const dx = wp.x - pos.x;
          const dz = wp.z - pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.3) {
            pos.x = wp.x;
            pos.z = wp.z;
            t.path.shift();
          } else {
            const step = Math.min(dist, t.speed * dt);
            pos.x += (dx / dist) * step;
            pos.z += (dz / dist) * step;
            t.rig.faceDirection(dx, dz, dt);
          }
          t.rig.updateAnimation(dt, t.speed, Boolean(t.stolenDept));
        } else if (t.state === 'SNEAKING') {
          // Snatch product from shelf & bolt for exit!
          const def = getDepartmentDef(t.targetDept);
          if ((save.shelfStock[t.targetDept] ?? 0) > 0) {
            save.shelfStock[t.targetDept] -= 1;
            t.stolenDept = t.targetDept;
            t.rig.setCarriedVisuals([createProductMesh(t.targetDept)]);
            this.vfx.spawnFlyingItemArc(
              def.shelfX,
              1.3,
              def.shelfZ,
              pos.x,
              1.1,
              pos.z,
              0xef4444,
              0.25,
            );
          }
          t.state = 'FLEEING';
          t.speed = 4.9;
          t.rig.setBubble('STOP HIM!', '#dc2626', '#ffffff');
          t.path = buildMarketPath(pos.x, pos.z, this.world.exitPoint.x, this.world.exitPoint.z + 2.5);
        } else {
          // Escaped!
          this.scene.remove(t.rig.group);
          this.activeThief = null;
          this.thiefCooldown = 34;
          callbacks.onThiefEscaped();
        }
      }
    }

    // 2. VIP Golden Limousine Loop
    if (!this.vipLimo.active) {
      this.limoCooldown -= dt;
      const perkSpeedup = save.activeDailyPerk === 'vip_magnet' ? 1.65 : 1.0;
      const marketingSpeedup = (1 + save.upgrades.storeMarketing * 0.16) * perkSpeedup;
      if (this.limoCooldown <= 0) {
        this.triggerVipLimoNow();
        this.limoCooldown = Math.max(16, 48 / marketingSpeedup);
      }
    } else {
      const limo = this.vipLimo;
      if (limo.phase === 'ARRIVING') {
        const targetX = -1.8;
        const dx = targetX - limo.x;
        if (dx <= 0.18) {
          limo.x = targetX;
          limo.phase = 'DROPPING';
          limo.waitTimer = 2.6;
          this.sound.playUnlock();
          this.vfx.spawnBurst(-1.8, 1.4, 21.0, 0xfbbf24, 16);
          this.vfx.spawnFloatingText(-1.8, 3.0, 21.4, 'VIP LIMO ARRIVED!', '#fbbf24');
          callbacks.onVipLimoArrived();
        } else {
          limo.x += Math.min(dx, 10.5 * dt);
        }
        limo.mesh.position.x = limo.x;
      } else if (limo.phase === 'DROPPING') {
        limo.waitTimer -= dt;
        if (limo.waitTimer <= 0) {
          limo.phase = 'DEPARTING';
        }
      } else if (limo.phase === 'DEPARTING') {
        limo.x += 12.0 * dt;
        limo.mesh.position.x = limo.x;
        if (limo.x > 36) {
          limo.active = false;
          limo.mesh.visible = false;
        }
      }
    }
  }

  public clearAll(): void {
    if (this.activeThief) {
      this.scene.remove(this.activeThief.rig.group);
      this.activeThief = null;
    }
    this.vipLimo.active = false;
    this.vipLimo.mesh.visible = false;
  }
}
