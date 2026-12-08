export type GamePhase = 'loading' | 'title' | 'playing' | 'paused';

export type DepartmentId =
  | 'grocery'
  | 'beverages'
  | 'dairy'
  | 'snacks'
  | 'frozen'
  | 'household'
  | 'electronics'
  | 'croissant'
  | 'smoothie'
  | 'espresso'
  | 'pizza'
  | 'sushi'
  | 'flowers'
  | 'toys'
  | 'donuts'
  | 'burgers'
  | 'jewelry'
  | 'sneakers'
  | 'perfume'
  | 'gelato';

export type PriceTier = 'discount' | 'standard' | 'premium' | 'luxury';

export type PassiveGeneratorId =
  | 'arcade_zone'
  | 'vr_arena'
  | 'claw_corner'
  | 'cinema_lounge'
  | 'pet_spa'
  | 'ev_chargers'
  | 'valet_lot'
  | 'cold_vault'
  | 'tech_showcase'
  | 'drone_hub';

export type MarketZoneId =
  // 7 Physical Adjacent Plot Expansions!
  | 'expand_bakery'
  | 'expand_coldstorage'
  | 'expand_cafe'
  | 'expand_foodcourt'
  | 'expand_garden'
  | 'expand_galleria'
  | 'expand_electronics'
  // Retail Departments
  | 'dept_grocery'
  | 'dept_beverages'
  | 'dept_dairy'
  | 'dept_snacks'
  | 'dept_frozen'
  | 'dept_household'
  | 'dept_electronics'
  | 'dept_flowers'
  | 'dept_toys'
  | 'dept_jewelry'
  | 'dept_sneakers'
  | 'dept_perfume'
  // Live Artisan & Food Court Cooking Stations
  | 'station_bakery'
  | 'station_juice'
  | 'station_donuts'
  | 'station_cafe'
  | 'station_pizza'
  | 'station_sushi'
  | 'station_burgers'
  | 'station_gelato'
  // Passive Cash Tower Attractions (10!)
  | 'arcade_zone'
  | 'vr_arena'
  | 'claw_corner'
  | 'cinema_lounge'
  | 'pet_spa'
  | 'ev_chargers'
  | 'valet_lot'
  | 'cold_vault'
  | 'tech_showcase'
  | 'drone_hub'
  // Vehicles, Infrastructure & Automation Expansions
  | 'vehicle_scooter'
  | 'drive_thru'
  | 'drivethru_lane2'
  | 'warehouse_autoloader'
  | 'plaza_fountain_vip'
  | 'checkout_1'
  | 'checkout_2'
  | 'checkout_3'
  | 'checkout_4'
  // Hired Crew
  | 'staff_cashier'
  | 'staff_cashier_2'
  | 'staff_stocker'
  | 'staff_stocker_2'
  | 'staff_baker'
  | 'staff_drivethru'
  | 'staff_security';

export type UpgradeKey =
  | 'playerSpeed'
  | 'playerCapacity'
  | 'shelfCapacity'
  | 'checkoutSpeed'
  | 'staffSpeed'
  | 'storeMarketing'
  | 'storeRemodel';

export type EmployeeRole = 'cashier' | 'stocker' | 'baker' | 'drivethru' | 'security';

export type WingId =
  | 'hall'
  | 'bakery'
  | 'coldstorage'
  | 'foodcourt'
  | 'galleria'
  | 'electronics'
  | 'garden'
  | 'drivethru'
  | 'plaza'
  | 'warehouse';

export interface ExpansionPlotDef {
  id: MarketZoneId;
  wing: WingId;
  name: string;
  directionLabel: string;
  floorStyleName: string;
  floorSwatchHex: string;
  accentHex: string;
  cost: number;
  perkSummary: string;
  prerequisite?: MarketZoneId;
  x: number;
  z: number;
}

export type BoosterType =
  | 'turbo_speed'
  | 'cash_magnet'
  | 'fever_2x'
  | 'mega_restock'
  | 'mega_carry';

export type RandomOfferKind =
  | 'upgrade_discount'
  | 'temp_speed'
  | 'temp_carry'
  | 'temp_magnet'
  | 'temp_fever'
  | 'free_stock_drop'
  | 'investor_briefcase';

export interface RandomOfferState {
  id: number;
  kind: RandomOfferKind;
  title: string;
  subtitle: string;
  badgeLabel: string;
  cost: number;
  originalCost?: number;
  upgradeKey?: UpgradeKey;
  rewardCash?: number;
  accentHex: string;
  remainingSec: number;
  maxSec: number;
  x: number;
  z: number;
}

