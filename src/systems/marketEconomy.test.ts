import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEPARTMENT_DEFS,
  PRIZE_WHEEL_SLICES,
  UNLOCK_PADS,
  addExperience,
  calculateStoreRating,
  computeDailyObjectives,
  computeFeverGain,
  computeInventoryAlerts,
  computeUnlockDrain,
  createInitialSaveState,
  getDailyStaffWages,
  getDriveThruOrderPayout,
  getEffectivePriceMultiplier,
  getPlayerCarryCapacity,
  getPlayerSpeed,
  getRetailPrice,
  getShelfCapacity,
  getShelfStockStatus,
  getThiefBounty,
  getUnitProfitMargin,
  normalizeStoreCoord,
  orderWholesaleCrate,
  sanitizeSaveState,
  switchActiveWorld,
  unlockWorldLocation,
} from './marketEconomy';
import {
  claimDailyQuestChest,
  getPerkDef,
  getPetBuffs,
  getSkinDef,
  getThemeDef,
  incrementQuestProgress,
  rollDailyPerkChoices,
} from './commercialContent';
import { buildMarketPath, resolveCircleAABB } from './navigation';
import { claimAchievementReward, evaluateAchievements } from './progression';

test('initial commercial v4 save starts with Produce, Beverages, Snacks, Drive-Thru, 3 quests, and tutorial step 0', () => {
  const save = createInitialSaveState();
  assert.ok(save.cash >= 140);
  assert.deepEqual(save.unlockedZones, ['dept_grocery', 'dept_beverages', 'dept_snacks', 'drive_thru']);
  assert.ok(save.shelfStock.grocery >= 7 && save.shelfStock.grocery < 10);
  assert.ok(save.shelfStock.beverages >= 10);
  assert.ok(save.shelfStock.snacks >= 8);
  assert.ok(save.warehouseStock.grocery >= 30);
  assert.equal(save.activeWorldId, 'suburbs');
  assert.deepEqual(save.unlockedWorlds, ['suburbs']);
  assert.equal(save.tutorialStep, 0);
  assert.equal(save.dailyQuests.length, 3);
});

test('pricing tiers, remodel tiers, world multipliers, and VIP Limo 3x scale retail prices accurately', () => {
  const std = getRetailPrice('croissant', 'standard', 1, false, 0, 'suburbs', 1.0);
  const prem = getRetailPrice('croissant', 'premium', 1, false, 0, 'suburbs', 1.0);
  const goldRemodel = getRetailPrice('croissant', 'standard', 1, false, 2, 'suburbs', 1.0);
  const vip = getRetailPrice('croissant', 'standard', 1, true, 0, 'suburbs', 1.0);
  const beach = getRetailPrice('croissant', 'standard', 1, false, 0, 'beach', 1.0);
  const skyline = getRetailPrice('croissant', 'standard', 1, false, 0, 'skyline', 1.0);

  assert.ok(prem > std);
  assert.ok(goldRemodel > std);
  assert.equal(vip, std * 3);
  assert.ok(beach > std * 2);
  assert.ok(skyline > beach * 1.9);

  const margin = getUnitProfitMargin('smoothie', 'standard', 1, 0, 'suburbs', 1.0);
  assert.ok(margin.profitPerUnit > 30);
  assert.ok(margin.marginPct > 70);
});

test('3 unlockable worlds persist separate store snapshots and scale Drive-Thru & Thief payouts', () => {
  const save = createInitialSaveState();
  save.unlockedZones.push('station_bakery');
  save.cash = 3500;

  assert.equal(unlockWorldLocation(save, 'beach'), true);
  assert.equal(save.activeWorldId, 'beach');
  assert.ok(save.unlockedWorlds.includes('beach'));
  // Fresh world starts clean without leaking suburbs bakery unlock
  assert.ok(!save.unlockedZones.includes('station_bakery'));
  save.unlockedZones.push('staff_cashier');

  // Traveling back to suburbs restores its exact unlocked zones!
  assert.equal(switchActiveWorld(save, 'suburbs'), true);
  assert.ok(save.unlockedZones.includes('station_bakery'));
  assert.ok(!save.unlockedZones.includes('staff_cashier'));

  // World 3 Skyline scales Drive-Thru & thief bounty dramatically
  const dtSuburbs = getDriveThruOrderPayout(1, 0, false, 'suburbs', 1.0);
  const dtSkyline = getDriveThruOrderPayout(1, 0, false, 'skyline', 1.0);
  assert.ok(dtSkyline > dtSuburbs * 4);
  assert.ok(getThiefBounty(1, 'skyline') > getThiefBounty(1, 'suburbs') * 4);
});

