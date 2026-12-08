import * as THREE from 'three';
import {
  CustomerAIState,
  DepartmentId,
  SaveState,
} from '../game/types';
import { CharacterRig } from '../entities/CharacterRig';
import { createProductMesh, createShoppingCart } from '../graphics/MarketPropsFactory';
import { MarketWorld } from '../world/MarketWorld';
import {
  DEPARTMENT_DEFS,
  PRICE_TIER_CONFIG,
  getCustomerSpawnInterval,
  getDepartmentDef,
  getDepartmentPlotMultiplier,
  getEffectivePriceMultiplier,
  getRetailPrice,
  getRushHourCapacityBonus,
} from '../systems/marketEconomy';
import { getPerkDef } from '../systems/commercialContent';
import { Waypoint2D, buildMarketPath } from '../systems/navigation';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';
import {
  CharacterEmote,
  EmoteAudioCue,
  ImpatienceStage,
  ShopperEmoteRoll,
  getImpatienceStage,
  getImpatienceVisuals,
  getNextQueueEmoteDelay,
  pickCheckoutVictoryEmote,
  pickQueueIdleEmote,
  pickShelfGrabEmote,
} from '../systems/shopperEmotes';
import {
  ActiveMarketTrendState,
  ShopperArchetype,
  evaluateBasketComboBonus,
  evaluateShopperPurchaseDecision,
  rollShopperArchetype,
} from '../systems/marketStrategy';

const SHIRT_PALETTE = [0xef4444, 0x3b82f6, 0x10b981, 0xa855f7, 0xf97316, 0xec4899, 0x06b6d4, 0xeab308];
const PANTS_PALETTE = [0x1e293b, 0x334155, 0x1d4ed8, 0x475569];
const HAIR_PALETTE = [0x3b2f2f, 0x78350f, 0xf59e0b, 0x1e293b, 0x9a3412];
const SKIN_PALETTE = [0xffdbb5, 0xf1c27d, 0xe0ac69, 0xc68642];

export class MarketCustomer {
  public readonly id: number;
  public readonly rig: CharacterRig;
  public readonly isVip: boolean;
  public readonly archetype: ShopperArchetype;
  public state: CustomerAIState = 'ENTERING';
  public targetLaneIndex = 0;
  public queueSlot = 0;
  public shoppingList: DepartmentId[] = [];
  public basket: DepartmentId[] = [];
  public tipMultiplierSum = 1.0;
  public tipMultiplierSamples = 1;
  public currentTargetDept: DepartmentId | null = null;
  public patienceSec = 36;
  public maxPatienceSec = 36;
  public scanProgress = 0;
  public stateTimer = 0;
  public impatienceStage: ImpatienceStage = 0;
  public lastEmote: CharacterEmote = 'none';
  public queueEmoteCooldown = 1.8 + Math.random() * 2.2;
  public emoteBubbleLockSec = 0;

  private cartMesh: THREE.Group | null = null;
  private cartItemsGroup = new THREE.Group();
  private path: Waypoint2D[] = [];
  private speed: number;

  constructor(
    id: number,
    isVip: boolean,
    archetype: ShopperArchetype,
    spawnX: number,
    spawnZ: number,
    shoppingList: DepartmentId[],
  ) {
    this.id = id;
    this.isVip = isVip;
    this.archetype = archetype;
    this.shoppingList = [...shoppingList];
    this.speed =
      archetype === 'vip'
        ? 4.35
        : archetype === 'trend'
          ? 3.85 + Math.random() * 0.55
          : archetype === 'bulk'
            ? 3.25 + Math.random() * 0.45
            : 3.55 + Math.random() * 0.6;
    this.maxPatienceSec =
      archetype === 'bulk' ? 44 : archetype === 'vip' ? 38 : archetype === 'bargain' ? 34 : 36;
    this.patienceSec = this.maxPatienceSec;

    const hatStyle =
      archetype === 'vip'
        ? 'crown'
        : archetype === 'bargain'
          ? 'visor'
          : archetype === 'trend'
            ? 'cap'
            : 'hair';
    const hatColor =
      archetype === 'vip'
        ? 0xfbbf24
        : archetype === 'bargain'
          ? 0x10b981
          : archetype === 'trend'
            ? 0xec4899
            : HAIR_PALETTE[id % HAIR_PALETTE.length];

    this.rig = new CharacterRig({
      shirtColor:
        archetype === 'vip'
          ? 0xf59e0b
          : archetype === 'trend'
            ? 0xa855f7
            : SHIRT_PALETTE[id % SHIRT_PALETTE.length],
      pantsColor: isVip ? 0x0f172a : PANTS_PALETTE[id % PANTS_PALETTE.length],
      skinColor: SKIN_PALETTE[id % SKIN_PALETTE.length],
      hatColor,
      hatStyle,
      scale: archetype === 'vip' ? 1.08 : archetype === 'bulk' ? 1.02 : 0.96,
    });
    this.rig.group.position.set(spawnX, 0, spawnZ);
    if (archetype === 'vip') {
      this.rig.setBubble('VIP 3x!', '#fef3c7', '#b45309');
    } else if (archetype === 'trend') {
      this.rig.setBubble('TREND!', '#fae8ff', '#9333ea');
    } else if (archetype === 'bargain') {
      this.rig.setBubble('DEALS?', '#dcfce7', '#15803d');
    }
  }

