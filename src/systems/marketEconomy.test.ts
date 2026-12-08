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

  // 3. SDK init timeout never reads SDK properties before init() resolves, never caches failure as initialized, & falls back cleanly
  {
    const env = createMockEnv({ initDelayMs: 120 });
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'full',
      initTimeoutMs: 25,
      maxAutoRetries: 0,
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    await bridge.init();
    assert.equal(bridge.isInitialized(), false);
    assert.equal(bridge.getInitStatus(), 'failed');
    assert.equal(bridge.getEnvironment(), 'timeout');
    assert.equal(bridge.isInsideCrazyGames(), false);
    assert.equal(env.wasAccessedBeforeInit(), false);
    assert.equal(bridge.getAdsAvailability(), 'unavailable_external');

    // Standalone fallback writes to localStorage cleanly while failed
    const writeTarget = bridge.setAuthoritativeItem('save_key', '{"cash":99}');
    assert.equal(writeTarget, 'local');
    assert.equal(env.localStore.get('save_key'), '{"cash":99}');
    bridge.disposeTimers();
  }

  // 4. Data Module write failure safely falls back to localStorage so player progress is not lost
  {
    const env = createMockEnv({ dataThrowOnWrite: true });
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      maxAutoRetries: 0,
      getWindow: () => env.mockWindow as never,
      getDocument: () => env.mockDoc,
    });
    await bridge.init();
    const res = bridge.setAuthoritativeItem('save_key', '{"cash":777}');
    assert.equal(res, 'local');
    assert.equal(env.localStore.get('save_key'), '{"cash":777}');
    bridge.disposeTimers();
  }
});

