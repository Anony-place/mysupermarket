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
  getStoreStageInfo,
  getThiefBounty,
  getUnitProfitMargin,
  normalizeStoreCoord,
  orderWholesaleCrate,
  sanitizeSaveState,
  switchActiveWorld,
  unlockWorldLocation,
} from './marketEconomy';
import {
  TUTORIAL_COMPLETE_STEP,
  TUTORIAL_STEPS,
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
import {
  applyRandomOfferClaim,
  generateRandomOffer,
  getRandomOfferCooldownSec,
} from './randomOffers';

test('initial Zero-to-Hero v7 save starts with empty shop ([]), $35 seed cash, 6-step tutorial, and Stage 1 Empty Shop', () => {
  const save = createInitialSaveState();
  assert.equal(save.cash, 35);
  assert.deepEqual(save.unlockedZones, []);
  assert.equal(save.shelfStock.grocery, 2);
  assert.equal(save.shelfStock.beverages, 0);
  assert.ok(save.warehouseStock.grocery >= 30);
  assert.equal(save.activeWorldId, 'suburbs');
  assert.deepEqual(save.unlockedWorlds, ['suburbs']);
  assert.equal(save.tutorialStep, 0);
  assert.equal(TUTORIAL_STEPS.length, 6);
  assert.equal(TUTORIAL_COMPLETE_STEP, 6);
  assert.equal(save.dailyQuests.length, 3);

  const stage = getStoreStageInfo(save.unlockedZones);
  assert.equal(stage.stageNumber, 1);
  assert.equal(stage.title, 'EMPTY SHOP');
  assert.equal(stage.nextTitle, 'MINI MART');

  // Strictly 1 pad is available on Second 0: BUILD PRODUCE STAND ($15)
  const availableAtZero = UNLOCK_PADS.filter(
    (p) => !save.unlockedZones.includes(p.id) && (!p.prerequisite || save.unlockedZones.includes(p.prerequisite)),
  );
  assert.deepEqual(
    availableAtZero.map((p) => p.id),
    ['dept_grocery'],
  );
  assert.equal(availableAtZero[0].cost, 15);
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
  assert.ok(margin.profitPerUnit > 20);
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
  save.cash = 200;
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
  save.unlockedZones.push('dept_grocery', 'dept_beverages');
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

test('sanitizeSaveState rejects corrupt values and preserves valid empty zero-start saves', () => {
  const clean = sanitizeSaveState({
    cash: -999,
    unlockedZones: ['dept_grocery', 'invalid_zone'],
    shelfStock: { grocery: 999 },
    upgrades: { storeRemodel: 99 },
    activeWorldId: 'mars_invalid',
  });
  assert.equal(clean.cash, 35);
  assert.deepEqual(clean.unlockedZones, ['dept_grocery']);
  assert.ok(!clean.unlockedZones.includes('invalid_zone' as never));
  assert.equal(clean.upgrades.storeRemodel, 2);
  assert.equal(clean.activeWorldId, 'suburbs');
  assert.equal(clean.dailyQuests.length, 3);
  assert.equal(clean.equippedSkin, 'classic');

  const emptyClean = sanitizeSaveState({ unlockedZones: [] });
  assert.deepEqual(emptyClean.unlockedZones, []);
});

test('live mini-map stock status, coordinate projection, and Zero-to-Hero opening affordability', () => {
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

  // Starting $35 cash covers Step 1 ($15 Produce Stand) + Step 2 ($20 Checkout #1) with zero stall!
  const save = createInitialSaveState();
  const producePad = UNLOCK_PADS.find((p) => p.id === 'dept_grocery');
  const checkoutPad = UNLOCK_PADS.find((p) => p.id === 'checkout_1');
  assert.ok(producePad && checkoutPad);
  assert.equal(producePad.cost + checkoutPad.cost, save.cash);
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
  assert.ok(scooterSpeed >= footSpeed * 1.24);
  assert.ok(dashSpeed >= footSpeed * 1.3);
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

test('10-Wing Physically Expanding Mega-Mall has 20 departments, 53 unlock pads, 7 wing deeds, 10 passive generators, and smart A-to-Z hints', async () => {
  const eco = await import('./marketEconomy');
  assert.equal(eco.DEPARTMENT_DEFS.length, 20);
  assert.equal(eco.UNLOCK_PADS.length, 53);
  assert.equal(eco.WING_EXPANSION_IDS.length, 7);
  assert.equal(eco.EXPANSION_PLOT_DEFS.length, 7);
  assert.equal(eco.PASSIVE_GENERATOR_DEFS.length, 10);

  // New departments exist
  const deptIds = eco.DEPARTMENT_DEFS.map((d) => d.id);
  for (const id of ['donuts', 'burgers', 'gelato', 'jewelry', 'sneakers', 'perfume'] as const) {
    assert.ok(deptIds.includes(id), `Expected new department ${id}`);
  }

  // Second 0 next expansion hint is $15 Produce Stand -> then $20 Checkout #1 -> then $30 Soda -> then $45 Bakery Wing!
  const save = createInitialSaveState();
  const firstHint = eco.getNextExpansionHint(save);
  assert.ok(firstHint);
  assert.equal(firstHint.id, 'dept_grocery');
  assert.equal(firstHint.affordable, true);

  save.unlockedZones.push('dept_grocery');
  assert.equal(eco.getNextExpansionHint(save)?.id, 'checkout_1');

  save.unlockedZones.push('checkout_1');
  assert.equal(getStoreStageInfo(save.unlockedZones).title, 'MINI MART');
  assert.equal(eco.getNextExpansionHint(save)?.id, 'dept_beverages');

  save.unlockedZones.push('dept_beverages');
  // After Grand Opening, strictly Snack Bar ($85) & Cashier #1 ($145) unlock — no instant wing rush!
  const nextAfterGrandOpen = eco.getNextExpansionHint(save);
  assert.ok(nextAfterGrandOpen);
  assert.equal(nextAfterGrandOpen.id, 'dept_snacks');

  save.unlockedZones.push('dept_snacks', 'dept_dairy');
  save.cash = 600;
  const wingHint = eco.getNextExpansionHint(save);
  assert.ok(wingHint);
  assert.equal(wingHint.id, 'expand_bakery');
  assert.equal(wingHint.isWingExpansion, true);
  assert.equal(wingHint.affordable, true);

  // Empire Stage tracker scales smoothly through all 6 A-to-Z stages
  assert.equal(getStoreStageInfo(eco.UNLOCK_PADS.slice(0, 6).map((p) => p.id)).title, 'CORNER MARKET');
  assert.equal(getStoreStageInfo(eco.UNLOCK_PADS.slice(0, 14).map((p) => p.id)).title, 'SUPERMARKET');
  assert.equal(getStoreStageInfo(eco.UNLOCK_PADS.slice(0, 28).map((p) => p.id)).title, 'MEGA PLAZA');
  assert.equal(getStoreStageInfo(eco.UNLOCK_PADS.slice(0, 42).map((p) => p.id)).title, 'HYPER-MALL EMPIRE');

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
  // Progress through starter Mini Mart & Bakery Wing before Cold Storage
  save.unlockedZones.push(
    'dept_grocery',
    'checkout_1',
    'dept_beverages',
    'dept_snacks',
    'dept_dairy',
    'expand_bakery',
  );
  save.cash = 900;

  // Baseline plot multipliers are 1.0x
  assert.equal(eco.getDepartmentPlotMultiplier(save, 'dairy'), 1.0);
  assert.equal(eco.getDepartmentPlotMultiplier(save, 'electronics'), 1.0);

  // Buying Cold Storage ($780) with earned cash succeeds once Bakery Wing is open
  const cashBefore = save.cash;
  const coldRes = eco.purchaseExpansionPlot(save, 'expand_coldstorage');
  assert.equal(coldRes.purchased, true);
  assert.equal(save.cash, cashBefore - 780);
  assert.ok(save.unlockedZones.includes('expand_coldstorage'));
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'dairy') - 1.15) < 0.001);
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'frozen') - 1.15) < 0.001);

  // Adding Walk-In Blast Chiller stacks an extra x1.10 cold profit (1.15 * 1.10 = 1.265)
  save.unlockedZones.push('cold_vault');
  assert.ok(Math.abs(eco.getDepartmentPlotMultiplier(save, 'gelato') - 1.265) < 0.001);

  // Buying Electronics Wing before VIP Galleria is blocked by adjacency prerequisite
  save.cash = 8000;
  const blockedTech = eco.purchaseExpansionPlot(save, 'expand_electronics');
  assert.equal(blockedTech.purchased, false);
  assert.equal(blockedTech.reason, 'prerequisite_locked');
  assert.ok(!save.unlockedZones.includes('expand_electronics'));

  // Unlocking Food Court -> VIP Galleria -> Electronics Wing succeeds & applies x1.20 tech profit (x1.15 with Tech Lab = 1.38)
  assert.equal(eco.purchaseExpansionPlot(save, 'expand_foodcourt').purchased, true);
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

test('My Perfect Hotel / Pizza Ready dynamic random upgrade & boost offers generate, discount, and claim cleanly', () => {
  const save = createInitialSaveState();
  save.unlockedZones.push('dept_grocery', 'checkout_1', 'dept_beverages');
  save.shelfStock.grocery = 1;
  save.cash = 20;

  // 1. Flash-discounted permanent upgrade offer (-30% off) rejects when cash is too low, succeeds once affordable
  const upgOffer = generateRandomOffer(save, 1, 0, 5, () => 0.1, 'upgrade_discount');
  assert.equal(upgOffer.kind, 'upgrade_discount');
  assert.ok(upgOffer.upgradeKey);
  assert.ok(upgOffer.originalCost && upgOffer.cost < upgOffer.originalCost);

  const cantAfford = applyRandomOfferClaim(save, upgOffer);
  assert.equal(cantAfford.claimed, false);
  assert.equal(cantAfford.reason, 'insufficient_cash');

  save.cash = upgOffer.cost + 15;
  const bought = applyRandomOfferClaim(save, upgOffer);
  assert.equal(bought.claimed, true);
  assert.equal(save.cash, 15);
  assert.equal(save.upgrades[upgOffer.upgradeKey!], 1);

  // 2. Free Super Hands (+6) booster & Express Stock Drop work with zero cash cost
  const carryOffer = generateRandomOffer(save, 2, 0, 5, () => 0.5, 'temp_carry');
  assert.equal(carryOffer.cost, 0);
  const carryClaim = applyRandomOfferClaim(save, carryOffer);
  assert.equal(carryClaim.claimed, true);
  assert.equal(carryClaim.boosterGranted, 'mega_carry');
  assert.equal(getPlayerCarryCapacity(0, false, true), getPlayerCarryCapacity(0, false, false) + 6);

  const stockOffer = generateRandomOffer(save, 3, 0, 5, () => 0.5, 'free_stock_drop');
  const stockClaim = applyRandomOfferClaim(save, stockOffer);
  assert.equal(stockClaim.claimed, true);
  assert.ok(save.shelfStock.grocery >= 6);

  // 3. Cooldown stays inside 24-36s window
  const cd = getRandomOfferCooldownSec(() => 0.5);
  assert.ok(cd >= 24 && cd <= 36);
});

test('Rush Hour event doubles player movement speed and boosts customer flow & capacity', async () => {
  const eco = await import('./marketEconomy');

  // 1. Controlled base walk speed (6.0), gentle +7%/lvl upgrades, exact 2x Rush punch early, and soft cap on stacked boosts
  const baseWalk = eco.getPlayerSpeed(0, false, 1.0, false, false, false);
  const rushBase = eco.getPlayerSpeed(0, false, 1.0, false, false, true);
  assert.equal(baseWalk, eco.PLAYER_BASE_SPEED);
  assert.ok(Math.abs(rushBase - baseWalk * 2.0) < 0.0001);

  const lv1Walk = eco.getPlayerSpeed(1, false, 1.0, false, false, false);
  const lv6Walk = eco.getPlayerSpeed(6, false, 1.0, false, false, false);
  assert.ok(lv1Walk > baseWalk && lv1Walk < baseWalk * 1.1);
  assert.ok(lv6Walk > lv1Walk && lv6Walk <= 9.0);

  // Even stacking max Lv6 + Turbo + Pet + Scooter + Dash + Rush Hour stays smoothly soft-capped!
  const stackedRush = eco.getPlayerSpeed(6, true, 1.15, true, true, true);
  assert.ok(stackedRush > lv6Walk && stackedRush <= eco.PLAYER_MAX_SPEED);
  assert.ok(stackedRush >= eco.PLAYER_SOFT_CAP_START);

  // 2. Customer capacity expands significantly during Rush Hour (and stays 0 when store is closed)
  assert.equal(eco.getRushHourCapacityBonus(0, true), 0);
  assert.equal(eco.getRushHourCapacityBonus(10, false), 10);
  const boostedCap = eco.getRushHourCapacityBonus(10, true);
  assert.ok(boostedCap >= 15 && boostedCap <= 30);

  // 3. Customer spawn interval accelerates > 2x faster during Rush Hour
  const normalInterval = eco.getCustomerSpawnInterval(0, false);
  const rushInterval = eco.getCustomerSpawnInterval(0, true);
  assert.ok(rushInterval < normalInterval * 0.45);
  assert.ok(eco.getCustomerSpawnInterval(5, true) >= 0.55);
  assert.equal(eco.RUSH_HOUR_SPEED_MULT, 2.0);
  assert.ok(eco.RUSH_HOUR_DURATION_SEC >= 15 && eco.RUSH_HOUR_INTERVAL_SEC >= 30);
});

test('Automatic free warehouse refills, Stage/Star milestone rewards, and spill cleanup cash tips work cleanly', async () => {
  const eco = await import('./marketEconomy');
  const save = createInitialSaveState();
  save.unlockedZones.push('dept_grocery', 'checkout_1');
  save.warehouseStock.grocery = 1;
  const cashBeforeRefill = save.cash;

  // 1. Warehouse auto-refills unlocked raw bays for FREE (zero cash deducted!)
  const baseInterval = eco.getWarehouseAutoRefillInterval(save);
  assert.equal(baseInterval, eco.WAREHOUSE_AUTO_REFILL_BASE_SEC);
  const refilled = eco.applyWarehouseAutoRefill(save);
  assert.deepEqual(refilled, ['grocery']);
  assert.equal(save.warehouseStock.grocery, 3);
  assert.equal(save.cash, cashBeforeRefill);

  // Robotic Auto-Loader speeds up refill cadence and doubles batch size
  save.unlockedZones.push('warehouse_autoloader');
  assert.ok(eco.getWarehouseAutoRefillInterval(save) < baseInterval);
  eco.applyWarehouseAutoRefill(save);
  assert.equal(save.warehouseStock.grocery, 7);

  // 2. Stage & Star milestones award bonus cash once without repeating
  const cashPreMilestone = save.cash;
  const firstClaim = eco.claimDueMilestones(save);
  assert.ok(firstClaim.cashAwarded >= 45);
  assert.ok(firstClaim.labels.some((l) => l.includes('STAGE 2')));
  assert.equal(save.cash, cashPreMilestone + firstClaim.cashAwarded);

  const repeatClaim = eco.claimDueMilestones(save);
  assert.equal(repeatClaim.cashAwarded, 0);
  assert.equal(repeatClaim.labels.length, 0);

  // 3. Floor spill cleanup grants instant cash tips scaled by stage
  const tip = eco.getSpillCleanupTip(save);
  assert.ok(tip >= 20);
});

test('Randomized shopper emotes escalate impatience stages cleanly and avoid repeating consecutive emotes', async () => {
  const emotes = await import('./shopperEmotes');

  // 1. Escalating impatience thresholds: >70% calm (0), 45-70% fidget (1), 22-45% rage_shake (2), <=22% mega_rage (3)
  assert.equal(emotes.getImpatienceStage(85, 100), 0);
  assert.equal(emotes.getImpatienceStage(60, 100), 1);
  assert.equal(emotes.getImpatienceStage(35, 100), 2);
  assert.equal(emotes.getImpatienceStage(15, 100), 3);

  const stage0 = emotes.getImpatienceVisuals(0, false, 2, false);
  const stage1 = emotes.getImpatienceVisuals(1, true, 2, false);
  const stage2 = emotes.getImpatienceVisuals(2, false, 2, false);
  const stage3 = emotes.getImpatienceVisuals(3, true, 2, false);

  assert.equal(stage0.mood, 'normal');
  assert.equal(stage0.blushLevel, 0);
  assert.equal(stage1.mood, 'fidget_tap');
  assert.ok(stage1.blushLevel > 0 && stage1.blushLevel < 0.3);
  assert.equal(stage2.mood, 'rage_shake');
  assert.ok(stage2.blushLevel >= 0.5 && stage2.steamRatePerSec > 0);
  assert.equal(stage2.icon, 'sweat');
  assert.equal(stage3.mood, 'mega_rage');
  assert.equal(stage3.blushLevel, 1.0);
  assert.equal(stage3.icon, 'anger_vein');
  assert.ok(stage3.steamRatePerSec > stage2.steamRatePerSec);

  // 2. Queue idle emotes cover hopping/peeking/shimmy when calm and never repeat lastEmote
  const calmRoll1 = emotes.pickQueueIdleEmote(0, 'none', () => 0.1);
  assert.equal(calmRoll1.emote, 'line_hop');
  const calmRoll2 = emotes.pickQueueIdleEmote(0, 'line_hop', () => 0.1);
  assert.notEqual(calmRoll2.emote, 'line_hop');
  const calmRoll3 = emotes.pickQueueIdleEmote(1, 'peek_hop', () => 0.99);
  assert.equal(calmRoll3.emote, 'shimmy_dance');

  // Heated queue emotes pick steam-puffing antics and avoid immediate repeats
  const rageRoll1 = emotes.pickQueueIdleEmote(3, 'none', () => 0.1);
  const rageRoll2 = emotes.pickQueueIdleEmote(3, rageRoll1.emote, () => 0.1);
  assert.notEqual(rageRoll2.emote, rageRoll1.emote);
  assert.equal(rageRoll1.audioCue, 'steam');
  assert.equal(rageRoll2.audioCue, 'steam');

  // 3. Shelf-grab pool includes happy_hop, shimmy_dance, and cart_wheelie
  const grab1 = emotes.pickShelfGrabEmote(false, false, 'none', () => 0.05);
  const grab2 = emotes.pickShelfGrabEmote(false, false, 'none', () => 0.55);
  const grab3 = emotes.pickShelfGrabEmote(true, false, 'none', () => 0.95);
  assert.equal(grab1.emote, 'happy_hop');
  assert.equal(grab2.emote, 'shimmy_dance');
  assert.equal(grab3.emote, 'cart_wheelie');
  assert.equal(grab3.bubbleText, 'ZOOM!');

  // 4. Checkout victory pool covers victory_spin, victory_flip, and victory_dance without repeating
  const vicSpin = emotes.pickCheckoutVictoryEmote(false, 'none', () => 0.05);
  const vicFlip = emotes.pickCheckoutVictoryEmote(true, 'none', () => 0.55);
  const vicDance = emotes.pickCheckoutVictoryEmote(false, 'none', () => 0.95);
  assert.equal(vicSpin.emote, 'victory_spin');
  assert.equal(vicFlip.emote, 'victory_flip');
  assert.equal(vicDance.emote, 'victory_dance');
  const nonRepeatVic = emotes.pickCheckoutVictoryEmote(false, 'victory_spin', () => 0.01);
  assert.notEqual(nonRepeatVic.emote, 'victory_spin');

  // 5. Queue emote cooldown speeds up when shoppers are furious
  assert.ok(emotes.getNextQueueEmoteDelay(3, () => 0.5) < emotes.getNextQueueEmoteDelay(0, () => 0.5));
});

test('Trash bin & shopper litter cleanup tips, caps, and save sanitization work cleanly', async () => {
  const eco = await import('./marketEconomy');
  const save = createInitialSaveState();

  // Closed empty shop spawns 0 litter
  assert.equal(eco.getMaxActiveLitter(save.unlockedZones), 0);
  assert.equal(save.trashCleaned, 0);

  // Open mart scales litter cap cleanly and scales cleanup tips with stage
  save.unlockedZones.push('dept_grocery', 'checkout_1');
  assert.equal(eco.getMaxActiveLitter(save.unlockedZones), 3);
  const earlyTip = eco.getLitterCleanupTip(save);
  assert.ok(earlyTip >= 10);

  save.unlockedZones.push(
    'dept_beverages',
    'dept_snacks',
    'dept_dairy',
    'checkout_2',
    'expand_bakery',
    'expand_foodcourt',
    'expand_cafe',
    'expand_galleria',
  );
  assert.ok(eco.getMaxActiveLitter(save.unlockedZones) >= 3);
  assert.ok(eco.getMaxActiveLitter(save.unlockedZones) <= 6);
  assert.ok(eco.getLitterCleanupTip(save) > earlyTip);

  // Backward-compatible sanitization preserves valid trashCleaned and defaults missing values to 0
  const sanitizedMissing = eco.sanitizeSaveState({ cash: 100 });
  assert.equal(sanitizedMissing.trashCleaned, 0);
  const sanitizedExisting = eco.sanitizeSaveState({ trashCleaned: 14 });
  assert.equal(sanitizedExisting.trashCleaned, 14);
});

test('CrazyGames SDK v3 platform mute priority, midgame ad cooldown, and Cloud Save reconciliation', async () => {
  const sdk = await import('./portalSDK');

  // 1. Platform mute ALWAYS overrides in-game unmute
  assert.equal(sdk.computeEffectiveMute(false, false), false);
  assert.equal(sdk.computeEffectiveMute(true, false), true);
  assert.equal(sdk.computeEffectiveMute(false, true), true);
  assert.equal(sdk.computeEffectiveMute(true, true), true);

  // 2. Midgame ads never trigger during tutorial, Rush Hour, early session, or before 180s cooldown
  assert.equal(sdk.isMidgameAdReady(0, 120_000, true, false), false);
  assert.equal(sdk.isMidgameAdReady(0, 120_000, false, true), false);
  assert.equal(sdk.isMidgameAdReady(0, 45_000, false, false), false);
  assert.equal(sdk.isMidgameAdReady(0, 95_000, false, false), true);
  assert.equal(sdk.isMidgameAdReady(100_000, 200_000, false, false), false);
  assert.equal(
    sdk.isMidgameAdReady(100_000, 100_000 + sdk.MIDGAME_AD_COOLDOWN_MS, false, false),
    true,
  );

  // 3. Cloud Save reconciliation picks whichever valid save has further gameplay progression
  const localSave = createInitialSaveState();
  localSave.cash = 120;
  localSave.unlockedZones = ['dept_grocery'];
  localSave.customersServed = 2;
  localSave.totalRevenue = 80;

  const cloudSave = createInitialSaveState();
  cloudSave.cash = 450;
  cloudSave.unlockedZones = ['dept_grocery', 'checkout_1', 'dept_beverages'];
  cloudSave.customersServed = 18;
  cloudSave.totalRevenue = 920;

  assert.equal(sdk.pickBetterSaveSnapshot(localSave, cloudSave), cloudSave);
  assert.equal(sdk.pickBetterSaveSnapshot(cloudSave, localSave), cloudSave);
  assert.equal(sdk.pickBetterSaveSnapshot(localSave, null), localSave);
  assert.equal(sdk.pickBetterSaveSnapshot(null, cloudSave), cloudSave);
  assert.equal(sdk.pickBetterSaveSnapshot(null, null), null);

  // 4. CrazyGames SDK initializes on CrazyGames hosts/iframes & local standalone, but skips unrelated iframes
  assert.equal(sdk.shouldInitCrazyGamesSDK('games.crazygames.com', 'https://www.crazygames.com/', true), true);
  assert.equal(sdk.shouldInitCrazyGamesSDK('cdn.example.com', 'https://developer.crazygames.com/', true), true);
  assert.equal(sdk.shouldInitCrazyGamesSDK('localhost', '', false), true);
  assert.equal(sdk.shouldInitCrazyGamesSDK('ais-dev-preview.run.app', 'https://aistudio.google.com/', true), false);

  // 5. CrazyGames SDK v3 adError(error, errorData) canonical parsing (including Basic Launch adsDisabled)
  assert.equal(sdk.parseCrazyGamesAdErrorCode('error', { code: 'adsDisabled' }), 'adsDisabled');
  assert.equal(sdk.parseCrazyGamesAdErrorCode({ code: 'adsDisabledBasicLaunch' }), 'adsDisabled');
  assert.equal(sdk.parseCrazyGamesAdErrorCode('error', { code: 'adblock' }), 'adblock');
  assert.equal(sdk.parseCrazyGamesAdErrorCode('error', { code: 'unfilled' }), 'unfilled');
  assert.equal(sdk.parseCrazyGamesAdErrorCode('error', { message: 'adCooldown active' }), 'adCooldown');
  assert.equal(sdk.parseCrazyGamesAdErrorCode('network_timeout'), 'other');

  // 6. Basic Launch & ad availability matrix never exposes broken rewarded-ad CTAs
  assert.equal(
    sdk.computeAdsAvailability({
      insideCrazyGames: true,
      adsDisabledByPlatform: false,
      adblockDetected: false,
      forcedBasicLaunchFlag: false,
    }),
    'available',
  );
  assert.equal(
    sdk.computeAdsAvailability({
      insideCrazyGames: true,
      adsDisabledByPlatform: true,
      adblockDetected: false,
      forcedBasicLaunchFlag: false,
    }),
    'disabled_basic_launch',
  );
  assert.equal(
    sdk.computeAdsAvailability({
      insideCrazyGames: true,
      adsDisabledByPlatform: false,
      adblockDetected: false,
      forcedBasicLaunchFlag: true,
    }),
    'disabled_basic_launch',
  );
  assert.equal(
    sdk.computeAdsAvailability({
      insideCrazyGames: true,
      adsDisabledByPlatform: false,
      adblockDetected: true,
      forcedBasicLaunchFlag: false,
    }),
    'adblock',
  );
  assert.equal(
    sdk.computeAdsAvailability({
      insideCrazyGames: false,
      adsDisabledByPlatform: false,
      adblockDetected: false,
      forcedBasicLaunchFlag: false,
    }),
    'unavailable_external',
  );

  // 7. Outside CrazyGames, requestRewardedAd MUST return 'disabled' and NEVER auto-grant unearned rewards
  let adEndCalled = false;
  const externalRes = await sdk.portalSDK.requestRewardedAd({
    onAdStart: () => {
      throw new Error('onAdStart must not fire when ads are unavailable');
    },
    onAdEnd: () => {
      adEndCalled = true;
    },
  });
  assert.equal(externalRes.outcome, 'disabled');
  assert.equal(externalRes.grantId, undefined);
  assert.equal(adEndCalled, false);
});

test('Lossless Cloud Save reconciliation preserves cross-device unlocks, cosmetics, milestones, and new strategy stats', async () => {
  const eco = await import('./marketEconomy');
  const sdk = await import('./portalSDK');

  const localSave = createInitialSaveState();
  localSave.cash = 240;
  localSave.unlockedZones = ['dept_grocery', 'checkout_1'];
  localSave.ownedSkins = ['classic', 'chef'];
  localSave.ownedPets = ['corgi'];
  localSave.claimedAchievements = ['first_checkout'];
  localSave.comboBundlesSold = 7;
  localSave.inspectionsPassed = 3;

  const cloudSave = createInitialSaveState();
  cloudSave.cash = 950;
  cloudSave.unlockedZones = ['dept_grocery', 'checkout_1', 'dept_beverages', 'dept_snacks'];
  cloudSave.customersServed = 32;
  cloudSave.totalRevenue = 2100;
  cloudSave.ownedSkins = ['classic', 'royal'];
  cloudSave.unlockedWorlds = ['suburbs', 'beach'];
  cloudSave.claimedAchievements = ['drive_thru_king'];
  cloudSave.comboBundlesSold = 4;
  cloudSave.inspectionsPassed = 5;

  const preferred = sdk.pickBetterSaveSnapshot(localSave, cloudSave)!;
  assert.equal(preferred, cloudSave);

  const merged = eco.reconcileSaveSnapshots(localSave, cloudSave, preferred);
  assert.equal(merged.cash, 950);
  assert.ok(merged.ownedSkins.includes('chef'));
  assert.ok(merged.ownedSkins.includes('royal'));
  assert.ok(merged.ownedPets.includes('corgi'));
  assert.ok(merged.unlockedWorlds.includes('beach'));
  assert.ok(merged.claimedAchievements.includes('first_checkout'));
  assert.ok(merged.claimedAchievements.includes('drive_thru_king'));
  assert.equal(merged.comboBundlesSold, 7);
  assert.equal(merged.inspectionsPassed, 5);
});

test('Phase 3 Supermarket Strategy: Market Trends, Flash Wholesale Discounts, Price Elasticity, Combo Bundles, and Quality Inspections', async () => {
  const strategy = await import('./marketStrategy');

  // 1. Market Trend selection only picks trends relevant to unlocked aisles and rotates without repeating
  assert.equal(strategy.pickNextMarketTrend([]), null);
  const unlocked = ['dept_grocery', 'dept_beverages', 'dept_snacks', 'dept_dairy'];
  const trend1 = strategy.pickNextMarketTrend(unlocked, null, () => 0.05);
  assert.ok(trend1);
  assert.ok(trend1.featuredDepts.length >= 1);
  const trend2 = strategy.pickNextMarketTrend(unlocked, trend1.id, () => 0.05);
  assert.ok(trend2);
  assert.notEqual(trend2.id, trend1.id);

  // 2. Active Market Trend discounts wholesale crate prices and integrates with orderWholesaleCrate
  const flashTrend = {
    ...strategy.MARKET_TREND_DEFS[0], // fresh_harvest -> grocery, dairy, flowers (-30%)
    remainingSec: 60,
    maxSec: 60,
  };
  const pricing = strategy.getEffectiveWholesaleCrateCost('grocery', flashTrend);
  assert.ok(pricing.discountPct === 0.3);
  assert.ok(pricing.cost < pricing.baseCost);
  const nonTrendingPricing = strategy.getEffectiveWholesaleCrateCost('beverages', flashTrend);
  assert.equal(nonTrendingPricing.discountPct, 0);
  assert.equal(nonTrendingPricing.cost, nonTrendingPricing.baseCost);

  const save = createInitialSaveState();
  save.cash = 100;
  const orderRes = orderWholesaleCrate(save, 'grocery', pricing.cost);
  assert.equal(orderRes.purchased, true);
  assert.equal(orderRes.cost, pricing.cost);
  assert.equal(save.cash, 100 - pricing.cost);

  // 3. Shopper Archetype Price Elasticity: Bargain Hunters reject overpriced Luxury items & grab extra on Deals
  const bargainReject = strategy.evaluateShopperPurchaseDecision('bargain', 'luxury', false, false, () => 0.1);
  assert.equal(bargainReject.accepted, false);
  assert.equal(bargainReject.reason, 'too_expensive');
  assert.equal(bargainReject.bubbleText, 'TOO PRICEY!');

  const bargainDeal = strategy.evaluateShopperPurchaseDecision('bargain', 'discount', false, false, () => 0.1);
  assert.equal(bargainDeal.accepted, true);
  assert.equal(bargainDeal.reason, 'love_deal');
  assert.ok(bargainDeal.extraGrabChance >= 0.4);

  const trendHit = strategy.evaluateShopperPurchaseDecision('trend', 'standard', true, false, () => 0.5);
  assert.equal(trendHit.accepted, true);
  assert.ok(trendHit.tipMultiplier >= 1.25);

  const vipLux = strategy.evaluateShopperPurchaseDecision('vip', 'luxury', false, false, () => 0.5);
  assert.equal(vipLux.accepted, true);
  assert.equal(vipLux.reason, 'vip_luxury');

  // 4. Cross-Aisle Combo Basket Synergies award +25% to +35% bonus
  assert.equal(strategy.evaluateBasketComboBonus(['grocery']).bundle, null);
  const freshFizzy = strategy.evaluateBasketComboBonus(['grocery', 'beverages']);
  assert.equal(freshFizzy.bundle?.id, 'fresh_refresh');
  assert.equal(freshFizzy.bonusMultiplier, 1.25);
  const feast = strategy.evaluateBasketComboBonus(['pizza', 'gelato', 'grocery']);
  assert.equal(feast.bundle?.id, 'foodcourt_feast');
  assert.equal(feast.bonusMultiplier, 1.35);

  // 5. Quality & Freshness Inspection evaluates real cleanliness, shelf stock, and satisfaction
  const cleanStore = createInitialSaveState();
  cleanStore.unlockedZones.push('dept_grocery', 'dept_beverages');
  cleanStore.shelfStock.grocery = 10;
  cleanStore.shelfStock.beverages = 10;
  cleanStore.cleanliness = 100;
  cleanStore.satisfaction = 95;
  const gradeAPlus = strategy.evaluateQualityInspection(cleanStore, 0, 0);
  assert.equal(gradeAPlus.grade, 'A+');
  assert.ok(gradeAPlus.cashBonus > 0);
  assert.ok(gradeAPlus.reputationDelta > 0);

  const messyStore = createInitialSaveState();
  messyStore.unlockedZones.push('dept_grocery', 'dept_beverages');
  messyStore.shelfStock.grocery = 0;
  messyStore.shelfStock.beverages = 0;
  messyStore.cleanliness = 58;
  messyStore.satisfaction = 42;
  const gradeC = strategy.evaluateQualityInspection(messyStore, 2, 3);
  assert.equal(gradeC.grade, 'C');
  assert.equal(gradeC.cashBonus, 0);
  assert.ok(gradeC.reputationDelta < 0);
});

test('CrazyGames SDK v3 PortalSDKBridge: Basic Launch Frame-0 hiding, Full Launch transient retry, single-flight lock, and lifecycle deduplication', async () => {
  const sdkMod = await import('./portalSDK');

  // Helper to build a realistic mock browser + CrazyGames SDK v3 environment
  function createMockEnv(opts?: {
    search?: string;
    initDelayMs?: number;
    initReject?: boolean;
    sdkEnv?: string;
    adBehavior?: (type: 'midgame' | 'rewarded', cb: Record<string, (...args: unknown[]) => void>) => void;
    dataThrowOnWrite?: boolean;
  }) {
    const calls: string[] = [];
    const cloudStore = new Map<string, string>();
    const localStore = new Map<string, string>();
    let sdkInitCount = 0;
    let propertyAccessedBeforeInit = false;
    let initResolved = false;

    const sdk: Record<string, unknown> = {
      get environment() {
        if (!initResolved) propertyAccessedBeforeInit = true;
        return opts?.sdkEnv ?? 'crazygames';
      },
      init: () => {
        sdkInitCount += 1;
        return new Promise<void>((resolve, reject) => {
          setTimeout(() => {
            if (opts?.initReject) {
              reject(new Error('init_failed'));
            } else {
              initResolved = true;
              resolve();
            }
          }, opts?.initDelayMs ?? 10);
        });
      },
      game: {
        loadingStart: () => calls.push('loadingStart'),
        loadingStop: () => calls.push('loadingStop'),
        gameplayStart: () => calls.push('gameplayStart'),
        gameplayStop: () => calls.push('gameplayStop'),
        happytime: () => calls.push('happytime'),
        settings: { muteAudio: false },
        addSettingsChangeListener: () => {},
      },
      ad: {
        hasAdblock: () => Promise.resolve(false),
        requestAd: (type: 'midgame' | 'rewarded', cb: Record<string, (...args: unknown[]) => void>) => {
          calls.push(`requestAd:${type}`);
          if (opts?.adBehavior) {
            opts.adBehavior(type, cb);
          } else {
            cb.adStarted?.();
            setTimeout(() => cb.adFinished?.(), 10);
          }
        },
      },
      data: {
        getItem: (k: string) => cloudStore.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (opts?.dataThrowOnWrite) throw new Error('cloud_write_error');
          cloudStore.set(k, v);
        },
        removeItem: (k: string) => cloudStore.delete(k),
      },
    };

    const mockWindow = {
      location: {
        hostname: 'games.crazygames.com',
        search: opts?.search ?? '',
      },
      localStorage: {
        getItem: (k: string) => localStore.get(k) ?? null,
        setItem: (k: string, v: string) => localStore.set(k, v),
        removeItem: (k: string) => localStore.delete(k),
      },
      CrazyGames: { SDK: sdk },
    } as unknown as Window & { CrazyGames?: { SDK?: typeof sdk } };
    (mockWindow as unknown as Record<string, unknown>).self = mockWindow;
    (mockWindow as unknown as Record<string, unknown>).top = {};

    const mockDoc = {
      referrer: 'https://www.crazygames.com/',
      scripts: [],
    } as unknown as Document;

    return {
      mockWindow,
      mockDoc,
      calls,
      cloudStore,
      localStore,
      getSdkInitCount: () => sdkInitCount,
      wasAccessedBeforeInit: () => propertyAccessedBeforeInit,
    };
  }

  // 1. Basic Launch mode hides ads from Frame 0 WITHOUT relying on query parameters
  {
    const env = createMockEnv();
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    assert.equal(bridge.getLaunchMode(), 'basic');
    assert.equal(bridge.getAdsAvailability(), 'disabled_basic_launch');

    // Duplicate init() calls share one promise & never invoke SDK.init() twice
    await Promise.all([bridge.init(), bridge.init()]);
    assert.equal(env.getSdkInitCount(), 1);
    assert.equal(env.wasAccessedBeforeInit(), false);
    assert.equal(bridge.isInsideCrazyGames(), true);
    assert.equal(bridge.getAdsAvailability(), 'disabled_basic_launch');
    assert.equal(bridge.canShowRewardedAds(), false);

    // Rewarded ad request in Basic Launch never calls SDK.ad.requestAd and grants nothing
    const res = await bridge.requestRewardedAd({ onAdStart: () => {}, onAdEnd: () => {} });
    assert.equal(res.outcome, 'disabled');
    assert.equal(res.grantId, undefined);
    assert.ok(!env.calls.includes('requestAd:rewarded'));

    // Authoritative Data Module: writes go to SDK.data, NOT localStorage
    const writeTarget = bridge.setAuthoritativeItem('save_key', '{"cash":500}');
    assert.equal(writeTarget, 'cloud');
    assert.equal(env.cloudStore.get('save_key'), '{"cash":500}');
    assert.equal(env.localStore.get('save_key'), undefined);

    // Deduplicated lifecycle events
    bridge.loadingStart();
    bridge.loadingStart();
    bridge.loadingStop();
    bridge.loadingStop();
    bridge.gameplayStart();
    bridge.gameplayStart();
    bridge.gameplayStop();
    bridge.gameplayStop();
    assert.deepEqual(bridge.getLifecycleCounts(), {
      loadingStart: 1,
      loadingStop: 1,
      gameplayStart: 1,
      gameplayStop: 1,
    });
  }

  // 2. Full Launch mode: transient `unfilled` stays retryable, single-flight prevents duplicates,
  //    `adFinished` grants once, and `adsDisabled` cleanly disables CTAs afterward
  {
    let attempt = 0;
    let pendingFinish: (() => void) | null = null;
    const env = createMockEnv({
      adBehavior: (_type, cb) => {
        attempt += 1;
        if (attempt === 1) {
          cb.adError?.('error', { code: 'unfilled', message: 'No ad available right now' });
        } else if (attempt === 2) {
          cb.adStarted?.();
          pendingFinish = () => cb.adFinished?.();
        } else {
          cb.adError?.('error', { code: 'adsDisabled', message: 'Ads disabled in Basic Launch' });
        }
      },
    });
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'full',
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    await bridge.init();
    bridge.loadingStop();
    assert.equal(bridge.getAdsAvailability(), 'available');

    // Attempt 1: transient unfilled error -> must NOT permanently disable ads!
    const r1 = await bridge.requestRewardedAd({ onAdStart: () => {}, onAdEnd: () => {} });
    assert.equal(r1.outcome, 'error');
    assert.equal(r1.errorCode, 'unfilled');
    assert.equal(bridge.getAdsAvailability(), 'available');

    // Attempt 2: active rewarded ad + concurrent duplicate click blocked by single-flight lock
    bridge.gameplayStart();
    let adStartCount = 0;
    let adEndCount = 0;
    const p2 = bridge.requestRewardedAd({
      onAdStart: () => {
        adStartCount += 1;
      },
      onAdEnd: () => {
        adEndCount += 1;
      },
    });
    const duplicateClick = await bridge.requestRewardedAd({ onAdStart: () => {}, onAdEnd: () => {} });
    assert.equal(duplicateClick.outcome, 'error');
    assert.equal(adStartCount, 1);
    assert.equal(bridge.getLifecycleCounts().gameplayStop, 1);

    // Finish the legitimate ad -> single unique grantId returned
    pendingFinish!();
    const r2 = await p2;
    assert.equal(r2.outcome, 'rewarded');
    assert.equal(typeof r2.grantId, 'number');
    assert.equal(adEndCount, 1);

    // Attempt 3: platform returns adsDisabled -> latches disabled_basic_launch & notifies listeners
    let latestNotified: string | null = null;
    bridge.onAdsStateChange((state) => {
      latestNotified = state;
    });
    const r3 = await bridge.requestRewardedAd({ onAdStart: () => {}, onAdEnd: () => {} });
    assert.equal(r3.outcome, 'disabled');
    assert.equal(r3.errorCode, 'adsDisabled');
    assert.equal(bridge.getAdsAvailability(), 'disabled_basic_launch');
    assert.equal(latestNotified, 'disabled_basic_launch');
  }

  // 3. SDK init timeout never reads SDK properties before init() resolves & falls back cleanly
  {
    const env = createMockEnv({ initDelayMs: 200 });
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'full',
      initTimeoutMs: 30,
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    await bridge.init();
    assert.equal(bridge.isInitialized(), true);
    assert.equal(bridge.getEnvironment(), 'timeout');
    assert.equal(bridge.isInsideCrazyGames(), false);
    assert.equal(env.wasAccessedBeforeInit(), false);
    assert.equal(bridge.getAdsAvailability(), 'unavailable_external');

    // Standalone fallback writes to localStorage cleanly
    const writeTarget = bridge.setAuthoritativeItem('save_key', '{"cash":99}');
    assert.equal(writeTarget, 'local');
    assert.equal(env.localStore.get('save_key'), '{"cash":99}');
  }

  // 4. Data Module write failure safely falls back to localStorage so player progress is not lost
  {
    const env = createMockEnv({ dataThrowOnWrite: true });
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    await bridge.init();
    const res = bridge.setAuthoritativeItem('save_key', '{"cash":777}');
    assert.equal(res, 'local');
    assert.equal(env.localStore.get('save_key'), '{"cash":777}');
  }
});