  public dispose(): void {
    this.cartItemsGroup.clear();
    if (this.cartMesh) {
      this.rig.group.remove(this.cartMesh);
      this.cartMesh = null;
    }
    this.rig.dispose();
  }

  public attachCart(): void {
    if (this.cartMesh) return;
    this.cartMesh = createShoppingCart();
    this.cartMesh.position.set(0, 0, 0.78);
    this.cartMesh.add(this.cartItemsGroup);
    this.rig.group.add(this.cartMesh);
  }

  public addItemToCartVisual(deptId: DepartmentId): void {
    const idx = this.basket.length - 1;
    const mesh = createProductMesh(deptId);
    mesh.scale.setScalar(0.84);
    mesh.position.set(((idx % 2) - 0.5) * 0.2, 0.52 + Math.floor(idx / 2) * 0.17, 0.06);
    this.cartItemsGroup.add(mesh);
  }

  public setPathTo(x: number, z: number): void {
    this.path = buildMarketPath(this.rig.group.position.x, this.rig.group.position.z, x, z);
  }

  public syncCartAnimation(): void {
    if (!this.cartMesh) return;
    const wheelie = this.rig.getCartWheelieTilt();
    this.cartMesh.rotation.x = -wheelie;
    this.cartMesh.position.y = wheelie * 0.24;
  }

  public stepMovement(dt: number): { arrived: boolean; speed: number } {
    if (this.path.length === 0) {
      this.rig.updateAnimation(dt, 0, Boolean(this.cartMesh));
      this.syncCartAnimation();
      return { arrived: true, speed: 0 };
    }
    const target = this.path[0];
    const pos = this.rig.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.28) {
      pos.x = target.x;
      pos.z = target.z;
      this.path.shift();
      this.rig.updateAnimation(dt, 0, Boolean(this.cartMesh));
      this.syncCartAnimation();
      return { arrived: this.path.length === 0, speed: 0 };
    }

    const step = Math.min(dist, this.speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    this.rig.faceDirection(dx, dz, dt);
    this.rig.updateAnimation(dt, this.speed, Boolean(this.cartMesh));
    this.syncCartAnimation();
    return { arrived: false, speed: this.speed };
  }
}

export interface CustomerCheckoutCallback {
  onSaleCompleted: (
    laneIndex: number,
    revenue: number,
    items: DepartmentId[],
    isVip: boolean,
    satisfactionDelta: number,
    comboBundleName?: string | null,
  ) => void;
  onCustomerLeftUnhappy: (reason: string) => void;
  onSpillChance: (x: number, z: number) => void;
}

export class CustomerManager {
  public readonly customers: MarketCustomer[] = [];
  private readonly scene: THREE.Scene;
  private readonly world: MarketWorld;
  private readonly vfx: VFXManager;
  private readonly sound: SoundEngine;
  private nextId = 1;
  private spawnTimer = 0.5;
  private maxCapacityCap = 24;
  private activeTrend: ActiveMarketTrendState | null = null;
  private readonly laneQueueCounts = [0, 0, 0, 0, 0, 0];

  constructor(scene: THREE.Scene, world: MarketWorld, vfx: VFXManager, sound: SoundEngine) {
    this.scene = scene;
    this.world = world;
    this.vfx = vfx;
    this.sound = sound;
  }

  public setMaxCapacityCap(cap: number): void {
    this.maxCapacityCap = Math.max(8, Math.min(28, Math.floor(cap)));
  }

  public setActiveTrend(trend: ActiveMarketTrendState | null): void {
    this.activeTrend = trend;
  }

