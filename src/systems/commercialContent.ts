import {
  DailyPerkId,
  DailyQuest,
  PetId,
  QuestMetric,
  SaveState,
  SkinId,
  ThemeId,
  WorldId,
} from '../game/types';
import { HatStyle } from '../entities/CharacterRig';

export interface WorldBiomeDef {
  id: WorldId;
  name: string;
  subtitle: string;
  marqueeTitle: string;
  marqueeSub: string;
  unlockCost: number;
  incomeMultiplier: number;
  skyHex: number;
  fogHex: number;
  groundHex: number;
  trimHex: number;
  accentHex: string;
  sunColorHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  sceneryStyle: 'park' | 'beach' | 'skyline';
}

export const WORLD_DEFS: WorldBiomeDef[] = [
  {
    id: 'suburbs',
    name: 'Sunny Suburbs Market',
    subtitle: 'Lush morning park plaza with cozy terracotta bakery & busy Express Drive-Thru.',
    marqueeTitle: 'MY SUPER MART',
    marqueeSub: 'SUNNY SUBURBS · BAKERY · DRIVE-THRU',
    unlockCost: 0,
    incomeMultiplier: 1.0,
    skyHex: 0xcbe8ff,
    fogHex: 0xcbe8ff,
    groundHex: 0x74d680,
    trimHex: 0x0f766e,
    accentHex: '#0f766e',
    sunColorHex: 0xfff8dc,
    sunIntensity: 1.25,
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x8fa88e,
    sceneryStyle: 'park',
  },
  {
    id: 'beach',
    name: 'Sunset Beachfront Resort',
    subtitle: 'Golden-hour boardwalk with swaying palms, ocean horizon & 2.2x tourist payouts!',
    marqueeTitle: 'SUNSET MART RESORT',
    marqueeSub: 'BEACHFRONT · 2.2x EARNINGS · SMOOTHIES',
    unlockCost: 650,
    incomeMultiplier: 2.2,
    skyHex: 0xfde2b8,
    fogHex: 0xfde2b8,
    groundHex: 0xf2d194,
    trimHex: 0x0891b2,
    accentHex: '#0891b2',
    sunColorHex: 0xffd28a,
    sunIntensity: 1.32,
    hemiSkyHex: 0xffedd5,
    hemiGroundHex: 0xc99c68,
    sceneryStyle: 'beach',
  },
  {
    id: 'skyline',
    name: 'Neon Skyline Hyper-Mall',
    subtitle: 'Luxury twilight city flagship surrounded by glowing towers & massive 4.5x VIP spend!',
    marqueeTitle: 'SKYLINE HYPER-MALL',
    marqueeSub: 'DOWNTOWN VIP · 4.5x EARNINGS · LUXURY',
    unlockCost: 2200,
    incomeMultiplier: 4.5,
    skyHex: 0x1e294b,
    fogHex: 0x1e294b,
    groundHex: 0x334155,
    trimHex: 0x7c3aed,
    accentHex: '#7c3aed',
    sunColorHex: 0xf8f0ff,
    sunIntensity: 1.45,
    hemiSkyHex: 0xc7d2fe,
    hemiGroundHex: 0x4c1d95,
    sceneryStyle: 'skyline',
  },
];

export function getWorldDef(id: WorldId): WorldBiomeDef {
  return WORLD_DEFS.find((w) => w.id === id) ?? WORLD_DEFS[0];
}

export function getWorldMultiplier(id: WorldId): number {
  return getWorldDef(id).incomeMultiplier;
}

export interface ManagerSkinDef {
  id: SkinId;
  name: string;
  tagline: string;
  cost: number;
  shirtColor: number;
  pantsColor: number;
  hatColor: number;
  hatStyle: HatStyle;
  swatchHex: string;
}

