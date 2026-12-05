import { AchievementDef, AchievementProgress, SaveState } from '../game/types';
import { addExperience, EMPLOYEE_CATALOG } from './marketEconomy';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_checkout',
    title: 'Express Checkout',
    description: 'Ring up 6 shoppers at the checkout lanes',
    target: 6,
    rewardCash: 65,
    rewardXp: 35,
    metric: 'customersServed',
  },
  {
    id: 'drive_thru_king',
    title: 'Drive-Thru Ace',
    description: 'Serve 4 cars at the Express Drive-Thru window',
    target: 4,
    rewardCash: 110,
    rewardXp: 50,
    metric: 'driveThruServed',
  },
  {
    id: 'artisan_baker',
    title: 'Artisan Master',
    description: 'Craft 8 fresh Croissants, Smoothies, or Espressos',
    target: 8,
    rewardCash: 125,
    rewardXp: 55,
    metric: 'artisanCrafted',
  },
  {
    id: 'thief_buster',
    title: 'Plaza Protector',
    description: 'Tackle 2 sneaky shoplifters before they escape',
    target: 2,
    rewardCash: 150,
    rewardXp: 70,
    metric: 'thievesCaught',
  },
  {
    id: 'full_shelves',
    title: 'Stocking Champion',
    description: 'Restock 15 items onto store shelves from Warehouse',
    target: 15,
    rewardCash: 90,
    rewardXp: 45,
    metric: 'shelvesRestocked',
  },
  {
    id: 'growing_mart',
    title: 'Mega-Plaza Expansion',
    description: 'Unlock 4 new wings, machines, lanes, or staff roles',
    target: 4,
    rewardCash: 160,
    rewardXp: 75,
    metric: 'unlockedZonesCount',
  },
  {
    id: 'busy_aisles',
    title: 'Hypermarket Rush',
    description: 'Sell 45 items across your Mega-Plaza',
    target: 45,
    rewardCash: 180,
    rewardXp: 80,
    metric: 'itemsSold',
  },
  {
    id: 'vip_limo_host',
    title: 'Red-Carpet VIP Host',
    description: 'Serve 2 Golden Limousine VIP shoppers',
    target: 2,
    rewardCash: 220,
    rewardXp: 95,
    metric: 'vipServed',
  },
  {
    id: 'full_crew',
    title: 'Dream Team Crew',
    description: 'Hire all 5 hypermarket employee specialists',
    target: 5,
    rewardCash: 300,
    rewardXp: 120,
    metric: 'staffHiredCount',
  },
  {
    id: 'retail_tycoon',
    title: 'Mega-Plaza Empire',
    description: 'Earn $2,500 in lifetime hypermarket sales revenue',
    target: 2500,
    rewardCash: 500,
    rewardXp: 180,
    metric: 'totalRevenue',
  },
];

export function getAchievementMetricValue(
  save: SaveState,
  metric: AchievementDef['metric'],
): number {
  switch (metric) {
    case 'customersServed':
      return save.customersServed;
    case 'itemsSold':
      return save.itemsSold;
    case 'shelvesRestocked':
      return save.shelvesRestocked;
    case 'artisanCrafted':
      return save.artisanCrafted;
    case 'driveThruServed':
      return save.driveThruServed;
    case 'thievesCaught':
      return save.thievesCaught;
    case 'unlockedZonesCount':
      return Math.max(0, save.unlockedZones.length - 3);
    case 'vipServed':
      return save.vipServed;
    case 'staffHiredCount':
      return EMPLOYEE_CATALOG.filter((e) => save.unlockedZones.includes(e.zoneId)).length;
    case 'totalRevenue':
      return Math.floor(save.totalRevenue);
  }
}

export function evaluateAchievements(save: SaveState): AchievementProgress[] {
  return ACHIEVEMENTS.map((def) => {
    const current = getAchievementMetricValue(save, def.metric);
    const unlocked = current >= def.target;
    const claimed = save.claimedAchievements.includes(def.id);
    return { def, current, unlocked, claimed };
  });
}

export function claimAchievementReward(
  save: SaveState,
  achievementId: string,
): { claimed: boolean; cashReward: number; xpReward: number; title: string } {
  const item = evaluateAchievements(save).find((a) => a.def.id === achievementId);
  if (!item || !item.unlocked || item.claimed) {
    return { claimed: false, cashReward: 0, xpReward: 0, title: '' };
  }
  save.claimedAchievements.push(achievementId);
  save.cash += item.def.rewardCash;
  const xpRes = addExperience(save.level, save.xp, item.def.rewardXp);
  save.level = xpRes.level;
  save.xp = xpRes.xp;
  return {
    claimed: true,
    cashReward: item.def.rewardCash,
    xpReward: item.def.rewardXp,
    title: item.def.title,
  };
}

export function claimAchievement(
  save: SaveState,
  achievementId: string,
): { claimed: boolean; cash: number; xp: number } {
  const res = claimAchievementReward(save, achievementId);
  return { claimed: res.claimed, cash: res.cashReward, xp: res.xpReward };
}

export function getCurrentObjective(save: SaveState, hasActiveThief: boolean): string {
  if (hasActiveThief) {
    return 'Shoplifter inside! Sprint into the striped bandit to tackle for a bounty!';
  }
  if (!save.unlockedZones.includes('station_bakery')) {
    return 'Walk to the West Wing Bakery Oven pad ($75) or serve Drive-Thru cars on the East wall!';
  }
  if (!save.unlockedZones.includes('staff_cashier')) {
    return 'Hire an Express Cashier ($90) so checkout lanes scan automatically!';
  }
  if (!save.unlockedZones.includes('station_juice')) {
    return 'Unlock the Neon Juice Press ($125) in the West Wing for fresh $44 Smoothies!';
  }
  if (!save.unlockedZones.includes('station_cafe')) {
    return 'Open the South Outdoor Plaza Espresso Cafe ($150) near the Red Carpet!';
  }
  if ((save.upgrades.storeRemodel ?? 0) === 0) {
    return 'Step on the UPGRADES mat or open Office to buy Flagship Store Remodel (+18% prices)!';
  }
  return 'Expand all 5 wings, hire your 5-role crew, and reach a 5.0-Star Hypermarket Empire!';
}
