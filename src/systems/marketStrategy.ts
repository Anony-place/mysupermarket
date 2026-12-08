import { DepartmentId, PriceTier, SaveState } from '../game/types';
import { DEPARTMENT_DEFS, getDepartmentDef } from './marketEconomy';

export type ShopperArchetype = 'bargain' | 'trend' | 'bulk' | 'vip';

export interface MarketTrendDef {
  id: string;
  title: string;
  subtitle: string;
  accentHex: string;
  featuredDepts: DepartmentId[];
  demandMult: number;
  priceBonusMult: number;
  wholesaleDiscountPct: number; // e.g. 0.30 = 30% cheaper wholesale crates
}

export interface ActiveMarketTrendState {
  id: string;
  title: string;
  subtitle: string;
  accentHex: string;
  featuredDepts: DepartmentId[];
  demandMult: number;
  priceBonusMult: number;
  wholesaleDiscountPct: number;
  remainingSec: number;
  maxSec: number;
}

export interface ComboBundleDef {
  id: string;
  name: string;
  primary: DepartmentId[];
  secondary: DepartmentId[];
  bonusPct: number; // e.g. 0.25 = +25% bonus on checkout basket
}

export interface QualityInspectionReport {
  grade: 'A+' | 'A' | 'B' | 'C';
  score: number; // 0..100
  cleanScore: number;
  stockScore: number;
  serviceScore: number;
  cashBonus: number;
  reputationDelta: number;
  summary: string;
}

export interface ShopperPurchaseDecision {
  accepted: boolean;
  reason: 'ok' | 'too_expensive' | 'love_deal' | 'trend_hit' | 'vip_luxury';
  tipMultiplier: number;
  satisfactionDelta: number;
  extraGrabChance: number;
  bubbleText?: string;
}

export const MARKET_TREND_DURATION_SEC = 68;
export const INSPECTION_INTERVAL_SEC = 115;

export const MARKET_TREND_DEFS: MarketTrendDef[] = [
  {
    id: 'fresh_harvest',
    title: 'Fresh Harvest Morning',
    subtitle: 'Produce, Dairy & Flowers sell +35% higher · 30% off wholesale!',
    accentHex: '#16a34a',
    featuredDepts: ['grocery', 'dairy', 'flowers'],
    demandMult: 1.5,
    priceBonusMult: 1.35,
    wholesaleDiscountPct: 0.3,
  },
  {
    id: 'heatwave_drinks',
    title: 'Heatwave Drink Rush',
    subtitle: 'Beverages, Smoothies, Frozen & Gelato surge +35%!',
    accentHex: '#0284c7',
    featuredDepts: ['beverages', 'smoothie', 'frozen', 'gelato'],
    demandMult: 1.55,
    priceBonusMult: 1.35,
    wholesaleDiscountPct: 0.3,
  },
  {
    id: 'cafe_bakery_craze',
    title: 'Bakery & Espresso Craze',
    subtitle: 'Croissants, Donuts, Espresso & Snacks pay +40%!',
    accentHex: '#d97706',
    featuredDepts: ['croissant', 'donuts', 'espresso', 'snacks'],
    demandMult: 1.5,
    priceBonusMult: 1.4,
    wholesaleDiscountPct: 0.25,
  },
  {
    id: 'family_dinner_run',
    title: 'Family Dinner Stock-Up',
    subtitle: 'Produce, Dairy, Household, Pizza & Burgers in high demand!',
    accentHex: '#ea580c',
    featuredDepts: ['grocery', 'dairy', 'household', 'pizza', 'burgers'],
    demandMult: 1.45,
    priceBonusMult: 1.3,
    wholesaleDiscountPct: 0.3,
  },
  {
    id: 'weekend_treat_boom',
    title: 'Weekend Treat & Gift Wave',
    subtitle: 'Snacks, Sushi, Toys, Electronics & Luxury Gifts pay +40%!',
    accentHex: '#9333ea',
    featuredDepts: ['snacks', 'sushi', 'toys', 'electronics', 'jewelry', 'sneakers', 'perfume'],
    demandMult: 1.5,
    priceBonusMult: 1.4,
    wholesaleDiscountPct: 0.25,
  },
];

export const COMBO_BUNDLES: ComboBundleDef[] = [
  {
    id: 'fresh_refresh',
    name: 'Fresh & Fizzy Combo',
    primary: ['grocery'],
    secondary: ['beverages', 'smoothie'],
    bonusPct: 0.25,
  },
  {
    id: 'morning_cafe',
    name: 'Morning Cafe Bundle',
    primary: ['croissant', 'donuts', 'dairy'],
    secondary: ['espresso', 'smoothie'],
    bonusPct: 0.3,
  },
  {
    id: 'movie_night',
    name: 'Movie Night Pack',
    primary: ['snacks'],
    secondary: ['beverages', 'frozen', 'gelato'],
    bonusPct: 0.25,
  },
  {
    id: 'foodcourt_feast',
    name: 'Food Court Feast',
    primary: ['pizza', 'burgers', 'sushi'],
    secondary: ['beverages', 'gelato', 'smoothie'],
    bonusPct: 0.35,
  },
  {
    id: 'home_essentials',
    name: 'Family Pantry Bundle',
    primary: ['household'],
    secondary: ['grocery', 'dairy', 'frozen'],
    bonusPct: 0.25,
  },
  {
    id: 'gift_splurge',
    name: 'Boutique Gift Set',
    primary: ['flowers', 'toys'],
    secondary: ['jewelry', 'perfume', 'sneakers', 'electronics'],
    bonusPct: 0.35,
  },
];