export const SKIN_DEFS: ManagerSkinDef[] = [
  {
    id: 'classic',
    name: 'Classic Manager',
    tagline: 'Signature teal vest & golden cap',
    cost: 0,
    shirtColor: 0x0f766e,
    pantsColor: 0x0f172a,
    hatColor: 0xf59e0b,
    hatStyle: 'cap',
    swatchHex: '#0f766e',
  },
  {
    id: 'chef',
    name: 'Master Baker',
    tagline: 'Crisp white chef jacket & tall toque',
    cost: 160,
    shirtColor: 0xffffff,
    pantsColor: 0x334155,
    hatColor: 0xf97316,
    hatStyle: 'chef',
    swatchHex: '#f97316',
  },
  {
    id: 'surfer',
    name: 'Resort Host',
    tagline: 'Coral beach polo & turquoise visor',
    cost: 280,
    shirtColor: 0xf97316,
    pantsColor: 0x0369a1,
    hatColor: 0x06b6d4,
    hatStyle: 'visor',
    swatchHex: '#06b6d4',
  },
  {
    id: 'neon',
    name: 'Neon Executive',
    tagline: 'Electric violet blazer & bright trim',
    cost: 480,
    shirtColor: 0x7c3aed,
    pantsColor: 0x0f172a,
    hatColor: 0xec4899,
    hatStyle: 'cap',
    swatchHex: '#7c3aed',
  },
  {
    id: 'cyber',
    name: 'Security Chief',
    tagline: 'Tactical navy uniform & gold badge',
    cost: 650,
    shirtColor: 0x1d4ed8,
    pantsColor: 0x0f172a,
    hatColor: 0x1e3a8a,
    hatStyle: 'security',
    swatchHex: '#1d4ed8',
  },
  {
    id: 'royal',
    name: 'Golden Tycoon',
    tagline: 'Imperial gold suit & sparkling crown',
    cost: 1200,
    shirtColor: 0xf59e0b,
    pantsColor: 0x1e293b,
    hatColor: 0xfbbf24,
    hatStyle: 'crown',
    swatchHex: '#eab308',
  },
];

export function getSkinDef(id: SkinId): ManagerSkinDef {
  return SKIN_DEFS.find((s) => s.id === id) ?? SKIN_DEFS[0];
}

export interface CompanionPetDef {
  id: PetId;
  name: string;
  buffLabel: string;
  cost: number;
  accentHex: string;
  speedMult: number;
  magnetBonusM: number;
  craftSpeedMult: number;
  priceMult: number;
}

export const PET_DEFS: CompanionPetDef[] = [
  {
    id: 'corgi',
    name: 'Sunny Corgi',
    buffLabel: '+15% Sprint Speed',
    cost: 180,
    accentHex: '#f59e0b',
    speedMult: 1.15,
    magnetBonusM: 0,
    craftSpeedMult: 1.0,
    priceMult: 1.0,
  },
  {
    id: 'drone',
    name: 'Cash Drone Bot',
    buffLabel: '+3.5m Cash Magnet',
    cost: 340,
    accentHex: '#0ea5e9',
    speedMult: 1.0,
    magnetBonusM: 3.5,
    craftSpeedMult: 1.0,
    priceMult: 1.0,
  },
  {
    id: 'chefcat',
    name: 'Pastry Chef Cat',
    buffLabel: '+30% Oven & Juice Speed',
    cost: 520,
    accentHex: '#f97316',
    speedMult: 1.05,
    magnetBonusM: 0,
    craftSpeedMult: 1.3,
    priceMult: 1.0,
  },
  {
    id: 'robocart',
    name: 'Golden Robo-Cart',
    buffLabel: '+18% All Sales Prices',
    cost: 900,
    accentHex: '#eab308',
    speedMult: 1.08,
    magnetBonusM: 2.0,
    craftSpeedMult: 1.1,
    priceMult: 1.18,
  },
];

export function getPetBuffs(petId: PetId): {
  speedMult: number;
  magnetBonusM: number;
  craftSpeedMult: number;
  priceMult: number;
} {
  const def = PET_DEFS.find((p) => p.id === petId);
  if (!def) return { speedMult: 1, magnetBonusM: 0, craftSpeedMult: 1, priceMult: 1 };
  return {
    speedMult: def.speedMult,
    magnetBonusM: def.magnetBonusM,
    craftSpeedMult: def.craftSpeedMult,
    priceMult: def.priceMult,
  };
}

export interface StoreThemeDef {
  id: ThemeId;
  name: string;
  tagline: string;
  cost: number;
  trimColor: number;
  accentHex: string;
  metalness: number;
}

