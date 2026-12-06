import * as THREE from 'three';
import {
  DepartmentId,
  EmployeeAIState,
  EmployeeRole,
  SaveState,
} from '../game/types';
import { CharacterRig, HatStyle } from '../entities/CharacterRig';
import { MarketWorld } from '../world/MarketWorld';
import { CustomerCheckoutCallback, CustomerManager } from './CustomerAI';
import { DriveThruManager } from './DriveThruAI';
import { WorldEventsCallbacks, WorldEventsManager } from './WorldEventsAI';
import {
  DEPARTMENT_DEFS,
  getCheckoutSpeedMultiplier,
  getDepartmentDef,
  getShelfCapacity,
  getStaffSpeed,
} from '../systems/marketEconomy';
import { Waypoint2D, buildMarketPath } from '../systems/navigation';
import { createBroomMesh, createProductMesh } from '../graphics/MarketPropsFactory';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';

export class MarketEmployee {
  public readonly role: EmployeeRole;
  public readonly rig: CharacterRig;
  public state: EmployeeAIState = 'IDLE';
  public carryingDept: DepartmentId | null = null;
  public carryingCount = 0;
  public targetDept: DepartmentId | null = null;
  public targetLane = 0;
  public targetSpillId: number | null = null;

  private path: Waypoint2D[] = [];
  private workTimer = 0;
  public idleSec = 0;
  public isSleeping = false;
  private wakeFlashSec = 0;

  constructor(role: EmployeeRole, spawnX: number, spawnZ: number) {
    this.role = role;

    const visualMap: Record<
      EmployeeRole,
      { shirt: number; pants: number; hat: number; hatStyle: HatStyle }
    > = {
      cashier: { shirt: 0x0f766e, pants: 0x0f172a, hat: 0x14b8a6, hatStyle: 'cap' },
      stocker: { shirt: 0x2563eb, pants: 0x1e293b, hat: 0xf59e0b, hatStyle: 'cap' },
      baker: { shirt: 0xffffff, pants: 0x334155, hat: 0xf97316, hatStyle: 'chef' },
      drivethru: { shirt: 0x10b981, pants: 0x0f172a, hat: 0xfacc15, hatStyle: 'visor' },
      security: { shirt: 0x1e3a8a, pants: 0x0f172a, hat: 0x1e3a8a, hatStyle: 'security' },
    };
    const v = visualMap[role];

    this.rig = new CharacterRig({
      shirtColor: v.shirt,
      pantsColor: v.pants,
      hatColor: v.hat,
      hatStyle: v.hatStyle,
      scale: 0.98,
    });
    this.rig.group.position.set(spawnX, 0, spawnZ);

    if (role === 'security') {
      const broom = createBroomMesh();
      broom.scale.setScalar(0.8);
      broom.position.set(0.28, 0.3, 0.2);
      broom.rotation.x = 0.25;
      this.rig.rightArm.add(broom);
    }
  }

  public setPathTo(x: number, z: number): void {
    this.path = buildMarketPath(this.rig.group.position.x, this.rig.group.position.z, x, z);
  }