/**
 * Picks the next neighborhood Market Trend filtered to trends that match at least one unlocked department.
 */
export function pickNextMarketTrend(
  unlockedZones: string[],
  previousTrendId: string | null = null,
  rng: () => number = Math.random,
): ActiveMarketTrendState | null {
  const unlockedDeptIds = new Set<DepartmentId>(
    DEPARTMENT_DEFS.filter((d) => unlockedZones.includes(d.zoneId)).map((d) => d.id),
  );
  if (unlockedDeptIds.size === 0) return null;

  const eligible = MARKET_TREND_DEFS.filter((t) =>
    t.featuredDepts.some((deptId) => unlockedDeptIds.has(deptId)),
  );
  if (eligible.length === 0) return null;

  const nonRepeating =
    eligible.length > 1 && previousTrendId
      ? eligible.filter((t) => t.id !== previousTrendId)
      : eligible;
  const chosen = nonRepeating[Math.floor(rng() * nonRepeating.length) % nonRepeating.length];
  const activeFeatured = chosen.featuredDepts.filter((d) => unlockedDeptIds.has(d));

  return {
    ...chosen,
    featuredDepts: activeFeatured.length > 0 ? activeFeatured : chosen.featuredDepts,
    remainingSec: MARKET_TREND_DURATION_SEC,
    maxSec: MARKET_TREND_DURATION_SEC,
  };
}

/**
 * Computes wholesale crate cost factoring in active Market Trend supplier discounts.
 */
export function getEffectiveWholesaleCrateCost(
  deptId: DepartmentId,
  activeTrend: ActiveMarketTrendState | null,
): { cost: number; baseCost: number; discountPct: number } {
  const def = getDepartmentDef(deptId);
  const baseCost = def.wholesaleUnitCost * def.crateBatchSize;
  const onSale = Boolean(activeTrend && activeTrend.featuredDepts.includes(deptId));
  const discountPct = onSale && activeTrend ? activeTrend.wholesaleDiscountPct : 0;
  const cost = Math.max(4, Math.round(baseCost * (1 - discountPct)));
  return { cost, baseCost, discountPct };
}

/**
 * Rolls a distinct shopper archetype with real mechanical preferences.
 */
export function rollShopperArchetype(
  isVip: boolean,
  hasActiveTrend: boolean,
  unlockedDeptCount: number,
  rng: () => number = Math.random,
): ShopperArchetype {
  if (isVip) return 'vip';
  const r = rng();
  if (hasActiveTrend && r < 0.34) return 'trend';
  if (unlockedDeptCount >= 2 && r < 0.64) return 'bulk';
  return 'bargain';
}

export function getArchetypeLabel(archetype: ShopperArchetype): string {
  switch (archetype) {
    case 'bargain':
      return 'DEAL HUNTER';
    case 'trend':
      return 'TREND FAN';
    case 'bulk':
      return 'BULK FAMILY';
    case 'vip':
      return 'VIP 3x!';
  }
}

/**
 * Evaluates a shopper's actual purchasing decision at a shelf based on archetype, price tier,
 * active Market Trend, and Spotlight Aisle promo.
 * Introduces real price elasticity: Bargain Hunters walk away from overpriced Luxury staples!
 */