export const THEME_DEFS: StoreThemeDef[] = [
  {
    id: 'classic_teal',
    name: 'Fresh Market Teal',
    tagline: 'Bright clean grocery trim',
    cost: 0,
    trimColor: 0x0f766e,
    accentHex: '#0f766e',
    metalness: 0.15,
  },
  {
    id: 'coral_resort',
    name: 'Coral Sunset',
    tagline: 'Warm beachside coral & turquoise',
    cost: 220,
    trimColor: 0xf97316,
    accentHex: '#f97316',
    metalness: 0.2,
  },
  {
    id: 'midnight_luxe',
    name: 'Sapphire Chrome',
    tagline: 'Sleek flagship metallic blue',
    cost: 420,
    trimColor: 0x2563eb,
    accentHex: '#2563eb',
    metalness: 0.55,
  },
  {
    id: 'royal_gold',
    name: 'Imperial Gold',
    tagline: 'Polished 24k luxury trim',
    cost: 800,
    trimColor: 0xd97706,
    accentHex: '#d97706',
    metalness: 0.75,
  },
];

export function getThemeDef(id: ThemeId): StoreThemeDef {
  return THEME_DEFS.find((t) => t.id === id) ?? THEME_DEFS[0];
}

export interface DailyPerkDef {
  id: DailyPerkId;
  title: string;
  description: string;
  accentHex: string;
  speedMult: number;
  priceMult: number;
  magnetBonusM: number;
  vipChanceBonus: number;
  instantCash: number;
}

export const DAILY_PERK_DEFS: DailyPerkDef[] = [
  {
    id: 'espresso_sprint',
    title: 'Triple Espresso Boost',
    description: '+25% sprint speed across every wing all day!',
    accentHex: '#f97316',
    speedMult: 1.25,
    priceMult: 1.0,
    magnetBonusM: 0,
    vipChanceBonus: 0,
    instantCash: 0,
  },
  {
    id: 'golden_tags',
    title: 'Golden Price Tags',
    description: '+22% higher retail & Drive-Thru payouts today!',
    accentHex: '#eab308',
    speedMult: 1.0,
    priceMult: 1.22,
    magnetBonusM: 0,
    vipChanceBonus: 0,
    instantCash: 0,
  },
  {
    id: 'vip_magnet',
    title: 'Red-Carpet VIP Magnet',
    description: '2x Golden Limo VIP arrivals & faster customer wave!',
    accentHex: '#ec4899',
    speedMult: 1.0,
    priceMult: 1.0,
    magnetBonusM: 0,
    vipChanceBonus: 0.2,
    instantCash: 0,
  },
  {
    id: 'mega_vacuum',
    title: 'Turbo Cash Vacuum',
    description: '+5m magnetic cash tower pickup radius all day!',
    accentHex: '#10b981',
    speedMult: 1.05,
    priceMult: 1.0,
    magnetBonusM: 5.0,
    vipChanceBonus: 0,
    instantCash: 0,
  },
  {
    id: 'instant_grant',
    title: 'Expansion Investor Grant',
    description: 'Receive an immediate +$200 cash boost right now!',
    accentHex: '#0ea5e9',
    speedMult: 1.0,
    priceMult: 1.0,
    magnetBonusM: 0,
    vipChanceBonus: 0,
    instantCash: 200,
  },
];

export function getPerkDef(id: DailyPerkId | null): DailyPerkDef | null {
  if (!id) return null;
  return DAILY_PERK_DEFS.find((p) => p.id === id) ?? null;
}

export function rollDailyPerkChoices(dayNumber: number): DailyPerkId[] {
  const all = DAILY_PERK_DEFS.map((p) => p.id);
  const start = dayNumber % all.length;
  return [
    all[start % all.length],
    all[(start + 1) % all.length],
    all[(start + 3) % all.length],
  ];
}

export interface TutorialStepDef {
  step: number;
  title: string;
  targetX: number;
  targetZ: number;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    step: 0,
    title: 'Step 1/6: Walk onto the glowing $15 pad to build your Produce Stand!',
    targetX: -6.8,
    targetZ: 2.2,
  },
  {
    step: 1,
    title: 'Step 2/6: Step on the $20 Checkout pad to build Register #1 & open doors!',
    targetX: 8.2,
    targetZ: 4.4,
  },
  {
    step: 2,
    title: 'Step 3/6: Grab Fresh Apples from your North Warehouse crate!',
    targetX: -12.6,
    targetZ: -12.4,
  },
  {
    step: 3,
    title: 'Step 4/6: Carry apples back to restock your Produce Stand!',
    targetX: -6.8,
    targetZ: 2.2,
  },
  {
    step: 4,
    title: 'Step 5/6: Stand on the green Checkout mat to ring up your first shopper!',
    targetX: 9.25,
    targetZ: 4.6,
  },
  {
    step: 5,
    title: 'Step 6/6: Serve shoppers, collect $30 cash & build the Sparkling Soda aisle!',
    targetX: -6.8,
    targetZ: -2.6,
  },
];