test('SDK initialization recovery: late script arrival, timeout recovery, rejected init retry, and duplicate init guards', async () => {
  const sdkMod = await import('./portalSDK');

  function makeWindowHost(sdkObj?: Record<string, unknown>) {
    const mockWindow: Record<string, unknown> = {
      location: { hostname: 'games.crazygames.com', search: '' },
      localStorage: {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      },
      CrazyGames: sdkObj ? { SDK: sdkObj } : undefined,
    };
    mockWindow.self = mockWindow;
    mockWindow.top = {};
    const mockDoc = { referrer: 'https://www.crazygames.com/', scripts: [] } as unknown as Document;
    return { mockWindow, mockDoc };
  }

  // 1. Late script arrival: initial init fails as script_unavailable (not cached as initialized),
  //    then recovers cleanly on retry once window.CrazyGames.SDK attaches
  {
    const { mockWindow, mockDoc } = makeWindowHost(undefined);
    let sdkInitCalls = 0;
    let readyEvents = 0;
    let calledBeforeInit = false;
    let initDone = false;

    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      scriptWaitTimeoutMs: 25,
      initTimeoutMs: 100,
      maxAutoRetries: 0,
      getWindow: () => mockWindow as never,
      getDocument: () => mockDoc,
    });
    bridge.onReady(() => {
      readyEvents += 1;
    });

    await bridge.init();
    assert.equal(bridge.isInitialized(), false);
    assert.equal(bridge.getInitStatus(), 'failed');
    assert.equal(bridge.getEnvironment(), 'script_unavailable');

    // SDK calls before successful init MUST NOT invoke SDK methods
    bridge.gameplayStart();
    bridge.loadingStart();
    bridge.happytime();

    // Script arrives late
    mockWindow.CrazyGames = {
      SDK: {
        get environment() {
          if (!initDone) calledBeforeInit = true;
          return 'crazygames';
        },
        init: async () => {
          sdkInitCalls += 1;
          initDone = true;
        },
        game: {
          loadingStart: () => {
            if (!initDone) calledBeforeInit = true;
          },
          loadingStop: () => {},
          gameplayStart: () => {
            if (!initDone) calledBeforeInit = true;
          },
          gameplayStop: () => {},
          happytime: () => {
            if (!initDone) calledBeforeInit = true;
          },
          settings: { muteAudio: false },
          addSettingsChangeListener: () => {},
        },
        data: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      },
    };

    const recovered = await bridge.retryInit();
    assert.equal(recovered, true);
    assert.equal(bridge.isInitialized(), true);
    assert.equal(bridge.getInitStatus(), 'ready');
    assert.equal(sdkInitCalls, 1);
    assert.equal(readyEvents, 1);
    assert.equal(calledBeforeInit, false);
    assert.equal(bridge.getLifecycleCounts().gameplayStart, 1);

    // Duplicate sequential init() / retryInit() after ready NEVER re-calls SDK.init()
    await bridge.init();
    await bridge.retryInit();
    assert.equal(sdkInitCalls, 1);
    bridge.disposeTimers();
  }

  // 2. Timeout then late SDK.init() resolution: retry awaits SAME in-flight promise (NEVER calls SDK.init() twice)
  {
    let resolveSlowInit!: () => void;
    let sdkInitCalls = 0;
    let accessedBeforeResolve = false;
    let resolved = false;

    const sdk = {
      get environment() {
        if (!resolved) accessedBeforeResolve = true;
        return 'crazygames';
      },
      init: () => {
        sdkInitCalls += 1;
        return new Promise<void>((resolve) => {
          resolveSlowInit = () => {
            resolved = true;
            resolve();
          };
        });
      },
      game: {
        loadingStart: () => {},
        loadingStop: () => {},
        gameplayStart: () => {},
        gameplayStop: () => {},
        settings: { muteAudio: false },
        addSettingsChangeListener: () => {},
      },
    };

    const { mockWindow, mockDoc } = makeWindowHost(sdk);
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      initTimeoutMs: 25,
      maxAutoRetries: 0,
      getWindow: () => mockWindow as never,
      getDocument: () => mockDoc,
    });

    await bridge.init();
    assert.equal(bridge.isInitialized(), false);
    assert.equal(bridge.getInitStatus(), 'failed');
    assert.equal(bridge.getEnvironment(), 'timeout');
    assert.equal(accessedBeforeResolve, false);
    assert.equal(sdkInitCalls, 1);

    // Trigger retry while original SDK.init() finishes 15ms later
    setTimeout(() => resolveSlowInit(), 15);
    const recovered = await bridge.retryInit();
    assert.equal(recovered, true);
    assert.equal(bridge.isInitialized(), true);
    assert.equal(bridge.getInitStatus(), 'ready');
    assert.equal(sdkInitCalls, 1); // Strictly single SDK.init() call!
    assert.equal(accessedBeforeResolve, false);
    bridge.disposeTimers();
  }

  // 3. Rejected SDK.init() is NOT cached as initialized, and subsequent retry succeeds cleanly
  {
    let attempt = 0;
    const sdk = {
      environment: 'crazygames',
      init: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('transient_sdk_handshake_error');
      },
      game: {
        loadingStart: () => {},
        loadingStop: () => {},
        gameplayStart: () => {},
        gameplayStop: () => {},
        settings: { muteAudio: false },
        addSettingsChangeListener: () => {},
      },
    };
    const { mockWindow, mockDoc } = makeWindowHost(sdk);
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      initTimeoutMs: 100,
      maxAutoRetries: 0,
      getWindow: () => mockWindow as never,
      getDocument: () => mockDoc,
    });

    await bridge.init();
    assert.equal(bridge.isInitialized(), false);
    assert.equal(bridge.getInitStatus(), 'failed');
    assert.equal(bridge.getEnvironment(), 'error');
    assert.equal(attempt, 1);

    // Retry invokes SDK.init() again and succeeds
    const ok = await bridge.retryInit();
    assert.equal(ok, true);
    assert.equal(bridge.isInitialized(), true);
    assert.equal(bridge.getInitStatus(), 'ready');
    assert.equal(attempt, 2);

    // Duplicate concurrent & subsequent init calls do NOT call SDK.init() a 3rd time
    await Promise.all([bridge.init(), bridge.init(), bridge.retryInit()]);
    assert.equal(attempt, 2);
    bridge.disposeTimers();
  }

  // 4. Bounded automatic retry recovers automatically after late script arrival
  {
    const { mockWindow, mockDoc } = makeWindowHost(undefined);
    let sdkInitCalls = 0;
    const bridge = new sdkMod.PortalSDKBridge({
      launchMode: 'basic',
      scriptWaitTimeoutMs: 15,
      initTimeoutMs: 100,
      maxAutoRetries: 2,
      autoRetryBaseDelayMs: 25,
      getWindow: () => mockWindow as never,
      getDocument: () => mockDoc,
    });

    await bridge.init();
    assert.equal(bridge.getInitStatus(), 'failed');

    // Attach SDK before auto-retry fires
    mockWindow.CrazyGames = {
      SDK: {
        environment: 'crazygames',
        init: async () => {
          sdkInitCalls += 1;
        },
        game: {
          loadingStart: () => {},
          loadingStop: () => {},
          settings: { muteAudio: false },
          addSettingsChangeListener: () => {},
        },
      },
    };

    await new Promise((r) => setTimeout(r, 80));
    assert.equal(bridge.isInitialized(), true);
    assert.equal(bridge.getInitStatus(), 'ready');
    assert.equal(sdkInitCalls, 1);
    bridge.disposeTimers();
  }
});

