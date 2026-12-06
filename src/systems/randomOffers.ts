import {
  DepartmentId,
  RandomOfferKind,
  RandomOfferState,
  SaveState,
  UpgradeKey,
} from '../game/types';
import {
  DEPARTMENT_DEFS,
  UPGRADE_CONFIGS,
  getShelfCapacity,
  getStoreStageInfo,
  getUpgradeCost,
} from './marketEconomy';

export const RANDOM_OFFER_DURATION_SEC = 20;
export const RANDOM_OFFER_MIN_COOLDOWN_SEC = 24;
export const RANDOM_OFFER_MAX_COOLDOWN_SEC = 36;

/** Safe open floor coordinates inside the main hall & unlocked wings where random offer pedestals never block fixtures. */
export const RANDOM_OFFER_SPOTS: { x: number; z: number; reqZone?: string }[] = [
  { x: -2.8, z: 3.6 },
  { x: 2.8, z: 1.2 },
  { x: -3.2, z: -1.4 },
  { x: 2.6, z: -2.4 },
  { x: -3.2, z: -5.4 },
  { x: 2.8, z: 6.2 },
  { x: -12.4, z: -0.4, reqZone: 'expand_bakery' },
  { x: -6.4, z: 13.6, reqZone: 'expand_cafe' },
  { x: -24.4, z: 2.4, reqZone: 'expand_foodcourt' },
  { x: 14.4, z: -8.8, reqZone: 'expand_galleria' },
];

export function pickRandomOfferSpot(
  save: SaveState,
  playerX: number,
  playerZ: number,
  rng: () => number = Math.random,
): { x: number; z: number } {
  const valid = RANDOM_OFFER_SPOTS.filter(
    (spot) =>
      (!spot.reqZone || save.unlockedZones.includes(spot.reqZone as SaveState['unlockedZones'][number])) &&
      Math.hypot(spot.x - playerX, spot.z - playerZ) >= 2.8,
  );
  const pool = valid.length > 0 ? valid : RANDOM_OFFER_SPOTS.slice(0, 6);
  const chosen = pool[Math.floor(rng() * pool.length) % pool.length];
  return { x: chosen.x, z: chosen.z };
}

export function getRandomOfferCooldownSec(rng: () => number = Math.random): number {
  return (
    RANDOM_OFFER_MIN_COOLDOWN_SEC +
    rng() * (RANDOM_OFFER_MAX_COOLDOWN_SEC - RANDOM_OFFER_MIN_COOLDOWN_SEC)
  );
}

/**
 * Generates an authentic My Perfect Hotel / Pizza Ready! style dynamic random offer:
 * either a flash-discounted permanent upgrade (30% OFF) or a free temporary power-up / supply drop.
 */