export const TUTORIAL_COMPLETE_STEP = TUTORIAL_STEPS.length;
export const TUTORIAL_REWARD_CASH = 20;
export const TUTORIAL_REWARD_XP = 40;

const QUEST_TEMPLATES: {
  title: (t: number) => string;
  metric: QuestMetric;
  baseTarget: number;
  rewardCash: number;
  rewardXp: number;
}[] = [
  {
    title: (t) => `Sell ${t} Store Items`,
    metric: 'itemsSold',
    baseTarget: 12,
    rewardCash: 35,
    rewardXp: 30,
  },
  {
    title: (t) => `Serve ${t} Drive-Thru Cars`,
    metric: 'driveThruServed',
    baseTarget: 4,
    rewardCash: 55,
    rewardXp: 35,
  },
  {
    title: (t) => `Restock ${t} Shelf Units`,
    metric: 'shelvesRestocked',
    baseTarget: 10,
    rewardCash: 30,
    rewardXp: 25,
  },
  {
    title: (t) => `Craft ${t} Fresh Artisan Goods`,
    metric: 'artisanCrafted',
    baseTarget: 6,
    rewardCash: 60,
    rewardXp: 40,
  },
  {
    title: (t) => `Grab ${t} Delivery Rush Pallets`,
    metric: 'deliveryPallets',
    baseTarget: 3,
    rewardCash: 50,
    rewardXp: 35,
  },
  {
    title: (t) => `Tackle ${t} Shoplifter`,
    metric: 'thievesCaught',
    baseTarget: 1,
    rewardCash: 65,
    rewardXp: 45,
  },
];

export function createQuestAtIndex(seq: number, level = 1): DailyQuest {
  const tpl = QUEST_TEMPLATES[seq % QUEST_TEMPLATES.length];
  const scale = 1 + Math.floor((Math.max(1, level) - 1) / 3);
  const target = tpl.baseTarget * scale;
  return {
    id: `quest_${seq}_${tpl.metric}`,
    title: tpl.title(target),
    metric: tpl.metric,
    current: 0,
    target,
    rewardCash: Math.round(tpl.rewardCash * (1 + (level - 1) * 0.15)),
    rewardXp: tpl.rewardXp,
    claimed: false,
  };
}

export function createInitialDailyQuests(level = 1): DailyQuest[] {
  return [
    createQuestAtIndex(0, level),
    createQuestAtIndex(1, level),
    createQuestAtIndex(2, level),
  ];
}

export function incrementQuestProgress(
  save: SaveState,
  metric: QuestMetric,
  delta: number,
): boolean {
  if (delta <= 0) return false;
  let newlyReady = false;
  for (const q of save.dailyQuests) {
    if (q.claimed || q.metric !== metric) continue;
    const wasDone = q.current >= q.target;
    q.current = Math.min(q.target, q.current + delta);
    if (!wasDone && q.current >= q.target) {
      newlyReady = true;
    }
  }
  return newlyReady;
}

export function claimDailyQuestChest(
  save: SaveState,
  questId: string,
): { claimed: boolean; cash: number; xp: number; title: string } {
  const idx = save.dailyQuests.findIndex((q) => q.id === questId);
  if (idx === -1) return { claimed: false, cash: 0, xp: 0, title: '' };
  const q = save.dailyQuests[idx];
  if (q.claimed || q.current < q.target) return { claimed: false, cash: 0, xp: 0, title: '' };

  save.cash += q.rewardCash;
  const reward = { claimed: true, cash: q.rewardCash, xp: q.rewardXp, title: q.title };

  // Roll a fresh replacement quest automatically so the player always has 3 juicy goals!
  save.questCounter = (save.questCounter ?? 3) + 1;
  save.dailyQuests[idx] = createQuestAtIndex(save.questCounter, save.level);
  return reward;
}