export type WorldId = 'suburbs' | 'beach' | 'skyline';

export type SkinId = 'classic' | 'chef' | 'surfer' | 'neon' | 'cyber' | 'royal';

export type PetId = 'none' | 'corgi' | 'drone' | 'chefcat' | 'robocart';

export type ThemeId = 'classic_teal' | 'coral_resort' | 'midnight_luxe' | 'royal_gold';

export type DailyPerkId =
  | 'espresso_sprint'
  | 'vip_magnet'
  | 'golden_tags'
  | 'mega_vacuum'
  | 'instant_grant';

export type QuestMetric =
  | 'itemsSold'
  | 'driveThruServed'
  | 'artisanCrafted'
  | 'shelvesRestocked'
  | 'thievesCaught'
  | 'deliveryPallets';

export interface DailyQuest {
  id: string;
  title: string;
  metric: QuestMetric;
  current: number;
  target: number;
  rewardCash: number;
  rewardXp: number;
  claimed: boolean;
}

export interface DaySummaryReport {
  completedDay: number;
  worldName: string;
  revenue: number;
  expenses: number;
  staffWages: number;
  netProfit: number;
  customersServed: number;
  itemsSold: number;
  perkChoices: DailyPerkId[];
}

export interface WorldStoreSnapshot {
  unlockedZones: MarketZoneId[];
  padProgress: Partial<Record<MarketZoneId, number>>;
  shelfStock: Record<DepartmentId, number>;
  warehouseStock: Record<DepartmentId, number>;
  priceTiers: Record<DepartmentId, PriceTier>;
}

export type CustomerAIState =
  | 'ENTERING'
  | 'GRABBING_CART'
  | 'BROWSING'
  | 'PICKING_PRODUCT'
  | 'QUEUEING_CHECKOUT'
  | 'PAYING'
  | 'LEAVING';

export type EmployeeAIState =
  | 'IDLE'
  | 'MOVING'
  | 'WORKING'
  | 'FETCHING_STOCK'
  | 'RESTOCKING'
  | 'CRAFTING'
  | 'CHASING_THIEF'
  | 'COLLECTING_CASH';

export interface DepartmentDef {
  id: DepartmentId;
  zoneId: MarketZoneId;
  name: string;
  shortLabel: string;
  productName: string;
  aisleLabel: string;
  isArtisan?: boolean;
  inputDept?: DepartmentId;
  wholesaleUnitCost: number;
  baseRetailPrice: number;
  crateBatchSize: number;
  baseShelfCapacity: number;
  accentColor: number;
  accentHex: string;
  shelfX: number;
  shelfZ: number;
  shopperStandX: number;
  shopperStandZ: number;
  restockStandX: number;
  restockStandZ: number;
  warehouseX: number;
  warehouseZ: number;
  machineX?: number;
  machineZ?: number;
  fixtureType:
    | 'produce'
    | 'gondola'
    | 'cooler'
    | 'freezer'
    | 'electronics'
    | 'bakery'
    | 'juice'
    | 'cafe'
    | 'pizza'
    | 'sushi'
    | 'flowers'
    | 'toys'
    | 'donuts'
    | 'burgers'
    | 'jewelry'
    | 'sneakers'
    | 'perfume'
    | 'gelato';
}

export interface UnlockPadDef {
  id: MarketZoneId;
  label: string;
  sublabel: string;
  cost: number;
  x: number;
  z: number;
  accentColor: number;
  accentHex: string;
  xpReward: number;
  prerequisite?: MarketZoneId;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  rewardXp: number;
  metric:
    | 'customersServed'
    | 'itemsSold'
    | 'shelvesRestocked'
    | 'artisanCrafted'
    | 'driveThruServed'
    | 'thievesCaught'
    | 'unlockedZonesCount'
    | 'vipServed'
    | 'staffHiredCount'
    | 'totalRevenue';
}

export interface AchievementProgress {
  def: AchievementDef;
  current: number;
  unlocked: boolean;
  claimed: boolean;
}