export function generateRandomOffer(
  save: SaveState,
  offerId: number,
  playerX: number,
  playerZ: number,
  rng: () => number = Math.random,
  forcedKind?: RandomOfferKind,
): RandomOfferState {
  const spot = pickRandomOfferSpot(save, playerX, playerZ, rng);
  const stage = getStoreStageInfo(save.unlockedZones).stageNumber;

  // Find eligible non-maxed upgrades that make sense for the current store progress
  const eligibleUpgrades = UPGRADE_CONFIGS.filter((cfg) => {
    const lvl = save.upgrades[cfg.key] ?? 0;
    if (lvl >= cfg.maxLevel) return false;
    // Don't offer staffSpeed before player has hired at least 1 staff member
    if (
      cfg.key === 'staffSpeed' &&
      !save.unlockedZones.some((z) => z.startsWith('staff_'))
    ) {
      return false;
    }
    // Don't offer storeRemodel during tiny stage 1-2 starter shop
    if (cfg.key === 'storeRemodel' && stage < 3) return false;
    return true;
  });

  // Weight 42% toward flash-discounted permanent upgrades (when eligible), 58% toward free live boosts/drops!
  let kind: RandomOfferKind;
  if (forcedKind) {
    kind = forcedKind;
  } else {
    const roll = rng();
    if (eligibleUpgrades.length > 0 && roll < 0.42) {
      kind = 'upgrade_discount';
    } else if (roll < 0.56) {
      kind = 'temp_speed';
    } else if (roll < 0.70) {
      kind = 'temp_carry';
    } else if (roll < 0.81) {
      kind = 'temp_magnet';
    } else if (roll < 0.90) {
      kind = 'free_stock_drop';
    } else if (roll < 0.96) {
      kind = 'temp_fever';
    } else {
      kind = 'investor_briefcase';
    }
  }

  if (kind === 'upgrade_discount' && eligibleUpgrades.length > 0) {
    // Prefer upgrades the player is close to affording (or cheapest ones) so flash offers feel exciting & attainable!
    const sorted = [...eligibleUpgrades].sort((a, b) => {
      const ca = getUpgradeCost(a.key, save.upgrades[a.key] ?? 0);
      const cb = getUpgradeCost(b.key, save.upgrades[b.key] ?? 0);
      return ca - cb;
    });
    const topPool = sorted.slice(0, Math.min(3, sorted.length));
    const picked = topPool[Math.floor(rng() * topPool.length) % topPool.length];
    const curLevel = save.upgrades[picked.key] ?? 0;
    const baseCost = getUpgradeCost(picked.key, curLevel);
    const discountedCost = Math.max(25, Math.round(baseCost * 0.7));

    return {
      id: offerId,
      kind: 'upgrade_discount',
      title: `${picked.label} Lv.${curLevel + 1}`,
      subtitle: `Flash Deal (-30%) · ${picked.description}`,
      badgeLabel: '30% OFF',
      cost: discountedCost,
      originalCost: baseCost,
      upgradeKey: picked.key,
      accentHex: '#f59e0b',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  if (kind === 'temp_speed') {
    return {
      id: offerId,
      kind: 'temp_speed',
      title: 'Turbo Shoes Boost',
      subtitle: 'FREE +55% sprint speed for 22 seconds!',
      badgeLabel: 'FREE BOOST',
      cost: 0,
      accentHex: '#0ea5e9',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  if (kind === 'temp_carry') {
    return {
      id: offerId,
      kind: 'temp_carry',
      title: 'Super Hands +6',
      subtitle: 'FREE +6 extra carry stack for 25 seconds!',
      badgeLabel: 'FREE BOOST',
      cost: 0,
      accentHex: '#8b5cf6',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  if (kind === 'temp_magnet') {
    return {
      id: offerId,
      kind: 'temp_magnet',
      title: 'Cash Vacuum Magnet',
      subtitle: 'FREE wide cash pickup aura for 22 seconds!',
      badgeLabel: 'FREE BOOST',
      cost: 0,
      accentHex: '#10b981',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  if (kind === 'temp_fever') {
    return {
      id: offerId,
      kind: 'temp_fever',
      title: '2× Happy Hour Rush',
      subtitle: 'FREE double cash on every sale for 16 seconds!',
      badgeLabel: '2× CASH',
      cost: 0,
      accentHex: '#ef4444',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  if (kind === 'free_stock_drop') {
    return {
      id: offerId,
      kind: 'free_stock_drop',
      title: 'Express Stock Drop',
      subtitle: 'FREE +5 fresh items stocked to your lowest shelves!',
      badgeLabel: 'FREE STOCK',
      cost: 0,
      accentHex: '#06b6d4',
      remainingSec: RANDOM_OFFER_DURATION_SEC,
      maxSec: RANDOM_OFFER_DURATION_SEC,
      x: spot.x,
      z: spot.z,
    };
  }

  // investor_briefcase — scaled cleanly to current stage so it never breaks pacing!
  const grantCash = Math.round(25 + (stage - 1) * 32 + (save.level - 1) * 8);
  return {
    id: offerId,
    kind: 'investor_briefcase',
    title: `VIP Tip Briefcase (+$${grantCash})`,
    subtitle: 'Bonus cash grant from a happy VIP shopper!',
    badgeLabel: `+$${grantCash}`,
    cost: 0,
    rewardCash: grantCash,
    accentHex: '#eab308',
    remainingSec: RANDOM_OFFER_DURATION_SEC,
    maxSec: RANDOM_OFFER_DURATION_SEC,
    x: spot.x,
    z: spot.z,
  };
}

export interface ClaimRandomOfferResult {
  claimed: boolean;
  reason?: 'insufficient_cash' | 'already_maxed';
  spentCash: number;
  rewardCash: number;
  restockedDepts: DepartmentId[];
  upgradedKey?: UpgradeKey;
  boosterGranted?: 'turbo_speed' | 'cash_magnet' | 'fever_2x' | 'mega_carry';
  summaryTitle: string;
  summaryDetail: string;
}

/**
 * Pure state-mutation handler for claiming an active Random Offer (called by both walking onto the 3D pedestal
 * and clicking the HUD side offer card).
 */
export function applyRandomOfferClaim(
  save: SaveState,
  offer: RandomOfferState,
): ClaimRandomOfferResult {
  if (offer.kind === 'upgrade_discount' && offer.upgradeKey) {
    const cfg = UPGRADE_CONFIGS.find((u) => u.key === offer.upgradeKey);
    const curLvl = save.upgrades[offer.upgradeKey] ?? 0;
    if (!cfg || curLvl >= cfg.maxLevel) {
      return {
        claimed: false,
        reason: 'already_maxed',
        spentCash: 0,
        rewardCash: 0,
        restockedDepts: [],
        summaryTitle: 'Already Maxed',
        summaryDetail: 'This upgrade is already at maximum level.',
      };
    }
    if (save.cash < offer.cost) {
      return {
        claimed: false,
        reason: 'insufficient_cash',
        spentCash: 0,
        rewardCash: 0,
        restockedDepts: [],
        summaryTitle: 'Need More Cash',
        summaryDetail: `Collect $${Math.ceil(offer.cost - save.cash)} more to grab this -30% deal!`,
      };
    }
    save.cash -= offer.cost;
    save.totalExpenses += offer.cost;
    save.dailyExpenses += offer.cost;
    save.upgrades[offer.upgradeKey] = curLvl + 1;
    return {
      claimed: true,
      spentCash: offer.cost,
      rewardCash: 0,
      restockedDepts: [],
      upgradedKey: offer.upgradeKey,
      summaryTitle: `${cfg.label} Lv.${curLvl + 1}!`,
      summaryDetail: `Grabbed flash deal for $${offer.cost} (saved $${(offer.originalCost ?? offer.cost) - offer.cost})!`,
    };
  }

  if (offer.kind === 'investor_briefcase') {
    const cash = offer.rewardCash ?? 30;
    save.cash += cash;
    save.totalRevenue += cash;
    save.dailyRevenue += cash;
    return {
      claimed: true,
      spentCash: 0,
      rewardCash: cash,
      restockedDepts: [],
      summaryTitle: `VIP Tip Briefcase!`,
      summaryDetail: `+$${cash} added to your register!`,
    };
  }

  if (offer.kind === 'free_stock_drop') {
    const unlockedDepts = DEPARTMENT_DEFS.filter((d) => save.unlockedZones.includes(d.zoneId));
    // Sort lowest stock ratio first and add up to 5 units across top 3 needing shelves
    unlockedDepts.sort((a, b) => {
      const capA = getShelfCapacity(a.id, save.upgrades.shelfCapacity);
      const capB = getShelfCapacity(b.id, save.upgrades.shelfCapacity);
      return (save.shelfStock[a.id] ?? 0) / capA - (save.shelfStock[b.id] ?? 0) / capB;
    });
    const restockedDepts: DepartmentId[] = [];
    for (const d of unlockedDepts.slice(0, 3)) {
      const cap = getShelfCapacity(d.id, save.upgrades.shelfCapacity);
      const cur = save.shelfStock[d.id] ?? 0;
      if (cur < cap) {
        save.shelfStock[d.id] = Math.min(cap, cur + 5);
        restockedDepts.push(d.id);
      } else {
        save.warehouseStock[d.id] = Math.min(250, (save.warehouseStock[d.id] ?? 0) + 5);
        restockedDepts.push(d.id);
      }
    }
    return {
      claimed: true,
      spentCash: 0,
      rewardCash: 0,
      restockedDepts,
      summaryTitle: 'Express Stock Drop!',
      summaryDetail: 'Fresh crates restocked straight onto your shelves!',
    };
  }

  if (offer.kind === 'temp_speed') {
    return {
      claimed: true,
      spentCash: 0,
      rewardCash: 0,
      restockedDepts: [],
      boosterGranted: 'turbo_speed',
      summaryTitle: 'Turbo Shoes Active!',
      summaryDetail: '+55% movement speed for 22 seconds!',
    };
  }

  if (offer.kind === 'temp_carry') {
    return {
      claimed: true,
      spentCash: 0,
      rewardCash: 0,
      restockedDepts: [],
      boosterGranted: 'mega_carry',
      summaryTitle: 'Super Hands Active!',
      summaryDetail: '+6 extra carry stack for 25 seconds!',
    };
  }

  if (offer.kind === 'temp_magnet') {
    return {
      claimed: true,
      spentCash: 0,
      rewardCash: 0,
      restockedDepts: [],
      boosterGranted: 'cash_magnet',
      summaryTitle: 'Cash Vacuum Active!',
      summaryDetail: 'Wide auto-pickup cash aura for 22 seconds!',
    };
  }

  return {
    claimed: true,
    spentCash: 0,
    rewardCash: 0,
    restockedDepts: [],
    boosterGranted: 'fever_2x',
    summaryTitle: '2× Happy Hour Active!',
    summaryDetail: 'Double cash on every sale for 16 seconds!',
  };
}