test('Deterministic Cloud Save conflict policy prevents empty overwrites, prefers Cloud on tie, and preserves worldSnapshots safely', async () => {
  const sdkMod = await import('./portalSDK');
  const eco = await import('./marketEconomy');

  // 1. Default empty save detected accurately
  const freshEmpty = createInitialSaveState();
  assert.equal(sdkMod.isDefaultEmptySave(freshEmpty), true);

  const cloudProgress = createInitialSaveState();
  cloudProgress.unlockedZones = ['dept_grocery', 'checkout_1'];
  cloudProgress.cash = 185;
  cloudProgress.customersServed = 6;
  cloudProgress.totalRevenue = 240;
  cloudProgress.updatedAtMs = 1_700_000_000_000;
  assert.equal(sdkMod.isDefaultEmptySave(cloudProgress), false);

  // Empty local save NEVER overwrites non-empty Cloud Save
  const emptyVsCloud = sdkMod.resolveSaveConflict(freshEmpty, cloudProgress, true);
  assert.equal(emptyVsCloud.winner, 'cloud');
  assert.equal(emptyVsCloud.reason, 'prevent_empty_local_overwrite');
  assert.equal(emptyVsCloud.chosen, cloudProgress);

  // Non-empty local save migrates cleanly into empty Cloud Save
  const localVsEmptyCloud = sdkMod.resolveSaveConflict(cloudProgress, freshEmpty, true);
  assert.equal(localVsEmptyCloud.winner, 'local');
  assert.equal(localVsEmptyCloud.reason, 'migrate_local_to_empty_cloud');

  // Equal progression score tie favors Cloud authoritatively
  const equalLocal = { ...cloudProgress, updatedAtMs: 1_700_000_000_000 };
  const equalCloud = { ...cloudProgress, updatedAtMs: 1_700_000_000_000 };
  const tieRes = sdkMod.resolveSaveConflict(equalLocal, equalCloud, true);
  assert.equal(tieRes.winner, 'cloud');
  assert.equal(tieRes.reason, 'tie_cloud_authoritative');

  // Reconcile preserves worldSnapshots from other snapshot without altering preferred cash/zones
  const localWithBeach = createInitialSaveState();
  localWithBeach.cash = 90;
  localWithBeach.unlockedZones = ['dept_grocery'];
  localWithBeach.unlockedWorlds = ['suburbs', 'beach'];
  localWithBeach.worldSnapshots = {
    beach: {
      unlockedZones: ['dept_grocery', 'checkout_1'],
      padProgress: {},
      shelfStock: { ...localWithBeach.shelfStock },
      warehouseStock: { ...localWithBeach.warehouseStock },
      priceTiers: { ...localWithBeach.priceTiers },
    },
  };

  const reconciled = eco.reconcileSaveSnapshots(localWithBeach, cloudProgress, cloudProgress);
  assert.equal(reconciled.cash, 185);
  assert.deepEqual(reconciled.unlockedZones, ['dept_grocery', 'checkout_1']);
  assert.ok(reconciled.unlockedWorlds.includes('beach'));
  assert.deepEqual(reconciled.worldSnapshots.beach?.unlockedZones, ['dept_grocery', 'checkout_1']);
});