test('Companion Pets, Manager Skins, Store Themes, and Daily Perks compute real buffs', () => {
  const save = createInitialSaveState();
  assert.equal(getEffectivePriceMultiplier(save), 1.0);

  save.equippedPet = 'robocart';
  save.activeDailyPerk = 'golden_tags';
  assert.ok(getEffectivePriceMultiplier(save) > 1.4);

  assert.ok(getPetBuffs('corgi').speedMult > 1.1);
  assert.ok(getPetBuffs('drone').magnetBonusM >= 3.5);
  assert.ok(getPetBuffs('chefcat').craftSpeedMult >= 1.3);
  assert.equal(getSkinDef('royal').hatStyle, 'crown');
  assert.equal(getThemeDef('royal_gold').id, 'royal_gold');

  const choices = rollDailyPerkChoices(2);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  assert.ok((getPerkDef('instant_grant')?.instantCash ?? 0) >= 200);
});

test('Rotating Daily Quest Chests track progress, award cash, and immediately roll fresh quests', () => {
  const save = createInitialSaveState();
  const firstQuest = save.dailyQuests[0];
  const cashBefore = save.cash;

  const becameReady = incrementQuestProgress(save, firstQuest.metric, firstQuest.target);
  assert.equal(becameReady, true);

  const claim = claimDailyQuestChest(save, firstQuest.id);
  assert.equal(claim.claimed, true);
  assert.equal(save.cash, cashBefore + claim.cash);
  // Replaced with a brand-new quest ID automatically!
  assert.notEqual(save.dailyQuests[0].id, firstQuest.id);
  assert.equal(save.dailyQuests[0].current, 0);
});

test('Drive-Thru payouts scale with store level, remodel tier, and 2x Fever booster', () => {
  const base = getDriveThruOrderPayout(1, 0, false);
  const lvl3 = getDriveThruOrderPayout(3, 1, false);
  const fever = getDriveThruOrderPayout(1, 0, true);
  assert.ok(lvl3 > base);
  assert.equal(fever, base * 2);
  assert.ok(getThiefBounty(2) > getThiefBounty(1));
  assert.ok(getPlayerSpeed(1, true) > getPlayerSpeed(1, false));
});

test('wholesale crate ordering deducts cash, adds warehouse stock, and routes artisan orders to raw stock', () => {
  const save = createInitialSaveState();
  const startCash = save.cash;
  const startWh = save.warehouseStock.grocery;
  const res = orderWholesaleCrate(save, 'grocery');
  assert.equal(res.purchased, true);
  assert.equal(save.cash, startCash - res.cost);
  assert.equal(save.warehouseStock.grocery, startWh + res.unitsAdded);
  assert.equal(save.dailyExpenses, res.cost);

  const whBeforeArtisan = save.warehouseStock.grocery;
  const artRes = orderWholesaleCrate(save, 'croissant');
  assert.equal(artRes.purchased, true);
  assert.equal(save.warehouseStock.grocery, whBeforeArtisan + artRes.unitsAdded);
});

test('shelf capacity upgrade increases shelf limits monotonically', () => {
  const cap0 = getShelfCapacity('grocery', 0);
  const cap2 = getShelfCapacity('grocery', 2);
  assert.equal(cap2, cap0 + 8);
});

test('inventory alerts detect empty shelves and empty warehouse for unlocked departments', () => {
  const save = createInitialSaveState();
  save.shelfStock.grocery = 0;
  save.warehouseStock.beverages = 0;
  const alerts = computeInventoryAlerts(save);
  assert.ok(alerts.some((a) => a.deptId === 'grocery' && a.kind === 'shelf_empty'));
  assert.ok(alerts.some((a) => a.deptId === 'beverages' && a.kind === 'warehouse_empty'));
  assert.ok(!alerts.some((a) => a.deptId === 'electronics'));
});