  public stepMovement(dt: number, speed: number): boolean {
    if (this.path.length === 0) {
      this.rig.updateAnimation(dt, 0, this.carryingCount > 0);
      return true;
    }
    const target = this.path[0];
    const pos = this.rig.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.3) {
      pos.x = target.x;
      pos.z = target.z;
      this.path.shift();
      this.rig.updateAnimation(dt, 0, this.carryingCount > 0);
      return this.path.length === 0;
    }

    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    this.rig.faceDirection(dx, dz, dt);
    this.rig.updateAnimation(dt, speed, this.carryingCount > 0);
    return false;
  }

  public syncCarryVisuals(): void {
    if (!this.carryingDept || this.carryingCount <= 0) {
      this.rig.setCarriedVisuals([]);
      return;
    }
    const meshes: THREE.Object3D[] = [];
    const vis = Math.min(4, this.carryingCount);
    for (let i = 0; i < vis; i++) {
      meshes.push(createProductMesh(this.carryingDept));
    }
    this.rig.setCarriedVisuals(meshes);
  }

  public tickWorkTimer(dt: number): boolean {
    this.workTimer -= dt;
    return this.workTimer <= 0;
  }

  public setWorkTimer(sec: number): void {
    this.workTimer = sec;
  }

  public markIdle(dt: number, playerPos?: THREE.Vector3): void {
    if (this.wakeFlashSec > 0) {
      this.wakeFlashSec = Math.max(0, this.wakeFlashSec - dt);
      if (this.wakeFlashSec <= 0) {
        this.rig.setBubble(null);
      }
      return;
    }
    this.idleSec += dt;
    if (this.idleSec >= 4.5) {
      this.isSleeping = true;
      this.rig.setMoodPose('sleepy_nod');
      this.rig.setBubble('Zzz...', '#e0e7ff', '#4338ca');
      if (playerPos) {
        const dist = Math.hypot(
          playerPos.x - this.rig.group.position.x,
          playerPos.z - this.rig.group.position.z,
        );
        if (dist < 2.45) {
          this.wakeUp(true);
        }
      }
    } else {
      this.rig.setMoodPose('normal');
      this.rig.setBubble(null);
    }
  }

  public wakeUp(showExclaim = false): boolean {
    const wasSleeping = this.isSleeping;
    this.idleSec = 0;
    this.isSleeping = false;
    this.rig.setMoodPose('normal');
    if (wasSleeping) {
      this.rig.playEmote('startle_jump', 0.44);
      if (showExclaim) {
        this.rig.setBubble('AWAKE!', '#fef3c7', '#b45309');
        this.wakeFlashSec = 1.1;
      }
    }
    return wasSleeping;
  }
}

export class EmployeeManager {
  public readonly employees = new Map<string, MarketEmployee>();
  private readonly scene: THREE.Scene;
  private readonly world: MarketWorld;
  private readonly vfx: VFXManager;
  private readonly sound: SoundEngine;

  constructor(scene: THREE.Scene, world: MarketWorld, vfx: VFXManager, sound: SoundEngine) {
    this.scene = scene;
    this.world = world;
    this.vfx = vfx;
    this.sound = sound;
  }

  public syncHiredStaff(save: SaveState): void {
    const roles: { key: string; role: EmployeeRole; zone: string; x: number; z: number }[] = [
      { key: 'cashier', role: 'cashier', zone: 'staff_cashier', x: 9.25, z: 4.6 },
      { key: 'cashier_2', role: 'cashier', zone: 'staff_cashier_2', x: 6.05, z: 4.6 },
      { key: 'stocker', role: 'stocker', zone: 'staff_stocker', x: -3.2, z: -8.2 },
      { key: 'stocker_2', role: 'stocker', zone: 'staff_stocker_2', x: 2.2, z: -8.2 },
      { key: 'baker', role: 'baker', zone: 'staff_baker', x: -15.6, z: 2.0 },
      { key: 'drivethru', role: 'drivethru', zone: 'staff_drivethru', x: 10.8, z: 1.6 },
      { key: 'security', role: 'security', zone: 'staff_security', x: 4.2, z: 7.4 },
    ];

    for (const r of roles) {
      const hired = save.unlockedZones.includes(r.zone as SaveState['unlockedZones'][number]);
      if (hired && !this.employees.has(r.key)) {
        const emp = new MarketEmployee(r.role, r.x, r.z);
        this.scene.add(emp.rig.group);
        this.employees.set(r.key, emp);
      } else if (!hired && this.employees.has(r.key)) {
        const emp = this.employees.get(r.key)!;
        this.scene.remove(emp.rig.group);
        this.employees.delete(r.key);
      }
    }
  }