export function evaluateShopperPurchaseDecision(
  archetype: ShopperArchetype,
  priceTier: PriceTier,
  isTrending: boolean,
  isSpotlight: boolean,
  rng: () => number = Math.random,
): ShopperPurchaseDecision {
  // Bargain Hunters refuse non-spotlight, non-trending Luxury pricing most of the time!
  if (archetype === 'bargain' && priceTier === 'luxury' && !isTrending && !isSpotlight) {
    if (rng() < 0.78) {
      return {
        accepted: false,
        reason: 'too_expensive',
        tipMultiplier: 1.0,
        satisfactionDelta: -2.4,
        extraGrabChance: 0,
        bubbleText: 'TOO PRICEY!',
      };
    }
  }

  // Bulk families also balk occasionally at Luxury prices unless trending
  if (archetype === 'bulk' && priceTier === 'luxury' && !isTrending && rng() < 0.38) {
    return {
      accepted: false,
      reason: 'too_expensive',
      tipMultiplier: 1.0,
      satisfactionDelta: -1.6,
      extraGrabChance: 0,
      bubbleText: 'OVERPRICED!',
    };
  }

  // Bargain Hunters love Discount & Spotlight deals -> bonus impulse grab!
  if (archetype === 'bargain' && (priceTier === 'discount' || isSpotlight)) {
    return {
      accepted: true,
      reason: 'love_deal',
      tipMultiplier: 1.08,
      satisfactionDelta: 1.8,
      extraGrabChance: 0.42,
      bubbleText: 'STEAL DEAL!',
    };
  }

  // Trend Chasers pay a strong tip bonus on Active Market Trend goods!
  if (archetype === 'trend' && isTrending) {
    return {
      accepted: true,
      reason: 'trend_hit',
      tipMultiplier: 1.3,
      satisfactionDelta: 2.0,
      extraGrabChance: 0.25,
      bubbleText: 'TRENDING!',
    };
  }

  // VIP Connoisseurs actually appreciate Premium & Luxury presentation
  if (archetype === 'vip' && (priceTier === 'premium' || priceTier === 'luxury')) {
    return {
      accepted: true,
      reason: 'vip_luxury',
      tipMultiplier: 1.2,
      satisfactionDelta: 2.2,
      extraGrabChance: 0.2,
      bubbleText: 'EXQUISITE!',
    };
  }

  return {
    accepted: true,
    reason: 'ok',
    tipMultiplier: isTrending ? 1.15 : 1.0,
    satisfactionDelta: isSpotlight ? 0.9 : 0.4,
    extraGrabChance: isSpotlight ? 0.22 : 0.06,
  };
}

/**
 * Checks whether a customer's checkout basket triggers a Cross-Aisle Combo Synergy Bonus!
 */
export function evaluateBasketComboBonus(basket: DepartmentId[]): {
  bundle: ComboBundleDef | null;
  bonusMultiplier: number;
} {
  if (basket.length < 2) return { bundle: null, bonusMultiplier: 1.0 };
  const set = new Set<DepartmentId>(basket);
  let best: ComboBundleDef | null = null;
  for (const combo of COMBO_BUNDLES) {
    const hasPrimary = combo.primary.some((d) => set.has(d));
    const hasSecondary = combo.secondary.some((d) => set.has(d));
    if (hasPrimary && hasSecondary) {
      if (!best || combo.bonusPct > best.bonusPct) {
        best = combo;
      }
    }
  }
  return {
    bundle: best,
    bonusMultiplier: best ? 1 + best.bonusPct : 1.0,
  };
}

/**
 * Evaluates a live Neighborhood Quality & Freshness Inspection based on real store state.
 */
export function evaluateQualityInspection(
  save: SaveState,
  activeSpills: number,
  activeLitter: number,
): QualityInspectionReport {
  const unlockedDepts = DEPARTMENT_DEFS.filter((d) => save.unlockedZones.includes(d.zoneId));
  const stockedDepts = unlockedDepts.filter((d) => (save.shelfStock[d.id] ?? 0) > 0).length;
  const stockRatio = unlockedDepts.length > 0 ? stockedDepts / unlockedDepts.length : 1;

  const messPenalty = activeSpills * 18 + activeLitter * 11;
  const cleanScore = Math.max(0, Math.min(100, Math.round(save.cleanliness - messPenalty)));
  const stockScore = Math.round(stockRatio * 100);
  const serviceScore = Math.max(0, Math.min(100, Math.round(save.satisfaction)));

  const score = Math.round(cleanScore * 0.38 + stockScore * 0.37 + serviceScore * 0.25);
  const scale = 1 + save.level * 0.35 + unlockedDepts.length * 0.25;

  if (score >= 88) {
    const cashBonus = Math.round(75 * scale);
    return {
      grade: 'A+',
      score,
      cleanScore,
      stockScore,
      serviceScore,
      cashBonus,
      reputationDelta: 28,
      summary: `Spotless floors & full shelves! +$${cashBonus} Quality Grant`,
    };
  }
  if (score >= 72) {
    const cashBonus = Math.round(45 * scale);
    return {
      grade: 'A',
      score,
      cleanScore,
      stockScore,
      serviceScore,
      cashBonus,
      reputationDelta: 15,
      summary: `Great store standards! +$${cashBonus} Inspection Bonus`,
    };
  }
  if (score >= 52) {
    const cashBonus = Math.round(18 * scale);
    return {
      grade: 'B',
      score,
      cleanScore,
      stockScore,
      serviceScore,
      cashBonus,
      reputationDelta: 4,
      summary: `Decent checkup (+$${cashBonus}) — restock empty aisles for A+!`,
    };
  }

  return {
    grade: 'C',
    score,
    cleanScore,
    stockScore,
    serviceScore,
    cashBonus: 0,
    reputationDelta: -12,
    summary: 'Needs work! Clean spills/litter & restock shelves before next checkup.',
  };
}