test('store star rating increases with expansions, store remodel, and level', () => {
  const save = createInitialSaveState();
  const base = calculateStoreRating(save);
  save.unlockedZones.push('station_bakery', 'station_juice', 'station_cafe', 'staff_cashier');
  save.upgrades.storeRemodel = 2;
  save.level = 4;
  const expanded = calculateStoreRating(save);
  assert.ok(expanded > base + 0.8);
  assert.ok(expanded <= 5.0);
});

test('daily staff wages scale across all 5 employee roles and objectives track progress', () => {
  const save = createInitialSaveState();
  assert.equal(getDailyStaffWages(save.unlockedZones), 0);
  save.unlockedZones.push('staff_cashier', 'staff_baker', 'staff_drivethru', 'staff_security');
  assert.ok(getDailyStaffWages(save.unlockedZones) >= 120);

  save.dailyItemsSold = 15;
  const objs = computeDailyObjectives(save);
  assert.equal(objs[0].completed, true);
});

test('experience progression, unlock pad drain, and achievements work cleanly', () => {
  const xpRes = addExperience(1, 0, 200);
  assert.equal(xpRes.leveledUp, true);
  assert.ok(xpRes.level >= 2);

  const drain = computeUnlockDrain(100, 0, 75, 100, 1.0);
  assert.equal(drain.completed, true);
  assert.equal(drain.newCash, 25);

  const save = createInitialSaveState();
  save.driveThruServed = 5;
  save.thievesCaught = 2;
  const list = evaluateAchievements(save);
  assert.equal(list.find((a) => a.def.id === 'drive_thru_king')?.unlocked, true);
  assert.equal(list.find((a) => a.def.id === 'thief_buster')?.unlocked, true);

  const claim = claimAchievementReward(save, 'thief_buster');
  assert.equal(claim.claimed, true);
  assert.equal(claimAchievementReward(save, 'thief_buster').claimed, false);
});