  public update(
    dt: number,
    save: SaveState,
    customers: CustomerManager,
    driveThru: DriveThruManager,
    events: WorldEventsManager,
    fever2x: boolean,
    checkoutCallbacks: CustomerCheckoutCallback,
    eventCallbacks: WorldEventsCallbacks,
    onCashCollected: (amount: number, x: number, z: number) => void,
    onDriveThruServed: (revenue: number) => void,
    onSpillCleaned: () => void,
    playerPos?: THREE.Vector3,
  ): void {
    const moveSpeed = getStaffSpeed(save.upgrades.staffSpeed);
    const scanSpeed = getCheckoutSpeedMultiplier(save.upgrades.checkoutSpeed) * 0.92;

    // 1. EXPRESS CASHIERS (#1 & #2) — claim distinct lanes when multiple are open!
    const claimedLanes = new Set<number>();
    for (const cashierKey of ['cashier', 'cashier_2']) {
      const cashier = this.employees.get(cashierKey);
      if (!cashier) continue;

      let bestLane = 0;
      let maxQ = -1;
      for (const lane of this.world.checkouts) {
        if (!lane.unlocked) continue;
        if (claimedLanes.has(lane.index) && this.world.checkouts.filter((l) => l.unlocked).length > claimedLanes.size) {
          continue;
        }
        const q = customers.customers.filter(
          (c) =>
            c.targetLaneIndex === lane.index &&
            (c.state === 'PAYING' || c.state === 'QUEUEING_CHECKOUT'),
        ).length;
        if (q > maxQ) {
          maxQ = q;
          bestLane = lane.index;
        }
      }
      claimedLanes.add(bestLane);

      const lane = this.world.checkouts[bestLane];
      const dist = Math.hypot(
        cashier.rig.group.position.x - lane.cashierStand.x,
        cashier.rig.group.position.z - lane.cashierStand.z,
      );
      if (dist > 0.4) {
        cashier.wakeUp();
        cashier.state = 'MOVING';
        cashier.setPathTo(lane.cashierStand.x, lane.cashierStand.z);
        cashier.stepMovement(dt, moveSpeed);
      } else {
        cashier.rig.faceDirection(-1, 0, dt);
        const front = customers.getFrontPayingCustomer(bestLane);
        if (front) {
          cashier.wakeUp();
          cashier.state = 'WORKING';
          cashier.rig.setBubble('SCAN', '#dcfce7', '#15803d');
          const sold = customers.processCheckoutScan(bestLane, dt, scanSpeed, save, fever2x, checkoutCallbacks);
          if (sold) cashier.rig.playEmote('happy_hop', 0.34);
        } else {
          cashier.state = 'IDLE';
          cashier.markIdle(dt, playerPos);
        }
        cashier.rig.updateAnimation(dt, 0, false);
      }
    }

    // 2. WAREHOUSE STOCKERS (#1 & #2) — avoid duplicate department targets!
    const claimedDepts = new Set<DepartmentId>();
    for (const key of ['stocker', 'stocker_2']) {
      const st = this.employees.get(key);
      if (st?.targetDept && st.state !== 'IDLE') claimedDepts.add(st.targetDept);
    }

    for (const stockerKey of ['stocker', 'stocker_2']) {
      const stocker = this.employees.get(stockerKey);
      if (!stocker) continue;
      if (stocker.state === 'IDLE') {
        let urgent: DepartmentId | null = null;
        let lowestRatio = 0.88;
        for (const dept of DEPARTMENT_DEFS) {
          if (dept.isArtisan || !save.unlockedZones.includes(dept.zoneId)) continue;
          if (claimedDepts.has(dept.id)) continue;
          if ((save.warehouseStock[dept.id] ?? 0) <= 0) continue;
          const cap = getShelfCapacity(dept.id, save.upgrades.shelfCapacity);
          const ratio = (save.shelfStock[dept.id] ?? 0) / Math.max(1, cap);
          if (ratio < lowestRatio) {
            lowestRatio = ratio;
            urgent = dept.id;
          }
        }

        if (urgent) {
          stocker.wakeUp();
          claimedDepts.add(urgent);
          stocker.targetDept = urgent;
          stocker.state = 'FETCHING_STOCK';
          const def = getDepartmentDef(urgent);
          stocker.setPathTo(def.warehouseX, def.warehouseZ + 1.2);
          stocker.rig.setBubble('STOCKING', '#dbeafe', '#1d4ed8');
        } else {
          stocker.markIdle(dt, playerPos);
          stocker.rig.updateAnimation(dt, 0, false);
        }
      } else if (stocker.state === 'FETCHING_STOCK') {
        const arrived = stocker.stepMovement(dt, moveSpeed);
        if (arrived && stocker.targetDept) {
          const wh = save.warehouseStock[stocker.targetDept] ?? 0;
          const take = Math.min(wh, 4);
          if (take > 0) {
            save.warehouseStock[stocker.targetDept] -= take;
            stocker.carryingDept = stocker.targetDept;
            stocker.carryingCount = take;
            stocker.syncCarryVisuals();
            const def = getDepartmentDef(stocker.targetDept);
            stocker.state = 'RESTOCKING';
            stocker.setPathTo(def.restockStandX, def.restockStandZ);
          } else {
            stocker.targetDept = null;
            stocker.state = 'IDLE';
          }
        }
      } else if (stocker.state === 'RESTOCKING') {
        const arrived = stocker.stepMovement(dt, moveSpeed);
        if (arrived && stocker.carryingDept) {
          const dept = stocker.carryingDept;
          const def = getDepartmentDef(dept);
          const cap = getShelfCapacity(dept, save.upgrades.shelfCapacity);
          const space = Math.max(0, cap - (save.shelfStock[dept] ?? 0));
          const put = Math.min(space, stocker.carryingCount);
          if (put > 0) {
            save.shelfStock[dept] += put;
            save.shelvesRestocked += 1;
            this.vfx.spawnFlyingItemArc(
              stocker.rig.group.position.x,
              1.1,
              stocker.rig.group.position.z,
              def.shelfX,
              1.35,
              def.shelfZ,
              def.accentColor,
              0.3,
            );
            this.vfx.spawnFloatingText(def.shelfX, 2.2, def.shelfZ, `+${put}`, def.accentHex);
            stocker.rig.playEmote('happy_hop', 0.34);
          }
          const leftover = stocker.carryingCount - put;
          if (leftover > 0) save.warehouseStock[dept] += leftover;
          stocker.carryingDept = null;
          stocker.carryingCount = 0;
          stocker.targetDept = null;
          stocker.syncCarryVisuals();
          stocker.state = 'IDLE';
        }
      }
    }

    // 3. ARTISAN CHEF & BARISTA (Loads Bakery Oven, Juice Press, & Espresso Machine!)
    const baker = this.employees.get('baker');
    if (baker) {
      if (baker.state === 'IDLE') {
        // Find an unlocked artisan station needing raw ingredients
        let chosenStationDept: DepartmentId | null = null;
        let lowestQueue = 4;
        for (const st of this.world.stations.values()) {
          if (!st.unlocked) continue;
          if ((save.warehouseStock[st.inputDept] ?? 0) <= 0) continue;
          if (st.inputQueue < lowestQueue) {
            lowestQueue = st.inputQueue;
            chosenStationDept = st.deptId;
          }
        }

        if (chosenStationDept) {
          baker.wakeUp();
          const st = this.world.stations.get(chosenStationDept)!;
          const inputDef = getDepartmentDef(st.inputDept);
          baker.targetDept = chosenStationDept;
          baker.state = 'FETCHING_STOCK';
          baker.setPathTo(inputDef.warehouseX, inputDef.warehouseZ + 1.2);
          baker.rig.setBubble('BAKING', '#ffedd5', '#c2410c');
        } else {
          baker.markIdle(dt, playerPos);
          baker.rig.updateAnimation(dt, 0, false);
        }
      } else if (baker.state === 'FETCHING_STOCK') {
        const arrived = baker.stepMovement(dt, moveSpeed);
        if (arrived && baker.targetDept) {
          const st = this.world.stations.get(baker.targetDept);
          if (st && (save.warehouseStock[st.inputDept] ?? 0) > 0) {
            const take = Math.min(3, save.warehouseStock[st.inputDept]);
            save.warehouseStock[st.inputDept] -= take;
            baker.carryingDept = st.inputDept;
            baker.carryingCount = take;
            baker.syncCarryVisuals();
            baker.state = 'CRAFTING';
            baker.setPathTo(st.loadMatX, st.loadMatZ);
          } else {
            baker.state = 'IDLE';
          }
        }
      } else if (baker.state === 'CRAFTING') {
        const arrived = baker.stepMovement(dt, moveSpeed);
        if (arrived && baker.targetDept) {
          const st = this.world.stations.get(baker.targetDept);
          if (st && baker.carryingCount > 0) {
            st.inputQueue += baker.carryingCount;
            this.vfx.spawnFlyingItemArc(
              baker.rig.group.position.x,
              1.1,
              baker.rig.group.position.z,
              st.machineX,
              1.6,
              st.machineZ,
              0xf97316,
              0.3,
            );
          }
          baker.carryingDept = null;
          baker.carryingCount = 0;
          baker.syncCarryVisuals();
          baker.state = 'IDLE';
        }
      }
    }

    // 4. DRIVE-THRU SPECIALIST (Serves cars non-stop + sweeps giant cash towers!)
    const dtStaff = this.employees.get('drivethru');
    if (dtStaff) {
      const mat = this.world.driveThruServiceMat;
      const distToWindow = Math.hypot(
        dtStaff.rig.group.position.x - mat.x,
        dtStaff.rig.group.position.z - mat.z,
      );

      if (driveThru.hasCarWaitingAtWindow() || dtStaff.state === 'WORKING') {
        if (distToWindow > 0.45) {
          dtStaff.wakeUp();
          dtStaff.state = 'MOVING';
          dtStaff.setPathTo(mat.x, mat.z);
          dtStaff.stepMovement(dt, moveSpeed * 1.05);
        } else {
          dtStaff.rig.faceDirection(1, 0, dt);
          if (driveThru.hasCarWaitingAtWindow()) {
            dtStaff.wakeUp();
            dtStaff.state = 'WORKING';
            dtStaff.rig.setBubble('DRIVE-THRU', '#dcfce7', '#15803d');
            const rev = driveThru.processService(dt, scanSpeed, save, fever2x);
            if (rev > 0) {
              dtStaff.rig.playEmote('happy_hop', 0.34);
              onDriveThruServed(rev);
            }
          } else {
            dtStaff.state = 'IDLE';
            dtStaff.markIdle(dt, playerPos);
          }
          dtStaff.rig.updateAnimation(dt, 0, false);
        }
      } else {
        // Sweep any giant cash towers while Drive-Thru is clear!
        if (this.world.driveThruCashAmount > 0) {
          dtStaff.wakeUp();
          const collected = this.world.collectDriveThruCash();
          if (collected > 0) {
            onCashCollected(collected, this.world.driveThruCashPos.x, this.world.driveThruCashPos.z);
          }
        }
        const richLane = this.world.checkouts.find((l) => l.unlocked && l.cashPileAmount >= 40);
        if (richLane) {
          dtStaff.wakeUp();
          dtStaff.state = 'COLLECTING_CASH';
          dtStaff.setPathTo(richLane.cashPilePos.x, richLane.cashPilePos.z);
          dtStaff.rig.setBubble('CASH RUN', '#dcfce7', '#15803d');
          const arrived = dtStaff.stepMovement(dt, moveSpeed);
          if (arrived) {
            const collected = this.world.collectCheckoutCash(richLane.index);
            if (collected > 0) {
              onCashCollected(collected, richLane.cashPilePos.x, richLane.cashPilePos.z);
            }
            dtStaff.state = 'IDLE';
          }
        } else if (distToWindow > 0.5) {
          dtStaff.setPathTo(mat.x, mat.z);
          dtStaff.stepMovement(dt, moveSpeed);
        } else {
          dtStaff.markIdle(dt, playerPos);
          dtStaff.rig.updateAnimation(dt, 0, false);
        }
      }
    }

    // 5. PLAZA SECURITY GUARD (Chases & tackles Shoplifters + cleans spills!)
    const security = this.employees.get('security');
    if (security) {
      if (events.activeThief) {
        const thiefPos = events.activeThief.rig.group.position;
        security.state = 'CHASING_THIEF';
        security.rig.setBubble('HALT!', '#fee2e2', '#b91c1c');
        const pos = security.rig.group.position;
        const dx = thiefPos.x - pos.x;
        const dz = thiefPos.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.35) {
          events.tackleActiveThief(save, eventCallbacks);
          security.state = 'IDLE';
        } else {
          const sprint = moveSpeed * 1.38;
          pos.x += (dx / dist) * Math.min(dist, sprint * dt);
          pos.z += (dz / dist) * Math.min(dist, sprint * dt);
          security.rig.faceDirection(dx, dz, dt);
          security.rig.updateAnimation(dt, sprint, false);
        }
      } else if (this.world.spills.length > 0) {
        const spill = this.world.spills[0];
        if (security.targetSpillId !== spill.id) {
          security.targetSpillId = spill.id;
          security.state = 'MOVING';
          security.setPathTo(spill.x, spill.z);
          security.rig.setBubble('MOPPING', '#e0f2fe', '#0369a1');
        }
        const arrived = security.stepMovement(dt, moveSpeed);
        if (arrived) {
          if (security.tickWorkTimer(dt)) {
            this.world.removeSpill(spill.id);
            this.sound.playClean();
            this.vfx.spawnBurst(spill.x, 0.3, spill.z, 0x38bdf8, 8);
            onSpillCleaned();
            security.targetSpillId = null;
            security.state = 'IDLE';
            security.setWorkTimer(0.45);
          }
        }
      } else if (this.world.litterItems.length > 0) {
        const litter = this.world.litterItems[0];
        if (security.targetSpillId !== -litter.id) {
          security.targetSpillId = -litter.id;
          security.state = 'MOVING';
          security.setPathTo(litter.x, litter.z);
          security.rig.setBubble('SWEEPING', '#dcfce7', '#15803d');
        }
        const arrived = security.stepMovement(dt, moveSpeed);
        if (arrived) {
          if (security.tickWorkTimer(dt)) {
            this.world.removeLitter(litter.id);
            this.sound.playLitterScoop();
            this.vfx.spawnBurst(litter.x, 0.3, litter.z, 0x22c55e, 7);
            save.trashCleaned += 1;
            save.cleanliness = Math.min(100, save.cleanliness + 4);
            security.targetSpillId = null;
            security.state = 'IDLE';
            security.setWorkTimer(0.4);
          }
        }
      } else {
        security.rig.setBubble(null);
        security.state = 'IDLE';
        security.rig.updateAnimation(dt, 0, false);
      }
    }
  }

  public getRoleStateLabel(role: EmployeeRole): string {
    const emp = this.employees.get(role);
    if (!emp) return 'Not hired';
    switch (emp.state) {
      case 'WORKING':
        return 'Serving';
      case 'FETCHING_STOCK':
        return 'Fetching crates';
      case 'RESTOCKING':
        return 'Restocking shelf';
      case 'CRAFTING':
        return 'Loading oven';
      case 'CHASING_THIEF':
        return 'Chasing thief!';
      case 'COLLECTING_CASH':
        return 'Sweeping cash';
      case 'MOVING':
        return 'On the move';
      default:
        return 'On patrol';
    }
  }

  public clearAll(): void {
    for (const emp of this.employees.values()) {
      this.scene.remove(emp.rig.group);
    }
    this.employees.clear();
  }
}