test('Timestamp-first Cloud Save conflict protection: newer Cloud vs older Local, newer Local vs older Cloud, equal timestamps, empty/corrupt saves, and conflicting worldSnapshots', async () => {
  const sdkMod = await import('./portalSDK');
  const eco = await import('./marketEconomy');

  // 1. Newer Cloud Save MUST NOT be overwritten by older Local snapshot even when Local has higher progression score
  const olderHigherLocal = createInitialSaveState();
  olderHigherLocal.updatedAtMs = 1_700_000_100_000;
  olderHigherLocal.unlockedZones = ['dept_grocery', 'checkout_1', 'dept_beverages', 'dept_snacks', 'dept_dairy'];
  olderHigherLocal.cash = 1200;
  olderHigherLocal.customersServed = 45;
  olderHigherLocal.totalRevenue = 3500;
  olderHigherLocal.ownedSkins = ['classic', 'chef'];
  olderHigherLocal.ownedPets = ['corgi'];
  olderHigherLocal.ownedThemes = ['classic_teal', 'coral_resort'];
  olderHigherLocal.claimedAchievements = ['first_checkout'];
  olderHigherLocal.claimedStageMilestones = [1, 2];
  olderHigherLocal.claimedStarMilestones = [2];
  olderHigherLocal.comboBundlesSold = 9;
  olderHigherLocal.inspectionsPassed = 4;
  olderHigherLocal.unlockedWorlds = ['suburbs', 'beach', 'skyline'];

  const newerLowerCloud = createInitialSaveState();
  newerLowerCloud.updatedAtMs = 1_700_000_500_000; // Strictly newer!
  newerLowerCloud.unlockedZones = ['dept_grocery', 'checkout_1'];
  newerLowerCloud.cash = 210;
  newerLowerCloud.customersServed = 8;
  newerLowerCloud.totalRevenue = 420;
  newerLowerCloud.ownedSkins = ['classic', 'royal'];
  newerLowerCloud.ownedPets = ['drone'];
  newerLowerCloud.ownedThemes = ['classic_teal', 'royal_gold'];
  newerLowerCloud.claimedAchievements = ['drive_thru_king'];
  newerLowerCloud.claimedStageMilestones = [1];
  newerLowerCloud.claimedStarMilestones = [3];
  newerLowerCloud.comboBundlesSold = 3;
  newerLowerCloud.inspectionsPassed = 6;
  newerLowerCloud.unlockedWorlds = ['suburbs', 'beach'];

  const newerCloudRes = sdkMod.resolveSaveConflict(olderHigherLocal, newerLowerCloud, true);
  assert.equal(newerCloudRes.winner, 'cloud');
  assert.equal(newerCloudRes.reason, 'cloud_newer_timestamp');
  assert.equal(newerCloudRes.chosen, newerLowerCloud);

  // Reconcile preserves Cloud transactional fields & tested account-level unlocks from both
  const reconciledNewerCloud = eco.reconcileSaveSnapshots(
    olderHigherLocal,
    newerLowerCloud,
    newerCloudRes.chosen!,
  );
  assert.equal(reconciledNewerCloud.cash, 210);
  assert.deepEqual(reconciledNewerCloud.unlockedZones, ['dept_grocery', 'checkout_1']);
  assert.equal(reconciledNewerCloud.customersServed, 8);
  assert.equal(reconciledNewerCloud.totalRevenue, 420);
  assert.deepEqual(reconciledNewerCloud.ownedSkins.sort(), ['chef', 'classic', 'royal']);
  assert.deepEqual(reconciledNewerCloud.ownedPets.sort(), ['corgi', 'drone']);
  assert.deepEqual(reconciledNewerCloud.ownedThemes.sort(), ['classic_teal', 'coral_resort', 'royal_gold']);
  assert.deepEqual(reconciledNewerCloud.claimedAchievements.sort(), ['drive_thru_king', 'first_checkout']);
  assert.deepEqual(reconciledNewerCloud.claimedStageMilestones.sort(), [1, 2]);
  assert.deepEqual(reconciledNewerCloud.claimedStarMilestones.sort(), [2, 3]);
  assert.equal(reconciledNewerCloud.comboBundlesSold, 9);
  assert.equal(reconciledNewerCloud.inspectionsPassed, 6);
  assert.deepEqual(reconciledNewerCloud.unlockedWorlds.sort(), ['beach', 'skyline', 'suburbs']);

  // 2. Newer Local vs Older Cloud: newer Local wins cleanly
  const newerLocal = { ...newerLowerCloud, updatedAtMs: 1_700_000_900_000, cash: 333 };
  const olderCloud = { ...olderHigherLocal, updatedAtMs: 1_700_000_200_000, cash: 999 };
  const newerLocalRes = sdkMod.resolveSaveConflict(newerLocal, olderCloud, true);
  assert.equal(newerLocalRes.winner, 'local');
  assert.equal(newerLocalRes.reason, 'local_newer_timestamp');
  assert.equal(newerLocalRes.chosen?.cash, 333);

  // 3. Equal timestamps: higher progression wins; identical progress favors Cloud authoritatively
  const eqTsLocalHigh = { ...olderHigherLocal, updatedAtMs: 1_700_000_500_000 };
  const eqTsCloudLow = { ...newerLowerCloud, updatedAtMs: 1_700_000_500_000 };
  const eqProgRes = sdkMod.resolveSaveConflict(eqTsLocalHigh, eqTsCloudLow, true);
  assert.equal(eqProgRes.winner, 'local');
  assert.equal(eqProgRes.reason, 'equal_timestamp_local_higher_progress');

  const eqIdenticalLocal = { ...newerLowerCloud, updatedAtMs: 1_700_000_500_000 };
  const eqIdenticalCloud = { ...newerLowerCloud, updatedAtMs: 1_700_000_500_000 };
  const eqTieRes = sdkMod.resolveSaveConflict(eqIdenticalLocal, eqIdenticalCloud, true);
  assert.equal(eqTieRes.winner, 'cloud');
  assert.equal(eqTieRes.reason, 'equal_timestamp_tie_cloud_authoritative');

  // 4. Empty save protection & legacy untimestamped recovery
  const freshEmpty = createInitialSaveState();
  assert.equal(sdkMod.isDefaultEmptySave(freshEmpty), true);
  assert.equal(sdkMod.resolveSaveConflict(freshEmpty, newerLowerCloud, true).reason, 'prevent_empty_local_overwrite');
  assert.equal(sdkMod.resolveSaveConflict(newerLowerCloud, freshEmpty, true).reason, 'migrate_local_to_empty_cloud');

  const legacyUntimestampedLocal = { ...olderHigherLocal, updatedAtMs: 0 };
  assert.equal(
    sdkMod.resolveSaveConflict(legacyUntimestampedLocal, newerLowerCloud, true).reason,
    'cloud_timestamped_over_legacy_local',
  );

  // 5. Corrupt save payloads return null from parseRawSaveJson and never overwrite valid saves
  assert.equal(sdkMod.parseRawSaveJson('{not valid json'), null);
  assert.equal(sdkMod.parseRawSaveJson('[1,2,3]'), null);
  assert.equal(sdkMod.parseRawSaveJson('"plain string"'), null);
  assert.equal(sdkMod.parseRawSaveJson(''), null);
  assert.equal(sdkMod.resolveSaveConflict(null, newerLowerCloud, true).winner, 'cloud');
  assert.equal(sdkMod.resolveSaveConflict(newerLowerCloud, null, true).winner, 'local');

  // 6. Conflicting worldSnapshots: preferred wins for shared inactive world (beach),
  //    other-only world (skyline) is deep-cloned without mutating source
  newerLowerCloud.worldSnapshots = {
    beach: {
      unlockedZones: ['dept_grocery'],
      padProgress: { checkout_1: 10 },
      shelfStock: { ...newerLowerCloud.shelfStock, grocery: 4 },
      warehouseStock: { ...newerLowerCloud.warehouseStock },
      priceTiers: { ...newerLowerCloud.priceTiers, grocery: 'premium' },
    },
  };
  olderHigherLocal.worldSnapshots = {
    beach: {
      unlockedZones: ['dept_grocery', 'checkout_1', 'dept_beverages'],
      padProgress: {},
      shelfStock: { ...olderHigherLocal.shelfStock, grocery: 9 },
      warehouseStock: { ...olderHigherLocal.warehouseStock },
      priceTiers: { ...olderHigherLocal.priceTiers, grocery: 'discount' },
    },
    skyline: {
      unlockedZones: ['dept_grocery', 'checkout_1'],
      padProgress: {},
      shelfStock: { ...olderHigherLocal.shelfStock, grocery: 7 },
      warehouseStock: { ...olderHigherLocal.warehouseStock },
      priceTiers: { ...olderHigherLocal.priceTiers, grocery: 'luxury' },
    },
  };

  const mergedWorlds = eco.reconcileSaveSnapshots(olderHigherLocal, newerLowerCloud, newerLowerCloud);
  // Conflicting 'beach' snapshot MUST strictly take preferred (Cloud) values!
  assert.deepEqual(mergedWorlds.worldSnapshots.beach?.unlockedZones, ['dept_grocery']);
  assert.equal(mergedWorlds.worldSnapshots.beach?.shelfStock.grocery, 4);
  assert.equal(mergedWorlds.worldSnapshots.beach?.priceTiers.grocery, 'premium');
  // Non-conflicting 'skyline' snapshot from other is preserved as an independent deep clone!
  assert.deepEqual(mergedWorlds.worldSnapshots.skyline?.unlockedZones, ['dept_grocery', 'checkout_1']);
  assert.equal(mergedWorlds.worldSnapshots.skyline?.shelfStock.grocery, 7);
  mergedWorlds.worldSnapshots.skyline!.unlockedZones.push('dept_beverages');
  assert.equal(olderHigherLocal.worldSnapshots.skyline!.unlockedZones.length, 2);
});