export interface DailyObjective {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface ActiveEventBanner {
  type: 'rush_hour' | 'vip_limo' | 'shoplifter' | 'delivery_rush';
  title: string;
  subtitle: string;
  remainingSec: number;
  maxSec: number;
}

export interface ActiveBooster {
  type: BoosterType;
  label: string;
  remainingSec: number;
  maxSec: number;
}

export interface RewardNotification {
  id: number;
  title: string;
  detail: string;
  accent: 'teal' | 'amber' | 'green' | 'red';
}

export interface InventoryAlert {
  deptId: DepartmentId;
  deptName: string;
  kind: 'shelf_empty' | 'shelf_low' | 'warehouse_empty';
}

export interface SaveState {
  version: number;
  updatedAtMs?: number;
  cash: number;
  xp: number;
  level: number;
  dayNumber: number;
  dayTimeSec: number;
  reputation: number;
  satisfaction: number;
  cleanliness: number;
  customersServed: number;
  itemsSold: number;
  shelvesRestocked: number;
  spillsCleaned: number;
  trashCleaned: number;
  artisanCrafted: number;
  driveThruServed: number;
  thievesCaught: number;
  deliveryPalletsCollected: number;
  vipServed: number;
  totalRevenue: number;
  totalExpenses: number;
  dailyRevenue: number;
  dailyExpenses: number;
  dailyItemsSold: number;
  dailyCustomersServed: number;
  deptUnitsSold: Record<DepartmentId, number>;
  warehouseStock: Record<DepartmentId, number>;
  shelfStock: Record<DepartmentId, number>;
  priceTiers: Record<DepartmentId, PriceTier>;
  unlockedZones: MarketZoneId[];
  padProgress: Partial<Record<MarketZoneId, number>>;
  upgrades: Record<UpgradeKey, number>;
  claimedAchievements: string[];
  claimedStageMilestones: number[];
  claimedStarMilestones: number[];
  // Commercial Portal Expansion State (v4)
  activeWorldId: WorldId;
  unlockedWorlds: WorldId[];
  worldSnapshots: Partial<Record<WorldId, WorldStoreSnapshot>>;
  equippedSkin: SkinId;
  ownedSkins: SkinId[];
  equippedPet: PetId;
  ownedPets: PetId[];
  equippedTheme: ThemeId;
  ownedThemes: ThemeId[];
  tutorialStep: number; // 0..4 active, 5 = complete
  dailyQuests: DailyQuest[];
  questCounter: number;
  activeDailyPerk: DailyPerkId | null;
  spotlightDept: DepartmentId | null;
  comboBundlesSold: number;
  inspectionsPassed: number;
  muted: boolean;
  musicEnabled: boolean;
}

export interface DepartmentHUDSnapshot {
  id: DepartmentId;
  zoneId: MarketZoneId;
  name: string;
  productName: string;
  aisleLabel: string;
  accentHex: string;
  isArtisan: boolean;
  unlocked: boolean;
  shelfStock: number;
  shelfCapacity: number;
  warehouseStock: number;
  wholesaleUnitCost: number;
  crateBatchSize: number;
  crateCost: number;
  priceTier: PriceTier;
  retailPrice: number;
  profitPerUnit: number;
  marginPct: number;
  demandMult: number;
  unitsSold: number;
  isTrending: boolean;
  isSpotlight: boolean;
  effectiveCrateCost: number;
  wholesaleDiscountPct: number;
}

export interface EmployeeHUDSnapshot {
  role: EmployeeRole;
  zoneId: MarketZoneId;
  name: string;
  description: string;
  hired: boolean;
  hireCost: number;
  dailyWage: number;
  state: string;
}

export type ShelfStockStatus = 'ok' | 'low' | 'empty';

export interface MiniMapShelfMarker {
  id: DepartmentId;
  label: string;
  x: number;
  z: number;
  status: ShelfStockStatus;
  accentHex: string;
  isArtisan: boolean;
}

export interface MiniMapBayMarker {
  id: DepartmentId;
  x: number;
  z: number;
  stock: number;
  accentHex: string;
}

export interface RushChallengeState {
  id: number;
  title: string;
  subtitle: string;
  kind: 'serve' | 'restock';
  current: number;
  target: number;
  remainingSec: number;
  maxSec: number;
  rewardCash: number;
}

export interface PrizeWheelSlice {
  id: string;
  label: string;
  sublabel?: string;
  colorHex: string;
  kind: 'cash' | 'fever' | 'restock' | 'vip_wave';
  amount: number;
}

export interface NextExpansionHint {
  id: MarketZoneId;
  label: string;
  cost: number;
  remainingCost: number;
  x: number;
  z: number;
  wing: WingId;
  isWingExpansion: boolean;
  affordable: boolean;
}

export interface StoreStageInfo {
  stageNumber: number;
  title: string;
  nextTitle: string | null;
  currentCount: number;
  nextTarget: number;
  progressPct: number;
  accentHex: string;
}

export interface MiniMapSnapshot {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  shelves: MiniMapShelfMarker[];
  warehouseBays: MiniMapBayMarker[];
  checkouts: { x: number; z: number; hasCash: boolean; hasCustomer: boolean }[];
  driveThruWaiting: boolean;
  arcadePos: { x: number; z: number; hasCash: boolean } | null;
  generatorDots: { id: PassiveGeneratorId; x: number; z: number; hasCash: boolean }[];
  expandedWings: {
    bakery: boolean;
    coldstorage: boolean;
    cafe: boolean;
    foodcourt: boolean;
    garden: boolean;
    galleria: boolean;
    electronics: boolean;
  };
  mysteryCrate: { x: number; z: number } | null;
  deliveryPallets: { x: number; z: number }[];
  thiefPos: { x: number; z: number } | null;
}

export interface JoystickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

export interface HUDState {
  phase: GamePhase;
  cash: number;
  level: number;
  xp: number;
  xpToNext: number;
  dayNumber: number;
  dayProgressPct: number;
  starRating: number;
  satisfaction: number;
  cleanliness: number;
  reputation: number;
  activeCustomers: number;
  maxCustomerCapacity: number;
  driveThruQueueCount: number;
  driveThruServed: number;
  artisanCrafted: number;
  thievesCaught: number;
  deliveryPalletsCollected: number;
  activeThiefAlert: boolean;
  deliveryRushActive: boolean;
  comboCount: number;
  dailyRevenue: number;
  dailyExpenses: number;
  dailyNetProfit: number;
  totalRevenue: number;
  totalExpenses: number;
  customersServed: number;
  itemsSold: number;
  shelvesRestocked: number;
  spillsCleaned: number;
  trashCleaned: number;
  carryingCount: number;
  carryingTrashCount: number;
  carryingCapacity: number;
  carryingTypes: DepartmentId[];
  unlockedZones: MarketZoneId[];
  unlockedCount: number;
  totalUnlockableCount: number;
  departments: DepartmentHUDSnapshot[];
  employees: EmployeeHUDSnapshot[];
  upgrades: Record<UpgradeKey, number>;
  achievements: AchievementProgress[];
  unclaimedAchievements: number;
  dailyObjectives: DailyObjective[];
  inventoryAlerts: InventoryAlert[];
  currentObjective: string;
  // Commercial v4 HUD fields
  activeWorldId: WorldId;
  activeWorldName: string;
  activeWorldMultiplier: number;
  unlockedWorlds: WorldId[];
  equippedSkin: SkinId;
  ownedSkins: SkinId[];
  equippedPet: PetId;
  ownedPets: PetId[];
  equippedTheme: ThemeId;
  ownedThemes: ThemeId[];
  tutorialStep: number;
  tutorialTitle: string | null;
  dailyQuests: DailyQuest[];
  unclaimedQuests: number;
  activeDailyPerk: DailyPerkId | null;
  daySummary: DaySummaryReport | null;
  activeEvent: ActiveEventBanner | null;
  activeBooster: ActiveBooster | null;
  notification: RewardNotification | null;
  muted: boolean;
  musicEnabled: boolean;
  joystick: JoystickVisualState;
  miniMap: MiniMapSnapshot;
  // Mega-Mall High-Dopamine Action Mechanics
  feverPct: number;
  feverActiveSec: number;
  dashStaminaPct: number;
  isDashing: boolean;
  scooterUnlocked: boolean;
  ridingScooter: boolean;
  prizeWheelReady: boolean;
  prizeWheelCooldownSec: number;
  activeChallenge: RushChallengeState | null;
  arcadeCashPending: number;
  nextExpansion: NextExpansionHint | null;
  expandedWingCount: number;
  totalExpandableWings: number;
  storeStage: StoreStageInfo;
  isOnboardingMode: boolean;
  activeRandomOffer: RandomOfferState | null;
  rushHourActiveSec: number;
  rushHourMaxSec: number;
  rushHourCooldownSec: number;
  warehouseRefillProgressPct: number;
  // Supermarket Strategy & Operations (Phase 3)
  spotlightDept: DepartmentId | null;
  activeMarketTrend: {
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
  } | null;
  nextInspectionSec: number;
  lastInspection: {
    grade: 'A+' | 'A' | 'B' | 'C';
    score: number;
    cleanScore: number;
    stockScore: number;
    serviceScore: number;
    cashBonus: number;
    reputationDelta: number;
    summary: string;
  } | null;
  comboBundlesSold: number;
  inspectionsPassed: number;
  // CrazyGames SDK v3 / Basic Launch compliance state
  launchMode: 'basic' | 'full';
  adsAvailability: 'available' | 'disabled_basic_launch' | 'adblock' | 'unavailable_external';
  adBusy: boolean;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