test('multi-wing pathfinding routes cleanly through storefront, warehouse, and west bakery wing', () => {
  const toPlaza = buildMarketPath(-6.8, 2.2, -10.8, 13.8);
  assert.ok(toPlaza.some((p) => Math.abs(p.x - -1.8) < 0.1 && Math.abs(p.z - 10.8) < 0.2));

  const toWarehouse = buildMarketPath(0.0, 2.0, -12.6, -12.4);
  assert.ok(toWarehouse.some((p) => Math.abs(p.x - -5.4) < 0.1 && p.z < -10.0));

  const pushed = resolveCircleAABB(0, 0, 0.6, { minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
  assert.ok(Math.abs(pushed.x) >= 1 || Math.abs(pushed.z) >= 1);
});

test('sanitizeSaveState rejects corrupt values and upgrades legacy v3 saves cleanly to v4', () => {
  const clean = sanitizeSaveState({
    cash: -999,
    unlockedZones: ['dept_grocery', 'invalid_zone'],
    shelfStock: { grocery: 999 },
    upgrades: { storeRemodel: 99 },
    activeWorldId: 'mars_invalid',
  });
  assert.equal(clean.cash, 140);
  assert.ok(clean.unlockedZones.includes('drive_thru'));
  assert.ok(!clean.unlockedZones.includes('invalid_zone' as never));
  assert.equal(clean.upgrades.storeRemodel, 2);
  assert.equal(clean.activeWorldId, 'suburbs');
  assert.equal(clean.dailyQuests.length, 3);
  assert.equal(clean.equippedSkin, 'classic');
});

test('live mini-map stock status, coordinate projection, and first-minute hook affordability', () => {
  assert.equal(getShelfStockStatus(0, 10), 'empty');
  assert.equal(getShelfStockStatus(3, 10), 'low');
  assert.equal(getShelfStockStatus(8, 10), 'ok');

  const whPt = normalizeStoreCoord(-12.6, -12.4);
  const dtPt = normalizeStoreCoord(16.6, 1.6);
  assert.ok(whPt.nx > 0 && whPt.nx < 0.5);
  assert.ok(whPt.nz > 0 && whPt.nz < 0.3);
  assert.ok(dtPt.nx > 0.65 && dtPt.nx < 0.85);

  const clamped = normalizeStoreCoord(-999, 999);
  assert.equal(clamped.nx, 0.02);
  assert.equal(clamped.nz, 0.98);

  const save = createInitialSaveState();
  const bakeryPad = UNLOCK_PADS.find((p) => p.id === 'station_bakery');
  const scooterPad = UNLOCK_PADS.find((p) => p.id === 'vehicle_scooter');
  assert.ok(bakeryPad && bakeryPad.cost <= 60 && bakeryPad.cost < save.cash);
  assert.ok(scooterPad && scooterPad.cost <= 100 && scooterPad.cost < save.cash);
});

test('Mega-Mall 6th Wing departments, Electric Scooter, Turbo Dash, Hyper-Fever, and Prize Wheel work cleanly', () => {
  const deptIds = DEPARTMENT_DEFS.map((d) => d.id);
  for (const id of ['pizza', 'sushi', 'flowers', 'toys'] as const) {
    assert.ok(deptIds.includes(id), `Expected department ${id}`);
  }
  assert.ok(UNLOCK_PADS.some((p) => p.id === 'arcade_zone'));
  assert.ok(UNLOCK_PADS.some((p) => p.id === 'station_pizza'));
  assert.ok(UNLOCK_PADS.some((p) => p.id === 'station_sushi'));

  // Scooter & Dash buffs
  const footSpeed = getPlayerSpeed(0, false, 1.0, false, false);
  const scooterSpeed = getPlayerSpeed(0, false, 1.0, true, false);
  const dashSpeed = getPlayerSpeed(0, false, 1.0, false, true);
  assert.ok(scooterSpeed > footSpeed * 1.45);
  assert.ok(dashSpeed > footSpeed * 1.5);
  assert.equal(getPlayerCarryCapacity(0, true), getPlayerCarryCapacity(0, false) + 4);

  // Hyper-Fever meter & trigger
  const mid = computeFeverGain(40, 25);
  assert.equal(mid.nextPct, 65);
  assert.equal(mid.triggered, false);
  const full = computeFeverGain(85, 20);
  assert.equal(full.nextPct, 100);
  assert.equal(full.triggered, true);

  // Lucky Prize Wheel slices & 6-wing Food Court coordinate projection
  assert.equal(PRIZE_WHEEL_SLICES.length, 6);
  const foodCourtPt = normalizeStoreCoord(-31.8, 2.2);
  assert.ok(foodCourtPt.nx > 0.02 && foodCourtPt.nx < 0.25);

  // Pathfinding into West Food Court routes via horizontal concourse
  const toFoodCourt = buildMarketPath(0.0, 2.0, -27.2, 2.2);
  assert.ok(toFoodCourt.length >= 3);
});

test('10-Wing Physically Expanding Mega-Mall has 20 departments, 48 unlock pads, 7 wing deeds, 10 passive generators, and smart next-expansion hints', async () => {
  const eco = await import('./marketEconomy');
  assert.equal(eco.DEPARTMENT_DEFS.length, 20);
  assert.equal(eco.UNLOCK_PADS.length, 48);
  assert.equal(eco.WING_EXPANSION_IDS.length, 7);
  assert.equal(eco.EXPANSION_PLOT_DEFS.length, 7);
  assert.equal(eco.PASSIVE_GENERATOR_DEFS.length, 10);

  // New departments exist
  const deptIds = eco.DEPARTMENT_DEFS.map((d) => d.id);
  for (const id of ['donuts', 'burgers', 'gelato', 'jewelry', 'sneakers', 'perfume'] as const) {
    assert.ok(deptIds.includes(id), `Expected new department ${id}`);
  }

  // Initial next expansion hint prioritizes the affordable $45 Bakery Wing land deed!
  const save = createInitialSaveState();
  const firstHint = eco.getNextExpansionHint(save);
  assert.ok(firstHint);
  assert.equal(firstHint.id, 'expand_bakery');
  assert.equal(firstHint.affordable, true);
  assert.equal(firstHint.isWingExpansion, true);

  // Gold Fountain VIP upgrade boosts prices by +20%
  const baseMult = getEffectivePriceMultiplier(save);
  save.unlockedZones.push('plaza_fountain_vip');
  const fountainMult = getEffectivePriceMultiplier(save);
  assert.ok(Math.abs(fountainMult - baseMult * 1.2) < 0.001);

  // Drive-Thru Turbo Lane #2 boosts Drive-Thru payout by 1.75x
  const normalDt = getDriveThruOrderPayout(1, 0, false, 'suburbs', 1.0, false);
  const turboDt = getDriveThruOrderPayout(1, 0, false, 'suburbs', 1.0, true);
  assert.ok(turboDt > normalDt * 1.65);

  // East VIP Galleria doorway pathfinding routes cleanly through archway (10.2, -7.0) -> (13.8, -7.0)
  const toGalleria = buildMarketPath(0.0, 2.0, 20.0, -9.0);
  assert.ok(toGalleria.some((p) => Math.abs(p.x - 10.2) < 0.2 && Math.abs(p.z - -7.0) < 0.2));
  assert.ok(toGalleria.some((p) => Math.abs(p.x - 13.8) < 0.2 && Math.abs(p.z - -7.0) < 0.2));

  // New 10-wing coordinate bounds project Cold Storage, NE Galleria, Far-East Electronics, and SW Garden cleanly
  const coldPt = normalizeStoreCoord(-31.65, -13.0);
  const galleriaPt = normalizeStoreCoord(23.4, -12.4);
  const techPt = normalizeStoreCoord(33.4, -9.7);
  const gardenPt = normalizeStoreCoord(-33.6, 16.8);
  assert.ok(coldPt.nx > 0.02 && coldPt.nx < 0.14 && coldPt.nz < 0.2);
  assert.ok(galleriaPt.nx > 0.72 && galleriaPt.nz < 0.25);
  assert.ok(techPt.nx > 0.85 && techPt.nx < 0.98 && techPt.nz < 0.35);
  assert.ok(gardenPt.nx < 0.16 && gardenPt.nz > 0.75);
});

test('Store Expansion mechanic unlocks Cold Storage & Electronics plots with earned cash, stacks wing profit bonuses, and routes cleanly', async () => {
  const eco = await import('./marketEconomy');
  const save = createInitialSaveState();

  // Baseline plot multipliers are 1.0x
  assert.equal(eco.getDepartmentPlotMultiplier(save, 'dairy'), 1.0);
  assert.equal(eco.getDepartmentPlotMultiplier(save, 'electronics'), 1.0);

  // Buying Cold Storage ($65) with earned cash succeeds immediately on Day 1
  const cashBefore = save.cash;
  const coldRes = eco.purchaseExpansionPlot(save, 'expand_coldstorage');
  assert.equal(coldRes.purchased, true);
  assert.equal(save.cash, cashBefore - 65);
  assert.ok(save.unlockedZones.includes('expand_coldstorage'));
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'dairy') - 1.15) < 0.001);
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'frozen') - 1.15) < 0.001);

  // Adding Walk-In Blast Chiller stacks an extra x1.10 cold profit (1.15 * 1.10 = 1.265)
  save.unlockedZones.push('cold_vault');
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'gelato') - 1.265) < 0.001);

  // Buying Electronics Wing before VIP Galleria is blocked by adjacency prerequisite
  save.cash = 1000;
  const blockedTech = eco.purchaseExpansionPlot(save, 'expand_electronics');
  assert.equal(blockedTech.purchased, false);
  assert.equal(blockedTech.reason, 'prerequisite_locked');
  assert.ok(!save.unlockedZones.includes('expand_electronics'));

  // Unlocking VIP Galleria then Electronics Wing succeeds & applies x1.20 tech profit (x1.15 with Tech Lab = 1.38)
  assert.equal(eco.purchaseExpansionPlot(save, 'expand_galleria').purchased, true);
  const techRes = eco.purchaseExpansionPlot(save, 'expand_electronics');
  assert.equal(techRes.purchased, true);
  assert.ok(save.unlockedZones.includes('expand_electronics'));
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'electronics') - 1.2) < 0.001);
  save.unlockedZones.push('tech_showcase');
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'electronics') - 1.38) < 0.001);

  // Pathfinding routes cleanly through Cold Storage archway (-26.5, -13.0) and Electronics archway (27.6, -9.7)
  const toCold = buildMarketPath(0.0, 2.0, -31.5, -13.0);
  assert.ok(toCold.some((p) => Math.abs(p.x - -28.0) < 0.3 && Math.abs(p.z - -13.0) < 0.3));

  const toTech = buildMarketPath(0.0, 2.0, 33.4, -9.7);
  assert.ok(toTech.some((p) => Math.abs(p.x - 25.8) < 0.3 && Math.abs(p.z - -9.7) < 0.3));
  assert.ok(toTech.some((p) => Math.abs(p.x - 29.4) < 0.3 && Math.abs(p.z - -9.7) < 0.3));
});