test('Upload pack validator checks actual cover pixel dimensions, referenced ZIP assets, backup preservation, and blocks overwrite on failure', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const pack = await import('../../scripts/pack-crazygames.mjs');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'msm-pack-test-'));
  try {
    // Helper to build a minimal valid PNG of exact (width, height) padded > 6 KB so size-only check would be fooled!
    function writeTestPng(filePath: string, width: number, height: number) {
      const header = Buffer.alloc(6000, 0);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
      header.writeUInt32BE(13, 8);
      header.write('IHDR', 12, 'ascii');
      header.writeUInt32BE(width, 16);
      header.writeUInt32BE(height, 20);
      fs.writeFileSync(filePath, header);
    }

    function makeTestZip(zipPath: string, entries: Record<string, string>) {
      const py = `
import json, sys, zipfile
zip_path = sys.argv[1]
entries = json.loads(sys.argv[2])
with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
    for k, v in entries.items():
        zf.writestr(k, v)
`;
      const res = spawnSync('python3', ['-c', py, zipPath, JSON.stringify(entries)], {
        encoding: 'utf8',
      });
      assert.equal(res.status, 0, res.stderr);
    }

    const cover16 = path.join(tmpDir, 'c16.png');
    const cover23 = path.join(tmpDir, 'c23.png');
    const cover11 = path.join(tmpDir, 'c11.png');
    const wrongCover11 = path.join(tmpDir, 'c11-wrong.png');
    writeTestPng(cover16, 1920, 1080);
    writeTestPng(cover23, 800, 1200);
    writeTestPng(cover11, 800, 800);
    writeTestPng(wrongCover11, 640, 640); // Valid PNG > 5 KB, WRONG dimensions!

    // 1. Cover dimension parser reads actual dimensions and rejects mismatch even when file size is large
    assert.deepEqual(pack.readImageDimensions(cover16), { width: 1920, height: 1080, format: 'png' });
    assert.throws(
      () =>
        pack.validateCoverDimensions([
          { path: cover16, width: 1920, height: 1080 },
          { path: cover23, width: 800, height: 1200 },
          { path: wrongCover11, width: 800, height: 800 },
        ]),
      /dimension mismatch/i,
    );

    // 2. Missing referenced asset in HTML or JS (including Vite 8 new URL(..., import.meta.url)) fails candidate ZIP validation
    const missingAssetZip = path.join(tmpDir, 'missing.zip');
    makeTestZip(missingAssetZip, {
      'index.html':
        '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><script type="module" src="./assets/app.js"></script><link rel="stylesheet" href="./assets/app.css">',
      'assets/app.js': 'const hero = new URL(`missing_hero.jpg`, import.meta.url);',
      'assets/app.css': 'body { color: #000; }',
    });
    assert.throws(() => pack.validateCandidateZip(missingAssetZip), /Missing referenced asset/i);

    // 3. Failing promoteValidatedPack NEVER overwrites existing known-good final ZIP
    const finalZip = path.join(tmpDir, 'final.zip');
    const backupZip = path.join(tmpDir, 'backup', 'prev.zip');
    fs.writeFileSync(finalZip, 'PREVIOUS_KNOWN_GOOD_ZIP_CONTENT');

    assert.throws(
      () =>
        pack.promoteValidatedPack({
          candidateZipPath: missingAssetZip,
          finalZipPath: finalZip,
          backupZipPath: backupZip,
          coverFiles: [
            { path: cover16, width: 1920, height: 1080 },
            { path: cover23, width: 800, height: 1200 },
            { path: cover11, width: 800, height: 800 },
          ],
        }),
      /Missing referenced asset/i,
    );
    assert.equal(fs.readFileSync(finalZip, 'utf8'), 'PREVIOUS_KNOWN_GOOD_ZIP_CONTENT');
    assert.equal(fs.existsSync(backupZip), false);

    // 4. Valid candidate ZIP + exact cover dimensions backs up previous known-good ZIP and promotes candidate
    const validCandidateZip = path.join(tmpDir, 'valid.candidate.zip');
    makeTestZip(validCandidateZip, {
      'index.html':
        '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><script type="module" src="./assets/app.js"></script><link rel="stylesheet" href="./assets/app.css">',
      'assets/app.js': 'const hero = "./assets/hero.jpg";',
      'assets/app.css': 'body { background: url("./hero.jpg"); }',
      'assets/hero.jpg': 'FAKE_NONEMPTY_IMAGE_BYTES',
    });

    const promo = pack.promoteValidatedPack({
      candidateZipPath: validCandidateZip,
      finalZipPath: finalZip,
      backupZipPath: backupZip,
      coverFiles: [
        { path: cover16, width: 1920, height: 1080 },
        { path: cover23, width: 800, height: 1200 },
        { path: cover11, width: 800, height: 800 },
      ],
    });
    assert.equal(fs.readFileSync(backupZip, 'utf8'), 'PREVIOUS_KNOWN_GOOD_ZIP_CONTENT');
    assert.equal(fs.existsSync(validCandidateZip), false);
    assert.ok(promo.zipReport.referencedAssets.includes('assets/hero.jpg'));
    assert.equal(promo.coverReport.length, 3);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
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