  public getMaxCapacity(save: SaveState, rushActive = false): number {
    const unlockedDepts = DEPARTMENT_DEFS.filter((d) => save.unlockedZones.includes(d.zoneId)).length;
    const unlockedLanes = this.world.checkouts.filter((l) => l.unlocked).length;
    if (unlockedDepts === 0 || unlockedLanes === 0) return 0;
    const baseCap = Math.min(
      this.maxCapacityCap,
      4 + unlockedDepts * 2 + unlockedLanes * 2 + save.upgrades.storeMarketing * 2,
    );
    return Math.min(this.maxCapacityCap + 4, getRushHourCapacityBonus(baseCap, rushActive));
  }

  public spawnInitialShoppers(save: SaveState, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.spawnCustomer(save, false, -3.5 + i * 1.4, 10.6 + (i % 2) * 1.6);
    }
  }

  public spawnRushWave(save: SaveState, count = 3): number {
    const maxCap = this.getMaxCapacity(save, true);
    let spawned = 0;
    const rushShouts = ['RUSH!', 'ZOOM!', 'MINE!'];
    for (let i = 0; i < count; i++) {
      if (this.customers.length >= maxCap) break;
      const offsetX = -3.4 + i * 1.35 + (Math.random() - 0.5) * 0.4;
      const offsetZ = 12.2 + (i % 2) * 1.5;
      const c = this.spawnCustomer(save, false, offsetX, offsetZ);
      if (c) {
        c.rig.setMoodPose('rush_lean');
        c.rig.playEmote('happy_hop', 0.36);
        c.rig.setBubble(rushShouts[i % rushShouts.length], '#ffedd5', '#c2410c');
        spawned++;
      }
    }
    this.spawnTimer = Math.min(this.spawnTimer, 0.45);
    return spawned;
  }

  /**
   * First-minute hook: places an eager shopper right next to Checkout #1 with 2 items
   * already in their cart so the player experiences instant scanning & cash stack scooping!
   */
  public spawnInstantCheckoutShopper(save: SaveState): void {
    const lane = this.world.checkouts[0];
    if (!lane || !lane.unlocked) return;
    if (this.hasPayingCustomer(0)) return;
    const customer = this.spawnCustomer(
      save,
      false,
      lane.customerStand.x - 1.4,
      lane.customerStand.z - 1.6,
    );
    if (!customer) return;
    customer.attachCart();
    customer.shoppingList = [];
    customer.basket.push('grocery');
    customer.addItemToCartVisual('grocery');
    const secondItem: DepartmentId = save.unlockedZones.includes('dept_beverages')
      ? 'beverages'
      : 'grocery';
    customer.basket.push(secondItem);
    customer.addItemToCartVisual(secondItem);
    customer.targetLaneIndex = 0;
    customer.queueSlot = 0;
    customer.state = 'QUEUEING_CHECKOUT';
    customer.setPathTo(lane.customerStand.x, lane.customerStand.z);
    customer.rig.setBubble('READY!', '#dcfce7', '#15803d');
  }

  public spawnVipAtRedCarpet(save: SaveState): void {
    this.spawnCustomer(save, true, this.world.vipCurbPoint.x, this.world.vipCurbPoint.z);
  }

  public spawnCustomer(
    save: SaveState,
    forceVip = false,
    overrideX?: number,
    overrideZ?: number,
  ): MarketCustomer | null {
    const unlockedDepts = DEPARTMENT_DEFS.filter((d) => save.unlockedZones.includes(d.zoneId));
    const unlockedLanes = this.world.checkouts.filter((l) => l.unlocked).length;
    if (unlockedDepts.length === 0 || unlockedLanes === 0) return null;

    const vipPerkBonus = getPerkDef(save.activeDailyPerk)?.vipChanceBonus ?? 0;
    const isVip = forceVip || Math.random() < 0.08 + save.upgrades.storeMarketing * 0.025 + vipPerkBonus;
    const archetype = rollShopperArchetype(isVip, Boolean(this.activeTrend), unlockedDepts.length);
    const desiredCount =
      archetype === 'bulk'
        ? Math.min(5, Math.max(2, unlockedDepts.length + 1))
        : archetype === 'vip'
          ? Math.min(4, Math.max(2, unlockedDepts.length))
          : Math.min(3, 1 + Math.floor(Math.random() * Math.min(3, unlockedDepts.length)));

    const list: DepartmentId[] = [];
    for (let i = 0; i < desiredCount; i++) {
      const weights = unlockedDepts.map((d) => {
        const tierMult = PRICE_TIER_CONFIG[save.priceTiers[d.id]].demandMult;
        const stockMult = (save.shelfStock[d.id] ?? 0) > 0 ? 1.5 : 0.3;
        const artisanBonus = d.isArtisan ? 1.35 : 1.0;
        const isTrending = Boolean(this.activeTrend?.featuredDepts.includes(d.id));
        const trendMult = isTrending
          ? (this.activeTrend?.demandMult ?? 1.45) * (archetype === 'trend' ? 1.45 : 1.0)
          : 1.0;
        const spotlightMult =
          save.spotlightDept === d.id ? (archetype === 'bargain' ? 1.95 : 1.65) : 1.0;
        return tierMult * stockMult * artisanBonus * trendMult * spotlightMult;
      });
      const totalW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalW;
      let picked = unlockedDepts[0];
      for (let j = 0; j < unlockedDepts.length; j++) {
        r -= weights[j];
        if (r <= 0) {
          picked = unlockedDepts[j];
          break;
        }
      }
      list.push(picked.id);
    }

    const spawnX = overrideX ?? -3.2 + Math.random() * 2.8;
    const spawnZ = overrideZ ?? 14.5 + Math.random() * 2.5;
    const customer = new MarketCustomer(this.nextId++, isVip, archetype, spawnX, spawnZ, list);
    customer.state = 'GRABBING_CART';
    customer.setPathTo(
      this.world.cartCorralPos.x + (Math.random() - 0.5) * 1.1,
      this.world.cartCorralPos.z,
    );

    this.scene.add(customer.rig.group);
    this.customers.push(customer);
    return customer;
  }

  public getFrontPayingCustomer(laneIndex: number): MarketCustomer | null {
    let best: MarketCustomer | null = null;
    for (const c of this.customers) {
      if (c.targetLaneIndex === laneIndex && (c.state === 'PAYING' || c.state === 'QUEUEING_CHECKOUT')) {
        if (c.queueSlot === 0) {
          best = c;
          break;
        }
      }
    }
    return best;
  }

  private playEmoteAudio(cue: EmoteAudioCue): void {
    if (cue === 'boing') this.sound.playEmoteBoing();
    else if (cue === 'spin') this.sound.playEmoteSpin();
    else if (cue === 'pop') this.sound.playEmotePop();
    else if (cue === 'steam') this.sound.playEmoteSteam();
  }

  private applyShopperEmoteRoll(c: MarketCustomer, roll: ShopperEmoteRoll, lockBubbleSec = 1.05): void {
    c.lastEmote = roll.emote;
    c.rig.playEmote(roll.emote, roll.durationSec);
    if (roll.bubbleText) {
      c.rig.setBubble(roll.bubbleText, roll.bubbleBg, roll.bubbleColor);
      c.emoteBubbleLockSec = lockBubbleSec;
    }
    if (roll.icon) {
      const p = c.rig.group.position;
      this.vfx.spawnComicIcon(p.x + 0.38, 3.22, p.z - 0.12, roll.icon);
    }
    this.playEmoteAudio(roll.audioCue);
  }

  /**
   * Debug/demo trigger: forces a specific shopper reaction (rage stage, line hop, or victory spin) on an active shopper.
   */
  public triggerDemoShopperEmote(
    kind: 'queue_hop' | 'mega_rage' | 'victory_spin',
  ): { ok: boolean; emote: string; mood: string; stage: ImpatienceStage } {
    const target =
      this.customers.find((c) => c.state === 'PAYING' || c.state === 'QUEUEING_CHECKOUT') ??
      this.customers[0];
    if (!target) {
      return { ok: false, emote: 'none', mood: 'normal', stage: 0 };
    }

    if (kind === 'mega_rage') {
      target.patienceSec = Math.max(2, target.maxPatienceSec * 0.14);
      target.impatienceStage = 3;
      const visuals = getImpatienceVisuals(3, true, target.basket.length, target.isVip);
      target.rig.setMoodPose(visuals.mood);
      target.rig.setAngerBlush(visuals.blushLevel);
      target.rig.setBubble(visuals.bubbleText, visuals.bubbleBg, visuals.bubbleColor);
      const p = target.rig.group.position;
      this.vfx.spawnComicIcon(p.x + 0.38, 3.25, p.z - 0.12, 'anger_vein');
      this.vfx.spawnSteamPuff(p.x, 2.25, p.z, 0xfca5a5);
      this.sound.playEmoteSteam();
      return { ok: true, emote: target.rig.getActiveEmote(), mood: visuals.mood, stage: 3 };
    }

    if (kind === 'victory_spin') {
      target.impatienceStage = 0;
      target.rig.setMoodPose('normal');
      target.rig.setAngerBlush(0);
      const roll = pickCheckoutVictoryEmote(target.isVip, 'victory_dance', () => 0.1);
      this.applyShopperEmoteRoll(target, roll, 1.5);
      return { ok: true, emote: roll.emote, mood: 'normal', stage: 0 };
    }

    const roll = pickQueueIdleEmote(1, 'none', () => 0.1);
    this.applyShopperEmoteRoll(target, roll, 1.2);
    return { ok: true, emote: roll.emote, mood: target.rig.getMoodPose(), stage: target.impatienceStage };
  }

  public getEmoteSummary(): {
    activeEmotes: string[];
    rageCount: number;
    maxImpatienceStage: ImpatienceStage;
  } {
    const activeEmotes: string[] = [];
    let rageCount = 0;
    let maxStage: ImpatienceStage = 0;
    for (const c of this.customers) {
      const e = c.rig.getActiveEmote();
      if (e !== 'none') activeEmotes.push(e);
      if (c.impatienceStage >= 2) rageCount++;
      if (c.impatienceStage > maxStage) maxStage = c.impatienceStage;
    }
    return { activeEmotes, rageCount, maxImpatienceStage: maxStage };
  }

  public update(
    dt: number,
    save: SaveState,
    rushActive: boolean,
    fever2x: boolean,
    callbacks: CustomerCheckoutCallback,
  ): void {
    const maxCap = this.getMaxCapacity(save, rushActive);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.customers.length < maxCap) {
      this.spawnCustomer(save, false);
      this.spawnTimer = getCustomerSpawnInterval(save.upgrades.storeMarketing, rushActive);
    }

    this.recomputeQueues();
    const moveDt = rushActive ? dt * 1.3 : dt;

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (c.emoteBubbleLockSec > 0) {
        c.emoteBubbleLockSec = Math.max(0, c.emoteBubbleLockSec - dt);
      }

      if (c.state === 'GRABBING_CART') {
        c.rig.setMoodPose(rushActive ? 'rush_lean' : 'normal');
        c.rig.setAngerBlush(0);
        const { arrived } = c.stepMovement(moveDt);
        if (arrived) {
          c.attachCart();
          c.rig.playEmote('catch_pop', 0.2);
          this.advanceToNextShelf(c);
        }
      } else if (c.state === 'BROWSING') {
        c.rig.setMoodPose(rushActive ? 'rush_lean' : 'normal');
        c.rig.setAngerBlush(0);
        const { arrived } = c.stepMovement(moveDt);
        if (arrived) {
          c.rig.setMoodPose('normal');
          c.state = 'PICKING_PRODUCT';
          c.stateTimer = rushActive ? 0.34 : 0.48;
        }
      } else if (c.state === 'PICKING_PRODUCT') {
        c.rig.updateAnimation(dt, 0, true);
        c.syncCartAnimation();
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          const deptId = c.currentTargetDept;
          if (deptId && (save.shelfStock[deptId] ?? 0) > 0) {
            const tier = save.priceTiers[deptId];
            const isTrending = Boolean(this.activeTrend?.featuredDepts.includes(deptId));
            const isSpotlight = save.spotlightDept === deptId;
            const decision = evaluateShopperPurchaseDecision(
              c.archetype,
              tier,
              isTrending,
              isSpotlight,
            );

            if (!decision.accepted) {
              // Real price elasticity: shopper balks at overpriced shelf item!
              c.rig.setMoodPose('rage_shake');
              c.rig.setAngerBlush(0.55);
              c.rig.playEmote('startle_jump', 0.34);
              c.rig.setBubble(decision.bubbleText ?? 'TOO PRICEY!', '#fee2e2', '#b91c1c');
              c.emoteBubbleLockSec = 1.25;
              const p = c.rig.group.position;
              this.vfx.spawnComicIcon(p.x + 0.38, 3.2, p.z - 0.12, 'sweat');
              this.sound.playEmotePop();
              callbacks.onCustomerLeftUnhappy('Overpriced item');
            } else {
              save.shelfStock[deptId] -= 1;
              c.basket.push(deptId);
              c.addItemToCartVisual(deptId);
              c.tipMultiplierSum += decision.tipMultiplier;
              c.tipMultiplierSamples += 1;

              // Bargain Hunters / Spotlight deals can trigger an impulse 2nd grab!
              if (
                decision.extraGrabChance > 0 &&
                (save.shelfStock[deptId] ?? 0) > 0 &&
                c.basket.length < 6 &&
                Math.random() < decision.extraGrabChance
              ) {
                save.shelfStock[deptId] -= 1;
                c.basket.push(deptId);
                c.addItemToCartVisual(deptId);
              }

              const def = getDepartmentDef(deptId);
              this.vfx.spawnFlyingItemArc(
                def.shelfX,
                1.3,
                def.shelfZ,
                c.rig.group.position.x,
                0.95,
                c.rig.group.position.z,
                def.accentColor,
                0.3,
              );
              const grabRoll = pickShelfGrabEmote(rushActive, c.isVip, c.lastEmote);
              if (decision.bubbleText) {
                grabRoll.bubbleText = decision.bubbleText;
              }
              this.applyShopperEmoteRoll(c, grabRoll, 1.0);

              if (Math.random() < 0.045) {
                callbacks.onSpillChance(c.rig.group.position.x, c.rig.group.position.z);
              }
            }
          } else {
            c.rig.setMoodPose('rage_shake');
            c.rig.setAngerBlush(0.7);
            c.rig.playEmote('startle_jump', 0.38);
            c.rig.setBubble('EMPTY?!', '#fee2e2', '#b91c1c');
            const p = c.rig.group.position;
            this.vfx.spawnComicIcon(p.x + 0.38, 3.22, p.z - 0.12, 'anger_vein');
            this.vfx.spawnSteamPuff(p.x, 2.2, p.z, 0xfca5a5);
            this.sound.playEmoteSteam();
            callbacks.onCustomerLeftUnhappy('Out of stock');
          }
          this.advanceToNextShelf(c);
        }
      } else if (c.state === 'QUEUEING_CHECKOUT' || c.state === 'PAYING') {
        const lane = this.world.checkouts[c.targetLaneIndex];
        const slotPos = lane.queuePoints[Math.min(c.queueSlot, lane.queuePoints.length - 1)];
        const distToSlot = Math.hypot(
          c.rig.group.position.x - slotPos.x,
          c.rig.group.position.z - slotPos.z,
        );

        const prevStage = c.impatienceStage;
        const stage = getImpatienceStage(c.patienceSec, c.maxPatienceSec);
        c.impatienceStage = stage;
        const visuals = getImpatienceVisuals(stage, c.queueSlot === 0, c.basket.length, c.isVip);

        if (distToSlot > 0.35) {
          c.rig.setMoodPose(rushActive ? 'rush_lean' : 'normal');
          c.rig.setAngerBlush(visuals.blushLevel * 0.5);
          c.setPathTo(slotPos.x, slotPos.z);
          c.stepMovement(moveDt);
        } else {
          c.rig.setMoodPose(visuals.mood);
          c.rig.setAngerBlush(visuals.blushLevel);
          c.rig.faceDirection(1, 0, dt);
          c.rig.updateAnimation(dt, 0, true);
          c.syncCartAnimation();

          // Stage escalation pop-in gag when crossing into Heated (Stage 2) or Full Steam (Stage 3)!
          if (stage > prevStage && stage >= 2) {
            const p = c.rig.group.position;
            if (visuals.icon) {
              this.vfx.spawnComicIcon(p.x + 0.38, 3.22, p.z - 0.12, visuals.icon);
            }
            this.vfx.spawnSteamPuff(p.x, 2.2, p.z, 0xfca5a5);
            c.rig.playEmote('startle_jump', 0.36);
            this.sound.playEmoteSteam();
          }

          if (visuals.steamRatePerSec > 0 && Math.random() < dt * visuals.steamRatePerSec) {
            const p = c.rig.group.position;
            this.vfx.spawnSteamPuff(p.x, 2.2, p.z, stage === 3 ? 0xf87171 : 0xfca5a5);
            if (stage === 3 && Math.random() < 0.4) {
              this.vfx.spawnComicIcon(p.x + 0.38, 3.25, p.z - 0.12, 'anger_vein');
            }
          }

          // Periodic randomized line-hopping, peeking over the queue, or heated stomping!
          c.queueEmoteCooldown -= dt;
          if (c.queueEmoteCooldown <= 0) {
            c.queueEmoteCooldown = getNextQueueEmoteDelay(stage);
            const queueRoll = pickQueueIdleEmote(stage, c.lastEmote);
            this.applyShopperEmoteRoll(c, queueRoll, 1.0);
          }

          if (c.queueSlot === 0) {
            c.state = 'PAYING';
          } else {
            c.state = 'QUEUEING_CHECKOUT';
          }

          if (c.emoteBubbleLockSec <= 0) {
            c.rig.setBubble(visuals.bubbleText, visuals.bubbleBg, visuals.bubbleColor);
          }
        }

        c.patienceSec -= dt;
        if (c.patienceSec <= 0) {
          c.rig.setMoodPose('normal');
          c.rig.setAngerBlush(0.45);
          c.rig.playEmote('startle_jump', 0.38);
          c.rig.setBubble('HMPH!', '#fee2e2', '#b91c1c');
          const p = c.rig.group.position;
          this.vfx.spawnComicIcon(p.x + 0.38, 3.22, p.z - 0.12, 'anger_vein');
          this.sound.playEmoteSteam();
          callbacks.onCustomerLeftUnhappy('Long checkout line');
          c.state = 'LEAVING';
          c.setPathTo(this.world.exitPoint.x, this.world.exitPoint.z + 2.5);
        }
      } else if (c.state === 'LEAVING') {
        c.rig.setMoodPose('normal');
        c.rig.setAngerBlush(0);
        const { arrived } = c.stepMovement(moveDt);
        if (arrived) {
          this.scene.remove(c.rig.group);
          c.dispose();
          this.customers.splice(i, 1);
        }
      }
    }

    // Touch unused parameter to keep TS clean
    void fever2x;
  }

  public processCheckoutScan(
    laneIndex: number,
    dt: number,
    speedMultiplier: number,
    save: SaveState,
    fever2x: boolean,
    callbacks: CustomerCheckoutCallback,
  ): boolean {
    const front = this.getFrontPayingCustomer(laneIndex);
    if (!front || front.state !== 'PAYING') return false;

    const lane = this.world.checkouts[laneIndex];
    const dist = Math.hypot(
      front.rig.group.position.x - lane.customerStand.x,
      front.rig.group.position.z - lane.customerStand.z,
    );
    if (dist > 0.72) return false;

    const scanTime = Math.max(0.28, (0.45 + front.basket.length * 0.22) / speedMultiplier);
    front.scanProgress += dt;

    const lightMat = lane.scannerLight.material as THREE.MeshStandardMaterial;
    lightMat.emissiveIntensity = 1.3;
    if (lane.laserFlashTimer <= 0.04) {
      this.world.triggerCheckoutScanFlash(laneIndex);
    }

    if (front.scanProgress >= scanTime) {
      lightMat.emissiveIntensity = 0.6;
      this.world.triggerCheckoutScanFlash(laneIndex);
      const remodelLevel = save.upgrades.storeRemodel ?? 0;
      const extraMult = getEffectivePriceMultiplier(save);
      let totalRevenue = 0;
      let satDelta = 0.85;
      for (const item of front.basket) {
        const tier = save.priceTiers[item];
        const plotMult = getDepartmentPlotMultiplier(save, item);
        const trendPriceMult =
          this.activeTrend && this.activeTrend.featuredDepts.includes(item)
            ? this.activeTrend.priceBonusMult
            : 1.0;
        totalRevenue += getRetailPrice(
          item,
          tier,
          save.level,
          front.isVip,
          remodelLevel,
          save.activeWorldId,
          extraMult * plotMult * trendPriceMult,
        );
        satDelta += PRICE_TIER_CONFIG[tier].satisfactionDelta;
      }

      // Apply shopper archetype tip bonus & Cross-Aisle Combo Basket Synergy!
      const avgTipMult = front.tipMultiplierSum / Math.max(1, front.tipMultiplierSamples);
      const combo = evaluateBasketComboBonus(front.basket);
      totalRevenue = Math.max(1, Math.round(totalRevenue * avgTipMult * combo.bonusMultiplier));
      if (fever2x) totalRevenue *= 2;
      if (combo.bundle) {
        satDelta += 1.4;
      }

      this.sound.playScannerBeep();
      this.sound.playCash();
      this.world.addCashToCheckout(laneIndex, totalRevenue);
      this.vfx.spawnCashSparkle(lane.cashPilePos.x, 0.85, lane.cashPilePos.z);
      this.vfx.spawnFloatingText(
        lane.counterX,
        2.3,
        lane.counterZ,
        combo.bundle ? `COMBO +$${totalRevenue}!` : `+$${totalRevenue}`,
        combo.bundle ? '#a855f7' : front.isVip ? '#f59e0b' : '#22c55e',
      );

      callbacks.onSaleCompleted(
        laneIndex,
        totalRevenue,
        [...front.basket],
        front.isVip,
        satDelta,
        combo.bundle?.name ?? null,
      );

      // Clear any impatience blush & launch randomized post-checkout victory spin, flip, or dance!
      front.impatienceStage = 0;
      front.rig.setMoodPose('normal');
      front.rig.setAngerBlush(0);
      const victoryRoll = pickCheckoutVictoryEmote(front.isVip, front.lastEmote);
      this.applyShopperEmoteRoll(front, victoryRoll, 1.5);

      front.state = 'LEAVING';
      front.setPathTo(this.world.exitPoint.x + (Math.random() - 0.5) * 2.2, this.world.exitPoint.z + 2.4);
      return true;
    }

    return false;
  }

  public hasPayingCustomer(laneIndex: number): boolean {
    const front = this.getFrontPayingCustomer(laneIndex);
    return Boolean(front && front.state === 'PAYING');
  }

  public getCheckoutScanRatio(laneIndex: number, speedMultiplier: number): number {
    const front = this.getFrontPayingCustomer(laneIndex);
    if (!front || front.state !== 'PAYING') return 0;
    const lane = this.world.checkouts[laneIndex];
    const dist = Math.hypot(
      front.rig.group.position.x - lane.customerStand.x,
      front.rig.group.position.z - lane.customerStand.z,
    );
    if (dist > 0.72) return 0;
    const scanTime = Math.max(0.28, (0.45 + front.basket.length * 0.22) / speedMultiplier);
    return Math.min(1, Math.max(0.08, front.scanProgress / scanTime));
  }

  private advanceToNextShelf(c: MarketCustomer): void {
    if (c.shoppingList.length > 0) {
      const nextDept = c.shoppingList.shift()!;
      const def = getDepartmentDef(nextDept);
      c.currentTargetDept = nextDept;
      c.state = 'BROWSING';
      c.setPathTo(def.shopperStandX, def.shopperStandZ + (Math.random() - 0.5) * 0.7);
      return;
    }

    if (c.basket.length === 0) {
      c.state = 'LEAVING';
      c.setPathTo(this.world.exitPoint.x, this.world.exitPoint.z + 2.4);
      return;
    }

    let chosenLane = this.world.checkouts[0];
    let bestLoad = Infinity;
    for (const lane of this.world.checkouts) {
      if (!lane.unlocked) continue;
      let load = 0;
      for (let i = 0; i < this.customers.length; i++) {
        const other = this.customers[i];
        if (
          other.targetLaneIndex === lane.index &&
          (other.state === 'QUEUEING_CHECKOUT' || other.state === 'PAYING')
        ) {
          load++;
        }
      }
      if (load < bestLoad) {
        bestLoad = load;
        chosenLane = lane;
      }
    }

    c.targetLaneIndex = chosenLane.index;
    c.state = 'QUEUEING_CHECKOUT';
    c.queueSlot = bestLoad;
    const pt = chosenLane.queuePoints[Math.min(c.queueSlot, chosenLane.queuePoints.length - 1)];
    c.setPathTo(pt.x, pt.z);
  }

  private recomputeQueues(): void {
    // Zero-allocation single-pass queue indexing (avoids 240+ array allocations/sec!)
    this.laneQueueCounts.fill(0);
    for (let i = 0; i < this.customers.length; i++) {
      const c = this.customers[i];
      if (c.state === 'QUEUEING_CHECKOUT' || c.state === 'PAYING') {
        const idx = c.targetLaneIndex;
        c.queueSlot = this.laneQueueCounts[idx] ?? 0;
        this.laneQueueCounts[idx] = c.queueSlot + 1;
      }
    }
  }

  public isAnyoneNearDoor(): boolean {
    for (const c of this.customers) {
      const p = c.rig.group.position;
      if (Math.hypot(p.x - -1.8, p.z - 9.2) < 2.6) return true;
    }
    return false;
  }

  public clearAll(): void {
    for (const c of this.customers) {
      this.scene.remove(c.rig.group);
      c.dispose();
    }
    this.customers.length = 0;
  }
}