test('Economy transaction guards prevent negative cash, invalid wholesale deductions, and softlocks', async () => {
  const eco = await import('./marketEconomy');
  const save = createInitialSaveState();
  save.cash = 5;

  // Insufficient cash wholesale order does not deduct or go negative
  const whFail = orderWholesaleCrate(save, 'grocery');
  assert.equal(whFail.purchased, false);
  assert.equal(save.cash, 5);

  // Insufficient cash plot expansion fails cleanly
  save.unlockedZones.push('dept_grocery', 'checkout_1', 'dept_beverages', 'dept_snacks', 'dept_dairy');
  const plotFail = eco.purchaseExpansionPlot(save, 'expand_bakery');
  assert.equal(plotFail.purchased, false);
  assert.equal(save.cash, 5);

  // Unlock pad drain never drops cash below zero
  const drain = computeUnlockDrain(5, 0, 20, 50, 1.0);
  assert.equal(drain.deducted, 5);
  assert.equal(drain.newCash, 0);
  assert.equal(drain.completed, false);
  assert.ok(drain.newCash >= 0);

  // Launch mode resolver honors Basic Launch default without query params, and QA overrides cleanly
  const sdkMod = await import('./portalSDK');
  assert.equal(sdkMod.resolveLaunchMode(undefined, ''), 'basic');
  assert.equal(sdkMod.resolveLaunchMode('basic', ''), 'basic');
  assert.equal(sdkMod.resolveLaunchMode('full', ''), 'full');
  assert.equal(sdkMod.resolveLaunchMode('basic', '?fullLaunch=true'), 'full');
  assert.equal(sdkMod.resolveLaunchMode('full', '?basicLaunch=true'), 'basic');
});











