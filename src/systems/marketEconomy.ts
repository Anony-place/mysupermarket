import {
  DailyObjective,
  DepartmentDef,
  DepartmentId,
  EmployeeRole,
  ExpansionPlotDef,
  InventoryAlert,
  MarketZoneId,
  NextExpansionHint,
  PassiveGeneratorId,
  PriceTier,
  PrizeWheelSlice,
  SaveState,
  ShelfStockStatus,
  StoreStageInfo,
  UnlockPadDef,
  UpgradeKey,
  WingId,
  WorldId,
  WorldStoreSnapshot,
} from '../game/types';
import {
  TUTORIAL_COMPLETE_STEP,
  createInitialDailyQuests,
  getPerkDef,
  getPetBuffs,
  getWorldDef,
  getWorldMultiplier,
} from './commercialContent';

export const SAVE_VERSION = 7;
export const SAVE_STORAGE_KEY = 'my_super_mart_save_v7';
export const DAY_LENGTH_SECONDS = 90;

export interface PassiveGeneratorDef {
  id: PassiveGeneratorId;
  label: string;
  shortLabel: string;
  x: number;
  z: number;
  cashX: number;
  cashZ: number;
  basePayout: number;
  intervalSec: number;
  accentColor: number;
  accentHex: string;
  prerequisite?: MarketZoneId;
}

export const PASSIVE_GENERATOR_DEFS: PassiveGeneratorDef[] = [
  {
    id: 'claw_corner',
    label: 'Claw Machine Corner',
    shortLabel: 'CLAW',
    x: -10.1,
    z: 6.2,
    cashX: -8.3,
    cashZ: 6.2,
    basePayout: 12,
    intervalSec: 7.5,
    accentColor: 0xec4899,
    accentHex: '#ec4899',
  },
  {
    id: 'arcade_zone',
    label: 'Mega Arcade Hall',
    shortLabel: 'ARCADE',
    x: -33.4,
    z: 6.4,
    cashX: -30.8,
    cashZ: 6.4,
    basePayout: 26,
    intervalSec: 7.0,
    accentColor: 0x7c3aed,
    accentHex: '#7c3aed',
    prerequisite: 'expand_foodcourt',
  },
  {
    id: 'vr_arena',
    label: 'Cyber VR Arena',
    shortLabel: 'VR POD',
    x: -24.2,
    z: 0.4,
    cashX: -24.2,
    cashZ: 2.3,
    basePayout: 38,
    intervalSec: 6.8,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    prerequisite: 'arcade_zone',
  },
  {
    id: 'ev_chargers',
    label: 'EV Supercharger Hub',
    shortLabel: 'EV HUB',
    x: 22.8,
    z: 11.4,
    cashX: 20.8,
    cashZ: 11.4,
    basePayout: 32,
    intervalSec: 7.0,
    accentColor: 0x10b981,
    accentHex: '#10b981',
    prerequisite: 'drivethru_lane2',
  },
  {
    id: 'pet_spa',
    label: 'Luxury Pet Spa',
    shortLabel: 'PET SPA',
    x: -26.4,
    z: 17.4,
    cashX: -24.0,
    cashZ: 17.4,
    basePayout: 36,
    intervalSec: 6.8,
    accentColor: 0xf43f5e,
    accentHex: '#f43f5e',
    prerequisite: 'expand_garden',
  },
  {
    id: 'valet_lot',
    label: 'VIP Valet Parking',
    shortLabel: 'VALET',
    x: -33.6,
    z: 16.8,
    cashX: -31.2,
    cashZ: 16.8,
    basePayout: 46,
    intervalSec: 6.5,
    accentColor: 0xf59e0b,
    accentHex: '#f59e0b',
    prerequisite: 'pet_spa',
  },
  {
    id: 'cinema_lounge',
    label: 'VIP Luxury Cinema',
    shortLabel: 'CINEMA',
    x: 23.4,
    z: -12.4,
    cashX: 20.6,
    cashZ: -12.4,
    basePayout: 64,
    intervalSec: 6.2,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    prerequisite: 'expand_galleria',
  },
  {
    id: 'cold_vault',
    label: 'Walk-In Blast Chiller',
    shortLabel: 'CHILLER',
    x: -32.2,
    z: -13.0,
    cashX: -29.2,
    cashZ: -13.0,
    basePayout: 30,
    intervalSec: 7.0,
    accentColor: 0x0284c7,
    accentHex: '#0284c7',
    prerequisite: 'expand_coldstorage',
  },
  {
    id: 'tech_showcase',
    label: 'Cyber Tech Showcase',
    shortLabel: 'TECH LAB',
    x: 33.4,
    z: -12.6,
    cashX: 30.8,
    cashZ: -12.6,
    basePayout: 72,
    intervalSec: 6.2,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    prerequisite: 'expand_electronics',
  },
  {
    id: 'drone_hub',
    label: 'Smart Drone Delivery Pad',
    shortLabel: 'DRONE PAD',
    x: 34.4,
    z: -7.2,
    cashX: 31.4,
    cashZ: -7.2,
    basePayout: 88,
    intervalSec: 6.0,
    accentColor: 0x8b5cf6,
    accentHex: '#8b5cf6',
    prerequisite: 'tech_showcase',
  },
];

export const WING_EXPANSION_IDS: MarketZoneId[] = [
  'expand_bakery',
  'expand_coldstorage',
  'expand_cafe',
  'expand_foodcourt',
  'expand_garden',
  'expand_galleria',
  'expand_electronics',
];

export const EXPANSION_PLOT_DEFS: ExpansionPlotDef[] = [
  {
    id: 'expand_bakery',
    wing: 'bakery',
    name: 'Bakery & Juice Wing',
    directionLabel: 'West Adjacent Plot',
    floorStyleName: 'Warm Terracotta Checker Tile',
    floorSwatchHex: '#fed7aa',
    accentHex: '#f59e0b',
    cost: 480,
    perkSummary: 'Unlocks Bakery Oven, Juice Press & Donut Fryer floor space',
    prerequisite: 'dept_dairy',
    x: -10.4,
    z: 2.0,
  },
  {
    id: 'expand_coldstorage',
    wing: 'coldstorage',
    name: 'Cold Storage Wing',
    directionLabel: 'North-West Plot',
    floorStyleName: 'Chilled Frost Diamond-Plate',
    floorSwatchHex: '#bae6fd',
    accentHex: '#0284c7',
    cost: 780,
    perkSummary: 'Walk-in freezer floor · +15% Dairy, Frozen & Gelato profit + Blast Chiller',
    prerequisite: 'expand_bakery',
    x: -25.2,
    z: -11.4,
  },
  {
    id: 'expand_cafe',
    wing: 'plaza',
    name: 'Outdoor Cafe Patio',
    directionLabel: 'South Adjacent Plot',
    floorStyleName: 'Sunlit Cobblestone Terrace',
    floorSwatchHex: '#fde68a',
    accentHex: '#d97706',
    cost: 1050,
    perkSummary: 'Transforms south patio with Espresso Bar, umbrella seating & stalls',
    prerequisite: 'expand_bakery',
    x: -5.6,
    z: 11.4,
  },
  {
    id: 'expand_foodcourt',
    wing: 'foodcourt',
    name: 'Mega Food Court',
    directionLabel: 'Far-West Plot',
    floorStyleName: 'Bistro Cream & Crimson Floor',
    floorSwatchHex: '#fecaca',
    accentHex: '#dc2626',
    cost: 1450,
    perkSummary: 'Adds Pizza Oven, Sushi Counter, Burger Grill, Arcade & VR Arena',
    prerequisite: 'expand_coldstorage',
    x: -21.2,
    z: 2.0,
  },
  {
    id: 'expand_garden',
    wing: 'garden',
    name: 'Garden & Pet Plaza',
    directionLabel: 'South-West Plot',
    floorStyleName: 'Botanical Green Flagstone',
    floorSwatchHex: '#bbf7d0',
    accentHex: '#10b981',
    cost: 1750,
    perkSummary: 'Adds Gelato Cart, Luxury Pet Spa & VIP Valet Parking lot',
    prerequisite: 'expand_cafe',
    x: -21.2,
    z: 13.8,
  },
  {
    id: 'expand_galleria',
    wing: 'galleria',
    name: 'VIP Luxury Galleria',
    directionLabel: 'North-East Plot',
    floorStyleName: 'Polished Gold-Trim Marble',
    floorSwatchHex: '#fef08a',
    accentHex: '#eab308',
    cost: 2450,
    perkSummary: 'Adds Jewelry, Sneakers & Perfume Boutiques + VIP Luxury Cinema',
    prerequisite: 'expand_foodcourt',
    x: 10.4,
    z: -7.0,
  },
  {
    id: 'expand_electronics',
    wing: 'electronics',
    name: 'Electronics & Tech Wing',
    directionLabel: 'Far-East Plot',
    floorStyleName: 'Obsidian Neon Cyber-Grid',
    floorSwatchHex: '#1e293b',
    accentHex: '#06b6d4',
    cost: 3400,
    perkSummary: 'Sleek neon-slate tech floor · +20% Tech profit + Cyber Showcase & Drone Pad',
    prerequisite: 'expand_galleria',
    x: 26.2,
    z: -9.7,
  },
];

export const PRICE_TIER_CONFIG: Record<
  PriceTier,
  {
    label: string;
    priceMult: number;
    demandMult: number;
    satisfactionDelta: number;
  }
> = {
  discount: {
    label: 'Discount (-15%)',
    priceMult: 0.85,
    demandMult: 1.25,
    satisfactionDelta: 0.8,
  },
  standard: {
    label: 'Standard',
    priceMult: 1.0,
    demandMult: 1.0,
    satisfactionDelta: 0.35,
  },
  premium: {
    label: 'Premium (+15%)',
    priceMult: 1.15,
    demandMult: 0.9,
    satisfactionDelta: -0.15,
  },
  luxury: {
    label: 'Luxury (+30%)',
    priceMult: 1.3,
    demandMult: 0.75,
    satisfactionDelta: -0.55,
  },
};

export const DEPARTMENT_DEFS: DepartmentDef[] = [
  // ---- CENTRAL FLAGSHIP MARKET HALL (x: -11..11) ----
  {
    id: 'grocery',
    zoneId: 'dept_grocery',
    name: 'Produce & Grocery',
    shortLabel: 'PRODUCE',
    productName: 'Fresh Apples',
    aisleLabel: 'Hall · Aisle 1',
    wholesaleUnitCost: 2,
    baseRetailPrice: 7,
    crateBatchSize: 10,
    baseShelfCapacity: 8,
    accentColor: 0x16a34a,
    accentHex: '#16a34a',
    shelfX: -6.8,
    shelfZ: 2.2,
    shopperStandX: -4.6,
    shopperStandZ: 2.2,
    restockStandX: -4.6,
    restockStandZ: 2.2,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    fixtureType: 'produce',
  },
  {
    id: 'beverages',
    zoneId: 'dept_beverages',
    name: 'Cold Beverages',
    shortLabel: 'DRINKS',
    productName: 'Sparkling Soda',
    aisleLabel: 'Hall · Aisle 2',
    wholesaleUnitCost: 3,
    baseRetailPrice: 11,
    crateBatchSize: 10,
    baseShelfCapacity: 8,
    accentColor: 0xea580c,
    accentHex: '#ea580c',
    shelfX: -6.8,
    shelfZ: -2.6,
    shopperStandX: -4.6,
    shopperStandZ: -2.6,
    restockStandX: -4.6,
    restockStandZ: -2.6,
    warehouseX: -9.8,
    warehouseZ: -12.4,
    fixtureType: 'gondola',
  },
  {
    id: 'dairy',
    zoneId: 'dept_dairy',
    name: 'Dairy Coolers',
    shortLabel: 'DAIRY',
    productName: 'Organic Milk',
    aisleLabel: 'Hall · Chilled',
    wholesaleUnitCost: 6,
    baseRetailPrice: 19,
    crateBatchSize: 10,
    baseShelfCapacity: 8,
    accentColor: 0x0284c7,
    accentHex: '#0284c7',
    shelfX: -6.8,
    shelfZ: -7.0,
    shopperStandX: -4.6,
    shopperStandZ: -7.0,
    restockStandX: -4.6,
    restockStandZ: -7.0,
    warehouseX: -7.0,
    warehouseZ: -12.4,
    fixtureType: 'cooler',
  },
  {
    id: 'snacks',
    zoneId: 'dept_snacks',
    name: 'Snacks & Crunch',
    shortLabel: 'SNACKS',
    productName: 'Gold Chips',
    aisleLabel: 'Hall · Center',
    wholesaleUnitCost: 5,
    baseRetailPrice: 15,
    crateBatchSize: 10,
    baseShelfCapacity: 8,
    accentColor: 0xd97706,
    accentHex: '#d97706',
    shelfX: 0.0,
    shelfZ: 1.4,
    shopperStandX: 2.2,
    shopperStandZ: 1.4,
    restockStandX: -2.2,
    restockStandZ: 1.4,
    warehouseX: -4.2,
    warehouseZ: -12.4,
    fixtureType: 'gondola',
  },
  {
    id: 'frozen',
    zoneId: 'dept_frozen',
    name: 'Frozen Island',
    shortLabel: 'FROZEN',
    productName: 'Frozen Treats',
    aisleLabel: 'Hall · Freezer',
    wholesaleUnitCost: 8,
    baseRetailPrice: 24,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    shelfX: 0.0,
    shelfZ: -4.2,
    shopperStandX: 2.2,
    shopperStandZ: -4.2,
    restockStandX: -2.2,
    restockStandZ: -4.2,
    warehouseX: -1.4,
    warehouseZ: -12.4,
    fixtureType: 'freezer',
  },
  {
    id: 'household',
    zoneId: 'dept_household',
    name: 'Household Care',
    shortLabel: 'HOME',
    productName: 'Fresh Detergent',
    aisleLabel: 'Hall · East',
    wholesaleUnitCost: 10,
    baseRetailPrice: 30,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0x0f766e,
    accentHex: '#0f766e',
    shelfX: 6.4,
    shelfZ: -5.6,
    shopperStandX: 4.2,
    shopperStandZ: -5.6,
    restockStandX: 4.2,
    restockStandZ: -5.6,
    warehouseX: 1.4,
    warehouseZ: -12.4,
    fixtureType: 'gondola',
  },
  {
    id: 'electronics',
    zoneId: 'dept_electronics',
    name: 'Tech Pavilion',
    shortLabel: 'TECH',
    productName: 'Smart Headphones',
    aisleLabel: 'Hall · VIP Tech',
    wholesaleUnitCost: 18,
    baseRetailPrice: 54,
    crateBatchSize: 6,
    baseShelfCapacity: 8,
    accentColor: 0x7c3aed,
    accentHex: '#7c3aed',
    shelfX: 6.4,
    shelfZ: -1.0,
    shopperStandX: 4.2,
    shopperStandZ: -1.0,
    restockStandX: 4.2,
    restockStandZ: -1.0,
    warehouseX: -15.4,
    warehouseZ: -12.4,
    fixtureType: 'electronics',
  },
  // ---- WING 2: WEST ARTISAN BAKERY WING (expand_bakery) ----
  {
    id: 'croissant',
    zoneId: 'station_bakery',
    name: 'Artisan Bakery',
    shortLabel: 'BAKERY',
    productName: 'Warm Croissants',
    aisleLabel: 'Bakery · Oven',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 5,
    baseRetailPrice: 24,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xf97316,
    accentHex: '#f97316',
    shelfX: -14.2,
    shelfZ: 2.0,
    shopperStandX: -12.2,
    shopperStandZ: 2.0,
    restockStandX: -15.6,
    restockStandZ: 2.0,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -18.2,
    machineZ: 2.0,
    fixtureType: 'bakery',
  },
  {
    id: 'smoothie',
    zoneId: 'station_juice',
    name: 'Fresh Juice Bar',
    shortLabel: 'JUICE',
    productName: 'Berry Smoothies',
    aisleLabel: 'Bakery · Press',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 6,
    baseRetailPrice: 28,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xec4899,
    accentHex: '#ec4899',
    shelfX: -14.2,
    shelfZ: -3.0,
    shopperStandX: -12.2,
    shopperStandZ: -3.0,
    restockStandX: -15.6,
    restockStandZ: -3.0,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -18.2,
    machineZ: -3.0,
    fixtureType: 'juice',
  },
  {
    id: 'donuts',
    zoneId: 'station_donuts',
    name: 'Glazed Donut Bar',
    shortLabel: 'DONUTS',
    productName: 'Frosted Donuts',
    aisleLabel: 'Bakery · Glazer',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 6,
    baseRetailPrice: 30,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xf472b6,
    accentHex: '#f472b6',
    shelfX: -14.2,
    shelfZ: -7.4,
    shopperStandX: -12.2,
    shopperStandZ: -7.4,
    restockStandX: -15.6,
    restockStandZ: -7.4,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -18.2,
    machineZ: -7.4,
    fixtureType: 'donuts',
  },
  // ---- WING 3: SOUTH OUTDOOR CAFE PATIO (expand_cafe) ----
  {
    id: 'espresso',
    zoneId: 'station_cafe',
    name: 'Plaza Espresso Cafe',
    shortLabel: 'CAFE',
    productName: 'Iced Espresso',
    aisleLabel: 'South Patio · Cafe',
    isArtisan: true,
    inputDept: 'beverages',
    wholesaleUnitCost: 7,
    baseRetailPrice: 34,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0x92400e,
    accentHex: '#92400e',
    shelfX: -10.8,
    shelfZ: 13.8,
    shopperStandX: -8.6,
    shopperStandZ: 13.8,
    restockStandX: -12.4,
    restockStandZ: 13.8,
    warehouseX: -9.8,
    warehouseZ: -12.4,
    machineX: -14.0,
    machineZ: 13.8,
    fixtureType: 'cafe',
  },
  // ---- WING 4: FAR-WEST MEGA FOOD COURT & ARCADE (expand_foodcourt) ----
  {
    id: 'pizza',
    zoneId: 'station_pizza',
    name: 'Brick-Oven Pizzeria',
    shortLabel: 'PIZZA',
    productName: 'Hot Pepperoni Pizza',
    aisleLabel: 'Food Court · Oven',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 8,
    baseRetailPrice: 40,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xdc2626,
    accentHex: '#dc2626',
    shelfX: -29.2,
    shelfZ: 2.0,
    shopperStandX: -27.2,
    shopperStandZ: 2.0,
    restockStandX: -30.6,
    restockStandZ: 2.0,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -33.2,
    machineZ: 2.0,
    fixtureType: 'pizza',
  },
  {
    id: 'sushi',
    zoneId: 'station_sushi',
    name: 'Conveyor Sushi Bar',
    shortLabel: 'SUSHI',
    productName: 'Salmon Sushi Rolls',
    aisleLabel: 'Food Court · Sushi',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 10,
    baseRetailPrice: 48,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xe11d48,
    accentHex: '#e11d48',
    shelfX: -29.2,
    shelfZ: -2.6,
    shopperStandX: -27.2,
    shopperStandZ: -2.6,
    restockStandX: -30.6,
    restockStandZ: -2.6,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -33.2,
    machineZ: -2.6,
    fixtureType: 'sushi',
  },
  {
    id: 'burgers',
    zoneId: 'station_burgers',
    name: 'Smash Burger Grill',
    shortLabel: 'BURGERS',
    productName: 'Double Cheeseburger',
    aisleLabel: 'Food Court · Grill',
    isArtisan: true,
    inputDept: 'grocery',
    wholesaleUnitCost: 9,
    baseRetailPrice: 44,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xb45309,
    accentHex: '#b45309',
    shelfX: -29.2,
    shelfZ: -7.2,
    shopperStandX: -27.2,
    shopperStandZ: -7.2,
    restockStandX: -30.6,
    restockStandZ: -7.2,
    warehouseX: -12.6,
    warehouseZ: -12.4,
    machineX: -33.2,
    machineZ: -7.2,
    fixtureType: 'burgers',
  },
  {
    id: 'flowers',
    zoneId: 'dept_flowers',
    name: 'Flower Boutique',
    shortLabel: 'FLOWERS',
    productName: 'Luxury Bouquets',
    aisleLabel: 'Food Court · South',
    wholesaleUnitCost: 9,
    baseRetailPrice: 32,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0xf43f5e,
    accentHex: '#f43f5e',
    shelfX: -24.2,
    shelfZ: 6.2,
    shopperStandX: -24.2,
    shopperStandZ: 4.2,
    restockStandX: -24.2,
    restockStandZ: 4.2,
    warehouseX: 4.2,
    warehouseZ: -12.4,
    fixtureType: 'flowers',
  },
  {
    id: 'toys',
    zoneId: 'dept_toys',
    name: 'Toy Emporium',
    shortLabel: 'TOYS',
    productName: 'Plush Bears',
    aisleLabel: 'Food Court · North',
    wholesaleUnitCost: 13,
    baseRetailPrice: 46,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0x8b5cf6,
    accentHex: '#8b5cf6',
    shelfX: -24.2,
    shelfZ: -6.8,
    shopperStandX: -24.2,
    shopperStandZ: -4.8,
    restockStandX: -24.2,
    restockStandZ: -4.8,
    warehouseX: 7.0,
    warehouseZ: -12.4,
    fixtureType: 'toys',
  },
  // ---- WING 7: SW GARDEN & PET PLAZA (expand_garden) ----
  {
    id: 'gelato',
    zoneId: 'station_gelato',
    name: 'Artisan Gelato Cart',
    shortLabel: 'GELATO',
    productName: 'Swirl Gelato Cones',
    aisleLabel: 'SW Garden · Cart',
    isArtisan: true,
    inputDept: 'beverages',
    wholesaleUnitCost: 8,
    baseRetailPrice: 42,
    crateBatchSize: 8,
    baseShelfCapacity: 8,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    shelfX: -26.8,
    shelfZ: 13.4,
    shopperStandX: -24.8,
    shopperStandZ: 13.4,
    restockStandX: -28.2,
    restockStandZ: 13.4,
    warehouseX: -9.8,
    warehouseZ: -12.4,
    machineX: -30.6,
    machineZ: 13.4,
    fixtureType: 'gelato',
  },
  // ---- WING 8: NE LUXURY GALLERIA & CINEMA (expand_galleria) ----
  {
    id: 'jewelry',
    zoneId: 'dept_jewelry',
    name: 'Diamond Jewelry',
    shortLabel: 'JEWELRY',
    productName: 'Gold Diamond Ring',
    aisleLabel: 'NE Galleria · Gold',
    wholesaleUnitCost: 28,
    baseRetailPrice: 92,
    crateBatchSize: 6,
    baseShelfCapacity: 8,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    shelfX: 16.4,
    shelfZ: -6.0,
    shopperStandX: 14.4,
    shopperStandZ: -6.0,
    restockStandX: 14.4,
    restockStandZ: -6.0,
    warehouseX: -18.2,
    warehouseZ: -12.4,
    fixtureType: 'jewelry',
  },
  {
    id: 'sneakers',
    zoneId: 'dept_sneakers',
    name: 'Hype Sneaker Vault',
    shortLabel: 'SNEAKERS',
    productName: 'Limited Sneakers',
    aisleLabel: 'NE Galleria · Vault',
    wholesaleUnitCost: 22,
    baseRetailPrice: 68,
    crateBatchSize: 6,
    baseShelfCapacity: 8,
    accentColor: 0xef4444,
    accentHex: '#ef4444',
    shelfX: 16.4,
    shelfZ: -11.8,
    shopperStandX: 14.4,
    shopperStandZ: -11.8,
    restockStandX: 14.4,
    restockStandZ: -11.8,
    warehouseX: -21.0,
    warehouseZ: -12.4,
    fixtureType: 'sneakers',
  },
  {
    id: 'perfume',
    zoneId: 'dept_perfume',
    name: 'Luxury Perfume Salon',
    shortLabel: 'PERFUME',
    productName: 'Royal Eau de Parfum',
    aisleLabel: 'NE Galleria · Salon',
    wholesaleUnitCost: 25,
    baseRetailPrice: 78,
    crateBatchSize: 6,
    baseShelfCapacity: 8,
    accentColor: 0xc084fc,
    accentHex: '#c084fc',
    shelfX: 22.8,
    shelfZ: -6.0,
    shopperStandX: 20.6,
    shopperStandZ: -6.0,
    restockStandX: 20.6,
    restockStandZ: -6.0,
    warehouseX: -23.8,
    warehouseZ: -12.4,
    fixtureType: 'perfume',
  },
];

export const UNLOCK_PADS: UnlockPadDef[] = [
  // ---- STAGE 1: TRUE ZERO-TO-HERO OPENING SEQUENCE ($15 -> $20 -> $30 -> $85 -> $145) ----
  {
    id: 'dept_grocery',
    label: 'BUILD: PRODUCE STAND',
    sublabel: 'Step 1! Open Fresh Apples Display ($7/ea)',
    cost: 15,
    x: -6.8,
    z: 2.2,
    accentColor: 0x16a34a,
    accentHex: '#16a34a',
    xpReward: 25,
  },
  {
    id: 'checkout_1',
    label: 'BUILD: CHECKOUT #1',
    sublabel: 'Step 2! Open Sliding Doors & Invite Shoppers!',
    cost: 20,
    x: 8.2,
    z: 4.4,
    accentColor: 0x10b981,
    accentHex: '#10b981',
    xpReward: 30,
    prerequisite: 'dept_grocery',
  },
  {
    id: 'dept_beverages',
    label: 'BUILD: SODA AISLE',
    sublabel: 'Sparkling Soda Rack ($11/ea) + Grand Opening!',
    cost: 30,
    x: -6.8,
    z: -2.6,
    accentColor: 0x0ea5e9,
    accentHex: '#0ea5e9',
    xpReward: 35,
    prerequisite: 'checkout_1',
  },
  // ---- STAGE 2: MINI MART CORE & FIRST AUTOMATION ($85 - $420) ----
  {
    id: 'dept_snacks',
    label: 'BUILD: SNACK BAR',
    sublabel: 'Crunchy Chips Gondola ($15/ea)',
    cost: 85,
    x: 0.0,
    z: 1.4,
    accentColor: 0xea580c,
    accentHex: '#ea580c',
    xpReward: 45,
    prerequisite: 'dept_beverages',
  },
  {
    id: 'staff_cashier',
    label: 'HIRE CASHIER #1',
    sublabel: 'Auto Checkout Scanning',
    cost: 145,
    x: 9.8,
    z: 6.8,
    accentColor: 0x0f766e,
    accentHex: '#0f766e',
    xpReward: 55,
    prerequisite: 'dept_beverages',
  },
  {
    id: 'dept_dairy',
    label: 'DAIRY COOLERS',
    sublabel: 'Illuminated Milk Wall ($19/ea)',
    cost: 210,
    x: -4.6,
    z: -7.0,
    accentColor: 0x0284c7,
    accentHex: '#0284c7',
    xpReward: 60,
    prerequisite: 'dept_snacks',
  },
  {
    id: 'staff_stocker',
    label: 'HIRE STOCKER #1',
    sublabel: 'Auto Warehouse Refill',
    cost: 260,
    x: -2.2,
    z: -8.2,
    accentColor: 0x2563eb,
    accentHex: '#2563eb',
    xpReward: 65,
    prerequisite: 'dept_snacks',
  },
  {
    id: 'claw_corner',
    label: 'CLAW MACHINES',
    sublabel: 'Passive Cash Tower ($12/7.5s)',
    cost: 290,
    x: -10.1,
    z: 6.2,
    accentColor: 0xec4899,
    accentHex: '#ec4899',
    xpReward: 65,
    prerequisite: 'dept_dairy',
  },
  {
    id: 'checkout_2',
    label: 'CHECKOUT #2',
    sublabel: '2nd Express Conveyor',
    cost: 320,
    x: 5.0,
    z: 4.4,
    accentColor: 0x16a34a,
    accentHex: '#16a34a',
    xpReward: 70,
    prerequisite: 'staff_cashier',
  },
  {
    id: 'drive_thru',
    label: 'BUILD: DRIVE-THRU',
    sublabel: 'Open East Car Pickup Window & Express Lane!',
    cost: 380,
    x: 10.6,
    z: 1.6,
    accentColor: 0x15803d,
    accentHex: '#15803d',
    xpReward: 80,
    prerequisite: 'dept_dairy',
  },
  {
    id: 'vehicle_scooter',
    label: 'TURBO SCOOTER',
    sublabel: 'Rideable +50% Speed & +4 Carry!',
    cost: 420,
    x: -3.2,
    z: 6.8,
    accentColor: 0xf59e0b,
    accentHex: '#f59e0b',
    xpReward: 85,
    prerequisite: 'drive_thru',
  },
  // ---- STAGE 3: FIRST PHYSICAL PLOT EXPANSIONS ($480 - $1,150) ----
  {
    id: 'expand_bakery',
    label: 'EXPAND: BAKERY WING',
    sublabel: 'Open West Wing! Unlocks Bakery, Juice & Donuts',
    cost: 480,
    x: -10.4,
    z: 2.0,
    accentColor: 0xf59e0b,
    accentHex: '#f59e0b',
    xpReward: 100,
    prerequisite: 'dept_dairy',
  },
  {
    id: 'station_bakery',
    label: 'BAKERY OVEN',
    sublabel: 'Live Croissant Craft ($24)',
    cost: 280,
    x: -14.2,
    z: 2.0,
    accentColor: 0xf97316,
    accentHex: '#f97316',
    xpReward: 70,
    prerequisite: 'expand_bakery',
  },
  {
    id: 'station_juice',
    label: 'JUICE PRESS',
    sublabel: 'Live Berry Smoothies ($28)',
    cost: 390,
    x: -14.2,
    z: -3.0,
    accentColor: 0xec4899,
    accentHex: '#ec4899',
    xpReward: 80,
    prerequisite: 'station_bakery',
  },
  {
    id: 'dept_frozen',
    label: 'FROZEN ISLAND',
    sublabel: 'Gelato & Gourmet Freezers ($24)',
    cost: 460,
    x: 2.2,
    z: -4.2,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    xpReward: 80,
    prerequisite: 'dept_dairy',
  },
  {
    id: 'station_donuts',
    label: 'GLAZED DONUT BAR',
    sublabel: 'Live Frosted Donuts ($30)',
    cost: 490,
    x: -14.2,
    z: -7.4,
    accentColor: 0xf472b6,
    accentHex: '#f472b6',
    xpReward: 85,
    prerequisite: 'station_juice',
  },
  {
    id: 'staff_security',
    label: 'HIRE SECURITY',
    sublabel: 'Auto Shoplifter Tackle & Spill Clean',
    cost: 520,
    x: 4.2,
    z: 7.4,
    accentColor: 0xef4444,
    accentHex: '#ef4444',
    xpReward: 85,
    prerequisite: 'drive_thru',
  },
  {
    id: 'staff_baker',
    label: 'HIRE ARTISAN CHEF',
    sublabel: 'Auto Crafts Bakery, Juice, Pizza & Gelato',
    cost: 540,
    x: -11.4,
    z: -8.2,
    accentColor: 0xf97316,
    accentHex: '#f97316',
    xpReward: 90,
    prerequisite: 'station_bakery',
  },
  {
    id: 'staff_drivethru',
    label: 'DRIVE-THRU PRO',
    sublabel: 'Auto Car Window Service',
    cost: 580,
    x: 10.6,
    z: 0.2,
    accentColor: 0x10b981,
    accentHex: '#10b981',
    xpReward: 90,
    prerequisite: 'drive_thru',
  },
  {
    id: 'cold_vault',
    label: 'BLAST CHILLER',
    sublabel: 'Passive Cash Tower (+$30/7s) + +10% Cold Chain Bonus',
    cost: 640,
    x: -32.2,
    z: -13.0,
    accentColor: 0x0ea5e9,
    accentHex: '#0ea5e9',
    xpReward: 105,
    prerequisite: 'expand_coldstorage',
  },
  {
    id: 'warehouse_autoloader',
    label: 'ROBOTIC AUTO-LOADER',
    sublabel: 'Auto-Delivers +4 Crates Every 6s!',
    cost: 680,
    x: -1.6,
    z: -13.4,
    accentColor: 0x3b82f6,
    accentHex: '#3b82f6',
    xpReward: 105,
    prerequisite: 'staff_stocker',
  },
  {
    id: 'drivethru_lane2',
    label: 'DRIVE-THRU TURBO LANE',
    sublabel: '1.8x Faster Cars & 1.75x Drive-Thru Cash!',
    cost: 720,
    x: 10.6,
    z: 4.8,
    accentColor: 0x059669,
    accentHex: '#059669',
    xpReward: 110,
    prerequisite: 'staff_drivethru',
  },
  {
    id: 'dept_household',
    label: 'HOUSEHOLD CARE',
    sublabel: 'Home Care Super Rack ($30)',
    cost: 740,
    x: 4.2,
    z: -5.6,
    accentColor: 0x0f766e,
    accentHex: '#0f766e',
    xpReward: 105,
    prerequisite: 'dept_frozen',
  },
  {
    id: 'expand_coldstorage',
    label: 'EXPAND: COLD STORAGE',
    sublabel: 'NW Chilled Floor! +15% Cold Profit & Walk-In Chiller',
    cost: 780,
    x: -25.2,
    z: -11.4,
    accentColor: 0x0284c7,
    accentHex: '#0284c7',
    xpReward: 120,
    prerequisite: 'expand_bakery',
  },
  {
    id: 'expand_cafe',
    label: 'EXPAND: CAFE PATIO',
    sublabel: 'Open South Outdoor Espresso & Fountain Plaza',
    cost: 1050,
    x: -5.6,
    z: 11.4,
    accentColor: 0xd97706,
    accentHex: '#d97706',
    xpReward: 130,
    prerequisite: 'expand_bakery',
  },
  {
    id: 'station_cafe',
    label: 'PLAZA ESPRESSO',
    sublabel: 'Outdoor Espresso Patio ($34)',
    cost: 560,
    x: -10.8,
    z: 13.8,
    accentColor: 0x92400e,
    accentHex: '#92400e',
    xpReward: 95,
    prerequisite: 'expand_cafe',
  },
  {
    id: 'plaza_fountain_vip',
    label: 'GOLD FOUNTAIN UPGRADE',
    sublabel: '+20% Storewide Prices & VIP Aura!',
    cost: 780,
    x: 5.5,
    z: 12.2,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    xpReward: 115,
    prerequisite: 'expand_cafe',
  },
  // ---- STAGE 4: SUPERMARKET -> MEGA PLAZA ($890 - $1,800) ----
  {
    id: 'staff_cashier_2',
    label: 'HIRE CASHIER #2',
    sublabel: '2nd Express Register Operator',
    cost: 890,
    x: 6.4,
    z: 7.4,
    accentColor: 0x14b8a6,
    accentHex: '#14b8a6',
    xpReward: 115,
    prerequisite: 'checkout_2',
  },
  {
    id: 'staff_stocker_2',
    label: 'HIRE STOCKER #2',
    sublabel: '2nd High-Speed Warehouse Runner',
    cost: 940,
    x: 2.2,
    z: -8.2,
    accentColor: 0x3b82f6,
    accentHex: '#3b82f6',
    xpReward: 120,
    prerequisite: 'staff_stocker',
  },
  {
    id: 'checkout_3',
    label: 'CHECKOUT #3',
    sublabel: '3rd Turbo Conveyor Lane',
    cost: 960,
    x: 1.8,
    z: 4.4,
    accentColor: 0x15803d,
    accentHex: '#15803d',
    xpReward: 120,
    prerequisite: 'checkout_2',
  },
  {
    id: 'ev_chargers',
    label: 'EV SUPERCHARGERS',
    sublabel: 'Passive Cash Tower ($32/7s)',
    cost: 1150,
    x: 22.8,
    z: 11.4,
    accentColor: 0x10b981,
    accentHex: '#10b981',
    xpReward: 130,
    prerequisite: 'drivethru_lane2',
  },
  {
    id: 'expand_foodcourt',
    label: 'EXPAND: FOOD COURT',
    sublabel: 'Massive West Wing! Pizza, Sushi, Burgers & Arcade',
    cost: 1450,
    x: -21.2,
    z: 2.0,
    accentColor: 0xdc2626,
    accentHex: '#dc2626',
    xpReward: 150,
    prerequisite: 'expand_coldstorage',
  },
  {
    id: 'dept_flowers',
    label: 'FLOWER BOUTIQUE',
    sublabel: 'Food Court Luxury Bouquets ($32)',
    cost: 680,
    x: -24.2,
    z: 6.2,
    accentColor: 0xf43f5e,
    accentHex: '#f43f5e',
    xpReward: 105,
    prerequisite: 'expand_foodcourt',
  },
  {
    id: 'station_pizza',
    label: 'PIZZA OVEN',
    sublabel: 'Food Court Brick Oven ($40)',
    cost: 780,
    x: -29.2,
    z: 2.0,
    accentColor: 0xdc2626,
    accentHex: '#dc2626',
    xpReward: 115,
    prerequisite: 'expand_foodcourt',
  },
  {
    id: 'arcade_zone',
    label: 'MEGA ARCADE',
    sublabel: 'Passive Cash Tower ($26/7s)',
    cost: 920,
    x: -33.4,
    z: 6.4,
    accentColor: 0x7c3aed,
    accentHex: '#7c3aed',
    xpReward: 125,
    prerequisite: 'expand_foodcourt',
  },
  {
    id: 'dept_toys',
    label: 'TOY EMPORIUM',
    sublabel: 'Mega Plush & Toys ($46)',
    cost: 980,
    x: -24.2,
    z: -6.8,
    accentColor: 0x8b5cf6,
    accentHex: '#8b5cf6',
    xpReward: 125,
    prerequisite: 'dept_flowers',
  },
  {
    id: 'station_sushi',
    label: 'SUSHI CONVEYOR',
    sublabel: 'Food Court Salmon Rolls ($48)',
    cost: 1050,
    x: -29.2,
    z: -2.6,
    accentColor: 0xe11d48,
    accentHex: '#e11d48',
    xpReward: 130,
    prerequisite: 'station_pizza',
  },
  {
    id: 'station_burgers',
    label: 'SMASH BURGER GRILL',
    sublabel: 'Food Court Cheeseburgers ($44)',
    cost: 1180,
    x: -29.2,
    z: -7.2,
    accentColor: 0xb45309,
    accentHex: '#b45309',
    xpReward: 135,
    prerequisite: 'station_sushi',
  },
  {
    id: 'vr_arena',
    label: 'CYBER VR ARENA',
    sublabel: 'Passive Cash Tower ($38/6.8s)',
    cost: 1350,
    x: -24.2,
    z: 0.4,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    xpReward: 145,
    prerequisite: 'arcade_zone',
  },
  {
    id: 'expand_garden',
    label: 'EXPAND: GARDEN PLAZA',
    sublabel: 'Open SW Wing! Gelato Cart, Pet Spa & VIP Valet',
    cost: 1750,
    x: -21.2,
    z: 13.8,
    accentColor: 0x10b981,
    accentHex: '#10b981',
    xpReward: 165,
    prerequisite: 'expand_cafe',
  },
  {
    id: 'station_gelato',
    label: 'GELATO CART',
    sublabel: 'SW Garden Swirl Cones ($42)',
    cost: 840,
    x: -26.8,
    z: 13.4,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    xpReward: 120,
    prerequisite: 'expand_garden',
  },
  {
    id: 'pet_spa',
    label: 'LUXURY PET SPA',
    sublabel: 'Passive Cash Tower ($36/6.8s)',
    cost: 1120,
    x: -26.4,
    z: 17.4,
    accentColor: 0xf43f5e,
    accentHex: '#f43f5e',
    xpReward: 135,
    prerequisite: 'expand_garden',
  },
  {
    id: 'valet_lot',
    label: 'VIP VALET HUB',
    sublabel: 'Passive Cash Tower ($46/6.5s)',
    cost: 1420,
    x: -33.6,
    z: 16.8,
    accentColor: 0xf59e0b,
    accentHex: '#f59e0b',
    xpReward: 150,
    prerequisite: 'pet_spa',
  },
  // ---- STAGE 5 & 6: LUXURY GALLERIA & HYPER-MALL EMPIRE ($1,480 - $3,400) ----
  {
    id: 'dept_electronics',
    label: 'TECH PAVILION',
    sublabel: 'High-Margin VIP Gadgets ($54)',
    cost: 1480,
    x: 4.2,
    z: -1.0,
    accentColor: 0x7c3aed,
    accentHex: '#7c3aed',
    xpReward: 155,
    prerequisite: 'dept_household',
  },
  {
    id: 'checkout_4',
    label: 'CHECKOUT #4',
    sublabel: '4th Hyper-Speed Express Lane',
    cost: 1680,
    x: -1.4,
    z: 4.4,
    accentColor: 0x166534,
    accentHex: '#166534',
    xpReward: 160,
    prerequisite: 'checkout_3',
  },
  {
    id: 'expand_galleria',
    label: 'EXPAND: VIP GALLERIA',
    sublabel: 'NE Marble Wing! Jewelry, Sneakers, Perfume & Cinema',
    cost: 2450,
    x: 10.4,
    z: -7.0,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    xpReward: 195,
    prerequisite: 'expand_foodcourt',
  },
  {
    id: 'dept_sneakers',
    label: 'SNEAKER VAULT',
    sublabel: 'NE Galleria Limited Kicks ($68)',
    cost: 1350,
    x: 16.4,
    z: -11.8,
    accentColor: 0xef4444,
    accentHex: '#ef4444',
    xpReward: 150,
    prerequisite: 'expand_galleria',
  },
  {
    id: 'dept_perfume',
    label: 'PERFUME SALON',
    sublabel: 'NE Galleria Royal Scents ($78)',
    cost: 1680,
    x: 22.8,
    z: -6.0,
    accentColor: 0xc084fc,
    accentHex: '#c084fc',
    xpReward: 165,
    prerequisite: 'dept_sneakers',
  },
  {
    id: 'dept_jewelry',
    label: 'DIAMOND JEWELRY',
    sublabel: 'NE Galleria Luxury Rings ($92)',
    cost: 2150,
    x: 16.4,
    z: -6.0,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    xpReward: 185,
    prerequisite: 'dept_perfume',
  },
  {
    id: 'cinema_lounge',
    label: 'VIP LUXURY CINEMA',
    sublabel: 'Ultimate Passive Cash Tower ($64/6.2s)',
    cost: 2650,
    x: 23.4,
    z: -12.4,
    accentColor: 0xeab308,
    accentHex: '#eab308',
    xpReward: 210,
    prerequisite: 'dept_jewelry',
  },
  {
    id: 'expand_electronics',
    label: 'EXPAND: ELECTRONICS WING',
    sublabel: 'Neon Cyber Floor! +20% Tech Profit & Drone Hub',
    cost: 3400,
    x: 26.2,
    z: -9.7,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    xpReward: 235,
    prerequisite: 'expand_galleria',
  },
  {
    id: 'tech_showcase',
    label: 'CYBER TECH LAB',
    sublabel: 'Passive Cash Tower (+$72/6.2s) + +15% Tech Bonus',
    cost: 2200,
    x: 33.4,
    z: -12.6,
    accentColor: 0x06b6d4,
    accentHex: '#06b6d4',
    xpReward: 195,
    prerequisite: 'expand_electronics',
  },
  {
    id: 'drone_hub',
    label: 'DRONE DELIVERY PAD',
    sublabel: 'Passive Cash Tower (+$88/6s) + +2.5m Cash Magnet!',
    cost: 3100,
    x: 34.4,
    z: -6.4,
    accentColor: 0x8b5cf6,
    accentHex: '#8b5cf6',
    xpReward: 240,
    prerequisite: 'tech_showcase',
  },
];

export interface UpgradeConfig {
  key: UpgradeKey;
  label: string;
  description: string;
  category: 'manager' | 'store';
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
}

export const UPGRADE_CONFIGS: UpgradeConfig[] = [
  {
    key: 'playerSpeed',
    label: 'Turbo Sneakers',
    description: '+7% smooth walking speed across all wings',
    category: 'manager',
    maxLevel: 6,
    baseCost: 95,
    costMultiplier: 1.85,
  },
  {
    key: 'playerCapacity',
    label: 'Mega Carry Stack',
    description: '+2 visible items stacked in your hands',
    category: 'manager',
    maxLevel: 6,
    baseCost: 115,
    costMultiplier: 1.85,
  },
  {
    key: 'shelfCapacity',
    label: 'Deep Flagship Displays',
    description: '+4 shelf capacity across every department',
    category: 'store',
    maxLevel: 5,
    baseCost: 150,
    costMultiplier: 1.9,
  },
  {
    key: 'checkoutSpeed',
    label: 'Laser POS & Drive-Thru',
    description: '+25% faster scanning & Drive-Thru car bagging',
    category: 'store',
    maxLevel: 6,
    baseCost: 140,
    costMultiplier: 1.88,
  },
  {
    key: 'staffSpeed',
    label: 'Super Staff Academy',
    description: '+20% movement & crafting speed for all 7 staff',
    category: 'store',
    maxLevel: 6,
    baseCost: 220,
    costMultiplier: 1.9,
  },
  {
    key: 'storeMarketing',
    label: 'Mega Plaza Billboards',
    description: '+20% shopper swarm, Drive-Thru cars & VIP Limo odds',
    category: 'store',
    maxLevel: 6,
    baseCost: 240,
    costMultiplier: 1.95,
  },
  {
    key: 'storeRemodel',
    label: 'Flagship Store Remodel',
    description: 'Visually upgrades fixtures (Oak → Chrome → Gold) & +18% all prices!',
    category: 'store',
    maxLevel: 2,
    baseCost: 650,
    costMultiplier: 2.5,
  },
];

export const EMPLOYEE_CATALOG: {
  role: EmployeeRole;
  zoneId: MarketZoneId;
  name: string;
  description: string;
  cost: number;
  dailyWage: number;
}[] = [
  {
    role: 'cashier',
    zoneId: 'staff_cashier',
    name: 'Express Cashier #1',
    description: 'Operates indoor checkout lanes and scans shopper baskets rapidly.',
    cost: 145,
    dailyWage: 25,
  },
  {
    role: 'cashier',
    zoneId: 'staff_cashier_2',
    name: 'Express Cashier #2',
    description: 'Runs a second checkout register simultaneously during mega rushes.',
    cost: 890,
    dailyWage: 38,
  },
  {
    role: 'stocker',
    zoneId: 'staff_stocker',
    name: 'Warehouse Stocker #1',
    description: 'Hauls crates from the Warehouse bay to refill depleted aisles automatically.',
    cost: 260,
    dailyWage: 30,
  },
  {
    role: 'stocker',
    zoneId: 'staff_stocker_2',
    name: 'Warehouse Stocker #2',
    description: 'Extra warehouse runner keeping Luxury Galleria & Food Court fully stocked.',
    cost: 940,
    dailyWage: 42,
  },
  {
    role: 'baker',
    zoneId: 'staff_baker',
    name: 'Artisan Chef & Barista',
    description: 'Loads raw ingredients into Bakery, Juice, Donuts, Pizza, Sushi, Burgers & Gelato.',
    cost: 540,
    dailyWage: 36,
  },
  {
    role: 'drivethru',
    zoneId: 'staff_drivethru',
    name: 'Drive-Thru Specialist',
    description: 'Serves Drive-Thru cars non-stop and sweeps giant register cash towers.',
    cost: 580,
    dailyWage: 38,
  },
  {
    role: 'security',
    zoneId: 'staff_security',
    name: 'Plaza Security Guard',
    description: 'Sprints after sneaky shoplifters, tackles them for bounties, and cleans spills.',
    cost: 520,
    dailyWage: 30,
  },
];

export function createFreshWorldSnapshot(): WorldStoreSnapshot {
  return {
    unlockedZones: [],
    padProgress: {},
    warehouseStock: {
      grocery: 30,
      beverages: 24,
      dairy: 22,
      snacks: 20,
      frozen: 18,
      household: 16,
      electronics: 12,
      croissant: 0,
      smoothie: 0,
      donuts: 0,
      espresso: 0,
      pizza: 0,
      sushi: 0,
      burgers: 0,
      flowers: 18,
      toys: 16,
      gelato: 0,
      jewelry: 12,
      sneakers: 14,
      perfume: 14,
    },
    shelfStock: {
      grocery: 2, // Pre-seeded with 2 starter apples when built so first shopper buys right away & leaves room for tutorial restock!
      beverages: 0,
      dairy: 0,
      snacks: 0,
      frozen: 0,
      household: 0,
      electronics: 0,
      croissant: 0,
      smoothie: 0,
      donuts: 0,
      espresso: 0,
      pizza: 0,
      sushi: 0,
      burgers: 0,
      flowers: 0,
      toys: 0,
      gelato: 0,
      jewelry: 0,
      sneakers: 0,
      perfume: 0,
    },
    priceTiers: {
      grocery: 'standard',
      beverages: 'standard',
      dairy: 'standard',
      snacks: 'standard',
      frozen: 'standard',
      household: 'standard',
      electronics: 'standard',
      croissant: 'standard',
      smoothie: 'standard',
      donuts: 'standard',
      espresso: 'standard',
      pizza: 'standard',
      sushi: 'standard',
      burgers: 'standard',
      flowers: 'standard',
      toys: 'standard',
      gelato: 'standard',
      jewelry: 'standard',
      sneakers: 'standard',
      perfume: 'standard',
    },
  };
}

export function createInitialSaveState(): SaveState {
  const initialWorld = createFreshWorldSnapshot();
  return {
    version: SAVE_VERSION,
    updatedAtMs: 0,
    cash: 35, // Exact seed capital for Step 1 ($15 Produce Stand) + Step 2 ($20 Checkout #1)!
    xp: 0,
    level: 1,
    dayNumber: 1,
    dayTimeSec: 0,
    reputation: 140,
    satisfaction: 94,
    cleanliness: 99,
    customersServed: 0,
    itemsSold: 0,
    shelvesRestocked: 0,
    spillsCleaned: 0,
    trashCleaned: 0,
    artisanCrafted: 0,
    driveThruServed: 0,
    thievesCaught: 0,
    deliveryPalletsCollected: 0,
    vipServed: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    dailyRevenue: 0,
    dailyExpenses: 0,
    dailyItemsSold: 0,
    dailyCustomersServed: 0,
    deptUnitsSold: {
      grocery: 0,
      beverages: 0,
      dairy: 0,
      snacks: 0,
      frozen: 0,
      household: 0,
      electronics: 0,
      croissant: 0,
      smoothie: 0,
      donuts: 0,
      espresso: 0,
      pizza: 0,
      sushi: 0,
      burgers: 0,
      flowers: 0,
      toys: 0,
      gelato: 0,
      jewelry: 0,
      sneakers: 0,
      perfume: 0,
    },
    warehouseStock: { ...initialWorld.warehouseStock },
    shelfStock: { ...initialWorld.shelfStock },
    priceTiers: { ...initialWorld.priceTiers },
    unlockedZones: [...initialWorld.unlockedZones],
    padProgress: {},
    upgrades: {
      playerSpeed: 0,
      playerCapacity: 0,
      shelfCapacity: 0,
      checkoutSpeed: 0,
      staffSpeed: 0,
      storeMarketing: 0,
      storeRemodel: 0,
    },
    claimedAchievements: [],
    claimedStageMilestones: [1],
    claimedStarMilestones: [],
    activeWorldId: 'suburbs',
    unlockedWorlds: ['suburbs'],
    worldSnapshots: {},
    equippedSkin: 'classic',
    ownedSkins: ['classic'],
    equippedPet: 'none',
    ownedPets: [],
    equippedTheme: 'classic_teal',
    ownedThemes: ['classic_teal'],
    tutorialStep: 0,
    dailyQuests: createInitialDailyQuests(1),
    questCounter: 2,
    activeDailyPerk: null,
    spotlightDept: null,
    comboBundlesSold: 0,
    inspectionsPassed: 0,
    muted: false,
    musicEnabled: true,
  };
}

/**
 * Switches between unlocked store locations while saving and restoring each world's zones & stock!
 */
export function switchActiveWorld(save: SaveState, targetWorldId: WorldId): boolean {
  if (!save.unlockedWorlds.includes(targetWorldId)) return false;
  if (save.activeWorldId === targetWorldId) return true;

  // Snapshot current world state
  save.worldSnapshots[save.activeWorldId] = {
    unlockedZones: [...save.unlockedZones],
    padProgress: { ...save.padProgress },
    shelfStock: { ...save.shelfStock },
    warehouseStock: { ...save.warehouseStock },
    priceTiers: { ...save.priceTiers },
  };

  // Load or initialize target world snapshot
  const nextSnap = save.worldSnapshots[targetWorldId] ?? createFreshWorldSnapshot();
  save.activeWorldId = targetWorldId;
  save.unlockedZones = [...nextSnap.unlockedZones];
  save.padProgress = { ...nextSnap.padProgress };
  save.shelfStock = { ...nextSnap.shelfStock };
  save.warehouseStock = { ...nextSnap.warehouseStock };
  save.priceTiers = { ...nextSnap.priceTiers };
  return true;
}

export function unlockWorldLocation(save: SaveState, worldId: WorldId): boolean {
  if (save.unlockedWorlds.includes(worldId)) return switchActiveWorld(save, worldId);
  const def = getWorldDef(worldId);
  if (save.cash < def.unlockCost) return false;
  save.cash -= def.unlockCost;
  save.totalExpenses += def.unlockCost;
  save.dailyExpenses += def.unlockCost;
  save.unlockedWorlds.push(worldId);
  return switchActiveWorld(save, worldId);
}

export function getDepartmentDef(id: DepartmentId): DepartmentDef {
  return DEPARTMENT_DEFS.find((d) => d.id === id) ?? DEPARTMENT_DEFS[0];
}

export function getDepartmentByZoneId(zoneId: MarketZoneId): DepartmentDef | undefined {
  return DEPARTMENT_DEFS.find((d) => d.zoneId === zoneId);
}

export function getShelfCapacity(deptId: DepartmentId, shelfCapacityUpgradeLevel: number): number {
  const def = getDepartmentDef(deptId);
  return def.baseShelfCapacity + shelfCapacityUpgradeLevel * 4;
}

export function getRetailPrice(
  deptId: DepartmentId,
  tier: PriceTier,
  storeLevel: number,
  isVip = false,
  remodelLevel = 0,
  worldId: WorldId = 'suburbs',
  extraPriceMult = 1.0,
): number {
  const def = getDepartmentDef(deptId);
  const tierMult = PRICE_TIER_CONFIG[tier].priceMult;
  const levelBonus = 1 + Math.max(0, storeLevel - 1) * 0.05;
  const remodelBonus = 1 + Math.max(0, remodelLevel) * 0.18;
  const worldMult = getWorldMultiplier(worldId);
  const vipMult = isVip ? 3.0 : 1.0;
  return Math.max(
    2,
    Math.round(
      def.baseRetailPrice * tierMult * levelBonus * remodelBonus * worldMult * vipMult * extraPriceMult,
    ),
  );
}

export function getDriveThruOrderPayout(
  storeLevel: number,
  remodelLevel = 0,
  fever2x = false,
  worldId: WorldId = 'suburbs',
  extraPriceMult = 1.0,
  hasTurboLane = false,
): number {
  const base = 34 + Math.max(0, storeLevel - 1) * 6;
  const remodelBonus = 1 + Math.max(0, remodelLevel) * 0.18;
  const worldMult = getWorldMultiplier(worldId);
  const laneMult = hasTurboLane ? 1.75 : 1.0;
  const raw = Math.round(base * remodelBonus * worldMult * extraPriceMult * laneMult);
  return fever2x ? raw * 2 : raw;
}

export function getEffectivePriceMultiplier(save: SaveState): number {
  const petMult = getPetBuffs(save.equippedPet).priceMult;
  const perkMult = getPerkDef(save.activeDailyPerk)?.priceMult ?? 1.0;
  const fountainMult = save.unlockedZones.includes('plaza_fountain_vip') ? 1.2 : 1.0;
  return petMult * perkMult * fountainMult;
}

/**
 * Plot-specific synergy bonuses for newly expanded wings:
 * - Cold Storage Wing (+15%) + Blast Chiller (+10%) boost Dairy, Frozen & Gelato!
 * - Electronics Wing (+20%) + Cyber Tech Lab (+15%) boost Electronics & VIP gadgets!
 */
export function getDepartmentPlotMultiplier(save: SaveState, deptId: DepartmentId): number {
  let mult = 1.0;
  if (deptId === 'dairy' || deptId === 'frozen' || deptId === 'gelato') {
    if (save.unlockedZones.includes('expand_coldstorage')) mult *= 1.15;
    if (save.unlockedZones.includes('cold_vault')) mult *= 1.1;
  }
  if (deptId === 'electronics') {
    if (save.unlockedZones.includes('expand_electronics')) mult *= 1.2;
    if (save.unlockedZones.includes('tech_showcase')) mult *= 1.15;
  }
  return mult;
}

/**
 * Pure Store Expansion plot purchase handler using earned cash (used by Store Expansion Blueprint UI & tests).
 */
export function purchaseExpansionPlot(
  save: SaveState,
  plotId: MarketZoneId,
): { purchased: boolean; cost: number; reason?: string } {
  const def = EXPANSION_PLOT_DEFS.find((p) => p.id === plotId);
  if (!def) return { purchased: false, cost: 0, reason: 'unknown_plot' };
  if (save.unlockedZones.includes(plotId)) {
    return { purchased: false, cost: 0, reason: 'already_unlocked' };
  }
  if (def.prerequisite && !save.unlockedZones.includes(def.prerequisite)) {
    return { purchased: false, cost: def.cost, reason: 'prerequisite_locked' };
  }
  const paidSoFar = save.padProgress[plotId] ?? 0;
  const remaining = Math.max(1, Math.ceil(def.cost - paidSoFar));
  if (save.cash < remaining) {
    return { purchased: false, cost: remaining, reason: 'insufficient_cash' };
  }
  save.cash -= remaining;
  save.totalExpenses += remaining;
  save.dailyExpenses += remaining;
  delete save.padProgress[plotId];
  save.unlockedZones.push(plotId);
  return { purchased: true, cost: remaining };
}

function inferWingFromCoord(x: number, z: number): WingId {
  if (z < -9.5 && x < -26.2) return 'coldstorage';
  if (z < -9.5 && x < 12) return 'warehouse';
  if (x >= 27.6 && z < -2.8) return 'electronics';
  if (x >= 12 && z < -2.8) return 'galleria';
  if (x >= 12) return 'drivethru';
  if (z >= 9.2 && x < -22) return 'garden';
  if (z >= 9.2) return 'plaza';
  if (x < -22) return 'foodcourt';
  if (x < -11.5) return 'bakery';
  return 'hall';
}

export function getNextExpansionHint(save: SaveState): NextExpansionHint | null {
  const candidates: NextExpansionHint[] = [];
  for (const pad of UNLOCK_PADS) {
    if (save.unlockedZones.includes(pad.id)) continue;
    if (pad.prerequisite && !save.unlockedZones.includes(pad.prerequisite)) continue;
    const paid = save.padProgress[pad.id] ?? 0;
    const remainingCost = Math.max(1, Math.ceil(pad.cost - paid));
    const isWingExpansion = WING_EXPANSION_IDS.includes(pad.id);
    candidates.push({
      id: pad.id,
      label: pad.label,
      cost: pad.cost,
      remainingCost,
      affordable: save.cash >= remainingCost,
      isWingExpansion,
      wing: inferWingFromCoord(pad.x, pad.z),
      x: pad.x,
      z: pad.z,
    });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    // Prioritize affordable Wing Land Deeds first, then any affordable pad, then cheapest overall!
    const aScore = (a.affordable ? 0 : 100000) + (a.isWingExpansion ? 0 : 5000) + a.remainingCost;
    const bScore = (b.affordable ? 0 : 100000) + (b.isWingExpansion ? 0 : 5000) + b.remainingCost;
    return aScore - bScore;
  });
  return candidates[0];
}

export function getThiefBounty(storeLevel: number, worldId: WorldId = 'suburbs'): number {
  return Math.round((75 + Math.max(0, storeLevel - 1) * 15) * getWorldMultiplier(worldId));
}

export function getUnitProfitMargin(
  deptId: DepartmentId,
  tier: PriceTier,
  storeLevel: number,
  remodelLevel = 0,
  worldId: WorldId = 'suburbs',
  extraPriceMult = 1.0,
): { retailPrice: number; profitPerUnit: number; marginPct: number } {
  const def = getDepartmentDef(deptId);
  const retailPrice = getRetailPrice(
    deptId,
    tier,
    storeLevel,
    false,
    remodelLevel,
    worldId,
    extraPriceMult,
  );
  const profitPerUnit = retailPrice - def.wholesaleUnitCost;
  const marginPct = Math.round((profitPerUnit / Math.max(1, retailPrice)) * 100);
  return { retailPrice, profitPerUnit, marginPct };
}

export function getWholesaleCrateCost(deptId: DepartmentId): number {
  const def = getDepartmentDef(deptId);
  return def.wholesaleUnitCost * def.crateBatchSize;
}

export function orderWholesaleCrate(
  save: SaveState,
  deptId: DepartmentId,
  overrideCost?: number,
): { purchased: boolean; cost: number; unitsAdded: number } {
  const def = getDepartmentDef(deptId);
  const targetDept = def.isArtisan && def.inputDept ? def.inputDept : deptId;
  const cost =
    typeof overrideCost === 'number' && Number.isFinite(overrideCost) && overrideCost > 0
      ? Math.round(overrideCost)
      : getWholesaleCrateCost(targetDept);
  const batch = getDepartmentDef(targetDept).crateBatchSize;
  if (save.cash < cost) {
    return { purchased: false, cost, unitsAdded: 0 };
  }
  save.cash -= cost;
  save.totalExpenses += cost;
  save.dailyExpenses += cost;
  save.warehouseStock[targetDept] = (save.warehouseStock[targetDept] ?? 0) + batch;
  return { purchased: true, cost, unitsAdded: batch };
}

export function getDailyStaffWages(unlockedZones: MarketZoneId[]): number {
  let wages = 0;
  for (const emp of EMPLOYEE_CATALOG) {
    if (unlockedZones.includes(emp.zoneId)) {
      wages += emp.dailyWage;
    }
  }
  return wages;
}

export function getXpForNextLevel(level: number): number {
  return Math.round(80 * Math.pow(1.36, Math.max(0, level - 1)));
}

export function addExperience(
  level: number,
  xp: number,
  gain: number,
): { level: number; xp: number; leveledUp: boolean; levelsGained: number } {
  let curLevel = Math.max(1, Math.floor(level));
  let curXp = Math.max(0, xp) + Math.max(0, gain);
  let levelsGained = 0;

  while (curXp >= getXpForNextLevel(curLevel)) {
    curXp -= getXpForNextLevel(curLevel);
    curLevel += 1;
    levelsGained += 1;
  }

  return {
    level: curLevel,
    xp: curXp,
    leveledUp: levelsGained > 0,
    levelsGained,
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const cfg = UPGRADE_CONFIGS.find((u) => u.key === key);
  if (!cfg) return 999999;
  return Math.round(cfg.baseCost * Math.pow(cfg.costMultiplier, currentLevel));
}

export const PRIZE_WHEEL_SLICES: PrizeWheelSlice[] = [
  {
    id: 'cash_small',
    label: '$45 CASH',
    kind: 'cash',
    amount: 45,
    colorHex: '#10b981',
  },
  {
    id: 'fever_instant',
    label: 'HYPER FEVER!',
    kind: 'fever',
    amount: 14,
    colorHex: '#f59e0b',
  },
  {
    id: 'cash_mega',
    label: '$125 JACKPOT',
    kind: 'cash',
    amount: 125,
    colorHex: '#eab308',
  },
  {
    id: 'mega_restock',
    label: 'FULL RESTOCK',
    kind: 'restock',
    amount: 100,
    colorHex: '#0284c7',
  },
  {
    id: 'vip_wave',
    label: 'VIP LIMO WAVE',
    kind: 'vip_wave',
    amount: 3,
    colorHex: '#7c3aed',
  },
  {
    id: 'cash_bonus',
    label: '$75 BONUS',
    kind: 'cash',
    amount: 75,
    colorHex: '#ef4444',
  },
];

export function computeFeverGain(currentPct: number, add: number): {
  nextPct: number;
  triggered: boolean;
} {
  const sum = Math.max(0, currentPct) + Math.max(0, add);
  if (sum >= 100) {
    return { nextPct: 100, triggered: true };
  }
  return { nextPct: sum, triggered: false };
}

export const RUSH_HOUR_DURATION_SEC = 18;
export const RUSH_HOUR_INTERVAL_SEC = 45;
export const RUSH_HOUR_INITIAL_DELAY_SEC = 24;
export const RUSH_HOUR_SPEED_MULT = 2.0;

export function getRushHourCapacityBonus(baseCapacity: number, isRushHour: boolean): number {
  if (baseCapacity <= 0 || !isRushHour) return baseCapacity;
  const bonus = Math.max(4, Math.round(baseCapacity * 0.5));
  return Math.min(30, baseCapacity + bonus);
}

export function getCustomerSpawnInterval(marketingLevel: number, isRushHour: boolean): number {
  const marketingSpeedup = 1 + marketingLevel * 0.14;
  if (isRushHour) {
    return Math.max(0.55, 1.15 / marketingSpeedup);
  }
  return Math.max(1.1, 3.2 / marketingSpeedup);
}

export const PLAYER_BASE_SPEED = 6.0;
export const PLAYER_SPEED_STEP = 0.07;
export const PLAYER_SOFT_CAP_START = 12.6;
export const PLAYER_MAX_SPEED = 14.2;

export function getPlayerSpeed(
  level: number,
  hasTurboBoost = false,
  extraMult = 1.0,
  ridingScooter = false,
  isDashing = false,
  isRushHour = false,
): number {
  const safeLevel = Math.max(0, level);
  const base = PLAYER_BASE_SPEED * (1 + safeLevel * PLAYER_SPEED_STEP) * extraMult;
  const scooterMult = ridingScooter ? 1.25 : 1.0;
  const dashMult = isDashing ? 1.32 : 1.0;
  const boostMult = hasTurboBoost ? 1.25 : 1.0;
  const rushMult = isRushHour ? RUSH_HOUR_SPEED_MULT : 1.0;
  const raw = base * scooterMult * dashMult * boostMult * rushMult;
  if (raw <= PLAYER_SOFT_CAP_START) return raw;
  const headroom = PLAYER_MAX_SPEED - PLAYER_SOFT_CAP_START;
  return PLAYER_SOFT_CAP_START + headroom * (1 - Math.exp(-(raw - PLAYER_SOFT_CAP_START) / 4.5));
}

export function getPlayerCarryCapacity(
  level: number,
  ridingScooter = false,
  hasMegaCarryBoost = false,
): number {
  return 6 + level * 2 + (ridingScooter ? 4 : 0) + (hasMegaCarryBoost ? 6 : 0);
}

export function getCheckoutSpeedMultiplier(level: number): number {
  return 1 + level * 0.25;
}

export function getStaffSpeed(level: number): number {
  return 4.6 * (1 + Math.max(0, level) * 0.12);
}

export const STORE_STAGE_TIERS: {
  stageNumber: number;
  minUnlocked: number;
  title: string;
  accentHex: string;
}[] = [
  { stageNumber: 1, minUnlocked: 0, title: 'EMPTY SHOP', accentHex: '#94a3b8' },
  { stageNumber: 2, minUnlocked: 2, title: 'MINI MART', accentHex: '#10b981' },
  { stageNumber: 3, minUnlocked: 6, title: 'CORNER MARKET', accentHex: '#0ea5e9' },
  { stageNumber: 4, minUnlocked: 14, title: 'SUPERMARKET', accentHex: '#f59e0b' },
  { stageNumber: 5, minUnlocked: 28, title: 'MEGA PLAZA', accentHex: '#ec4899' },
  { stageNumber: 6, minUnlocked: 42, title: 'HYPER-MALL EMPIRE', accentHex: '#eab308' },
];

export function getStoreStageInfo(unlockedZones: MarketZoneId[]): StoreStageInfo {
  const count = unlockedZones.length;
  let idx = 0;
  for (let i = 0; i < STORE_STAGE_TIERS.length; i++) {
    if (count >= STORE_STAGE_TIERS[i].minUnlocked) {
      idx = i;
    }
  }
  const cur = STORE_STAGE_TIERS[idx];
  const next = STORE_STAGE_TIERS[idx + 1] ?? null;
  if (!next) {
    return {
      stageNumber: cur.stageNumber,
      title: cur.title,
      nextTitle: null,
      currentCount: count,
      nextTarget: UNLOCK_PADS.length,
      progressPct: Math.min(100, Math.round((count / Math.max(1, UNLOCK_PADS.length)) * 100)),
      accentHex: cur.accentHex,
    };
  }
  const span = Math.max(1, next.minUnlocked - cur.minUnlocked);
  const progressPct = Math.min(100, Math.max(0, Math.round(((count - cur.minUnlocked) / span) * 100)));
  return {
    stageNumber: cur.stageNumber,
    title: cur.title,
    nextTitle: next.title,
    currentCount: count,
    nextTarget: next.minUnlocked,
    progressPct,
    accentHex: cur.accentHex,
  };
}

export const WAREHOUSE_AUTO_REFILL_BASE_SEC = 5.0;
export const WAREHOUSE_BAY_AUTO_CAP = 32;

export function getWarehouseAutoRefillInterval(save: SaveState): number {
  const hasAutoLoader = save.unlockedZones.includes('warehouse_autoloader');
  const speedReduction = Math.min(1.6, save.upgrades.staffSpeed * 0.25);
  const base = hasAutoLoader ? 2.5 : WAREHOUSE_AUTO_REFILL_BASE_SEC;
  return Math.max(1.8, base - speedReduction);
}

/**
 * Automatically refills unlocked raw warehouse bays for FREE on a steady timer
 * so players never need to open a menu or buy crates, while keeping the fun
 * physical carry-and-restock arcade loop alive.
 */
export function applyWarehouseAutoRefill(save: SaveState): DepartmentId[] {
  const hasAutoLoader = save.unlockedZones.includes('warehouse_autoloader');
  const addAmount = hasAutoLoader ? 4 : 2;
  const maxCap = hasAutoLoader ? 60 : WAREHOUSE_BAY_AUTO_CAP;
  const refilled: DepartmentId[] = [];
  for (const def of DEPARTMENT_DEFS) {
    if (def.isArtisan) continue;
    if (!save.unlockedZones.includes(def.zoneId)) continue;
    const cur = save.warehouseStock[def.id] ?? 0;
    if (cur < maxCap) {
      save.warehouseStock[def.id] = Math.min(maxCap, cur + addAmount);
      refilled.push(def.id);
    }
  }
  return refilled;
}

export const STAGE_MILESTONE_REWARDS: Record<number, number> = {
  2: 45,
  3: 110,
  4: 240,
  5: 450,
  6: 900,
};

export const STAR_MILESTONE_REWARDS: { stars: number; cash: number }[] = [
  { stars: 2.0, cash: 60 },
  { stars: 2.5, cash: 100 },
  { stars: 3.0, cash: 160 },
  { stars: 3.5, cash: 240 },
  { stars: 4.0, cash: 360 },
  { stars: 4.5, cash: 500 },
  { stars: 5.0, cash: 850 },
];

export function claimDueMilestones(save: SaveState): {
  cashAwarded: number;
  labels: string[];
} {
  const worldMult = getWorldMultiplier(save.activeWorldId);
  const stage = getStoreStageInfo(save.unlockedZones);
  const starRating = calculateStoreRating(save);
  let cashAwarded = 0;
  const labels: string[] = [];

  if (!Array.isArray(save.claimedStageMilestones)) {
    save.claimedStageMilestones = [1];
  }
  if (!Array.isArray(save.claimedStarMilestones)) {
    save.claimedStarMilestones = [];
  }

  for (let s = 2; s <= stage.stageNumber; s++) {
    if (!save.claimedStageMilestones.includes(s)) {
      save.claimedStageMilestones.push(s);
      const bonus = Math.round((STAGE_MILESTONE_REWARDS[s] ?? 100) * worldMult);
      save.cash += bonus;
      save.totalRevenue += bonus;
      cashAwarded += bonus;
      const tier = STORE_STAGE_TIERS.find((t) => t.stageNumber === s);
      labels.push(`STAGE ${s} ${tier?.title ?? ''} (+$${bonus})`.trim());
    }
  }

  for (const m of STAR_MILESTONE_REWARDS) {
    if (starRating >= m.stars && !save.claimedStarMilestones.includes(m.stars)) {
      save.claimedStarMilestones.push(m.stars);
      const bonus = Math.round(m.cash * worldMult);
      save.cash += bonus;
      save.totalRevenue += bonus;
      cashAwarded += bonus;
      labels.push(`${m.stars.toFixed(1)}★ STORE RATING (+$${bonus})`);
    }
  }

  return { cashAwarded, labels };
}

export function getSpillCleanupTip(save: SaveState): number {
  const stage = getStoreStageInfo(save.unlockedZones).stageNumber;
  const worldMult = getWorldMultiplier(save.activeWorldId);
  return Math.round((14 + stage * 6) * worldMult);
}

export function getLitterCleanupTip(save: SaveState): number {
  const stage = getStoreStageInfo(save.unlockedZones).stageNumber;
  const worldMult = getWorldMultiplier(save.activeWorldId);
  return Math.round((7 + stage * 3) * worldMult);
}

export function getMaxActiveLitter(unlockedZones: MarketZoneId[]): number {
  const hasCheckout = unlockedZones.some((z) => z.startsWith('checkout_'));
  const hasDept = unlockedZones.some((z) => z.startsWith('dept_'));
  if (!hasCheckout || !hasDept) return 0;
  const extraWings = unlockedZones.filter((z) => z.startsWith('wing_')).length;
  return Math.min(6, 3 + Math.floor(extraWings / 2));
}

export function calculateStoreRating(save: SaveState): number {
  const unlockedExpansions = Math.max(0, save.unlockedZones.length);
  const expansionScore = (unlockedExpansions / Math.max(1, UNLOCK_PADS.length)) * 2.35;
  const satScore = (Math.max(40, Math.min(100, save.satisfaction)) / 100) * 0.9;
  const cleanScore = (Math.max(45, Math.min(100, save.cleanliness)) / 100) * 0.35;
  const remodelScore = (save.upgrades.storeRemodel ?? 0) * 0.25;
  const levelScore = Math.min(0.4, (save.level - 1) * 0.08);
  const raw = 1.0 + expansionScore + satScore + cleanScore + remodelScore + levelScore;
  return Math.min(5.0, Math.max(1.0, Math.round(raw * 10) / 10));
}

export function getShelfStockStatus(stock: number, capacity: number): ShelfStockStatus {
  if (stock <= 0) return 'empty';
  const ratio = stock / Math.max(1, capacity);
  if (ratio <= 0.35) return 'low';
  return 'ok';
}

export const MINIMAP_BOUNDS = {
  minX: -37.5,
  maxX: 40.0,
  minZ: -17.0,
  maxZ: 20.0,
} as const;

export function normalizeStoreCoord(x: number, z: number): { nx: number; nz: number } {
  const nx = (x - MINIMAP_BOUNDS.minX) / (MINIMAP_BOUNDS.maxX - MINIMAP_BOUNDS.minX);
  const nz = (z - MINIMAP_BOUNDS.minZ) / (MINIMAP_BOUNDS.maxZ - MINIMAP_BOUNDS.minZ);
  return {
    nx: Math.max(0.02, Math.min(0.98, nx)),
    nz: Math.max(0.02, Math.min(0.98, nz)),
  };
}

export function computeInventoryAlerts(save: SaveState): InventoryAlert[] {
  const alerts: InventoryAlert[] = [];
  for (const def of DEPARTMENT_DEFS) {
    if (!save.unlockedZones.includes(def.zoneId)) continue;
    const shelf = save.shelfStock[def.id] ?? 0;
    const wh = save.warehouseStock[def.id] ?? 0;
    if (shelf <= 0) {
      alerts.push({ deptId: def.id, deptName: def.name, kind: 'shelf_empty' });
    } else if (shelf <= 2) {
      alerts.push({ deptId: def.id, deptName: def.name, kind: 'shelf_low' });
    }
    if (!def.isArtisan && wh <= 0) {
      alerts.push({ deptId: def.id, deptName: def.name, kind: 'warehouse_empty' });
    }
  }
  return alerts;
}

export function computeDailyObjectives(save: SaveState): DailyObjective[] {
  const itemTarget = 12 + (save.dayNumber - 1) * 8;
  const customerTarget = 6 + (save.dayNumber - 1) * 4;
  const revTarget = Math.round((220 + (save.dayNumber - 1) * 150) * getWorldMultiplier(save.activeWorldId));
  return [
    {
      id: 'daily_items',
      label: `Sell ${itemTarget} items today`,
      current: save.dailyItemsSold,
      target: itemTarget,
      completed: save.dailyItemsSold >= itemTarget,
    },
    {
      id: 'daily_customers',
      label: `Serve ${customerTarget} shoppers or cars today`,
      current: save.dailyCustomersServed,
      target: customerTarget,
      completed: save.dailyCustomersServed >= customerTarget,
    },
    {
      id: 'daily_revenue',
      label: `Reach $${revTarget} daily revenue`,
      current: Math.floor(save.dailyRevenue),
      target: revTarget,
      completed: save.dailyRevenue >= revTarget,
    },
  ];
}

export function computeUnlockDrain(
  cash: number,
  paidSoFar: number,
  totalCost: number,
  drainPerSecond: number,
  dt: number,
): {
  deducted: number;
  newCash: number;
  newPaid: number;
  completed: boolean;
} {
  const remainingCost = Math.max(0, totalCost - paidSoFar);
  if (remainingCost <= 0) {
    return { deducted: 0, newCash: cash, newPaid: totalCost, completed: true };
  }
  const maxStep = Math.max(0, drainPerSecond * dt);
  const deducted = Math.min(cash, remainingCost, maxStep);
  const newCash = Math.max(0, cash - deducted);
  const newPaid = Math.min(totalCost, paidSoFar + deducted);
  const completed = totalCost - newPaid <= 0.001;
  return {
    deducted,
    newCash,
    newPaid: completed ? totalCost : newPaid,
    completed,
  };
}

export function sanitizeSaveState(raw: unknown): SaveState {
  const fallback = createInitialSaveState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<SaveState>;

  const validZones = new Set<MarketZoneId>(UNLOCK_PADS.map((p) => p.id));
  const unlockedZones: MarketZoneId[] = Array.isArray(obj.unlockedZones)
    ? Array.from(
        new Set<MarketZoneId>(
          obj.unlockedZones.filter((z): z is MarketZoneId => validZones.has(z)),
        ),
      )
    : [...fallback.unlockedZones];

  const clampNonNeg = (v: unknown, defVal: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : defVal;

  const upgrades = { ...fallback.upgrades };
  if (obj.upgrades && typeof obj.upgrades === 'object') {
    for (const cfg of UPGRADE_CONFIGS) {
      const val = Number(obj.upgrades[cfg.key]);
      if (Number.isFinite(val)) {
        upgrades[cfg.key] = Math.min(cfg.maxLevel, Math.max(0, Math.floor(val)));
      }
    }
  }

  const shelfStock = { ...fallback.shelfStock };
  const warehouseStock = { ...fallback.warehouseStock };
  const deptUnitsSold = { ...fallback.deptUnitsSold };
  const priceTiers = { ...fallback.priceTiers };
  const validTiers = new Set<PriceTier>(['discount', 'standard', 'premium', 'luxury']);

  for (const def of DEPARTMENT_DEFS) {
    const cap = getShelfCapacity(def.id, upgrades.shelfCapacity);
    if (obj.shelfStock && typeof obj.shelfStock === 'object') {
      const v = Number(obj.shelfStock[def.id]);
      if (Number.isFinite(v)) shelfStock[def.id] = Math.min(cap, Math.max(0, Math.floor(v)));
    }
    if (obj.warehouseStock && typeof obj.warehouseStock === 'object') {
      const v = Number(obj.warehouseStock[def.id]);
      if (Number.isFinite(v)) warehouseStock[def.id] = Math.min(250, Math.max(0, Math.floor(v)));
    }
    if (obj.deptUnitsSold && typeof obj.deptUnitsSold === 'object') {
      const v = Number(obj.deptUnitsSold[def.id]);
      if (Number.isFinite(v)) deptUnitsSold[def.id] = Math.max(0, Math.floor(v));
    }
    if (obj.priceTiers && typeof obj.priceTiers === 'object') {
      const t = obj.priceTiers[def.id];
      if (t && validTiers.has(t)) priceTiers[def.id] = t;
    }
  }

  const padProgress: Partial<Record<MarketZoneId, number>> = {};
  if (obj.padProgress && typeof obj.padProgress === 'object') {
    for (const pad of UNLOCK_PADS) {
      const v = Number(obj.padProgress[pad.id]);
      if (Number.isFinite(v) && v > 0 && !unlockedZones.includes(pad.id)) {
        padProgress[pad.id] = Math.min(pad.cost, v);
      }
    }
  }

  const validWorlds = new Set<WorldId>(['suburbs', 'beach', 'skyline']);
  const activeWorldId: WorldId =
    obj.activeWorldId && validWorlds.has(obj.activeWorldId) ? obj.activeWorldId : 'suburbs';
  const unlockedWorlds: WorldId[] = Array.isArray(obj.unlockedWorlds)
    ? Array.from(
        new Set<WorldId>([
          'suburbs',
          ...obj.unlockedWorlds.filter((w): w is WorldId => validWorlds.has(w)),
        ]),
      )
    : ['suburbs'];

  const level = Math.max(1, Math.floor(clampNonNeg(obj.level, fallback.level)));
  const dailyQuests =
    Array.isArray(obj.dailyQuests) && obj.dailyQuests.length === 3
      ? obj.dailyQuests
      : createInitialDailyQuests(level);

  return {
    version: SAVE_VERSION,
    updatedAtMs: Math.floor(clampNonNeg(obj.updatedAtMs, 0)),
    cash: clampNonNeg(obj.cash, fallback.cash),
    xp: clampNonNeg(obj.xp, fallback.xp),
    level,
    dayNumber: Math.max(1, Math.floor(clampNonNeg(obj.dayNumber, 1))),
    dayTimeSec: clampNonNeg(obj.dayTimeSec, 0),
    reputation: Math.min(1000, clampNonNeg(obj.reputation, fallback.reputation)),
    satisfaction: Math.min(100, Math.max(40, clampNonNeg(obj.satisfaction, fallback.satisfaction))),
    cleanliness: Math.min(100, Math.max(45, clampNonNeg(obj.cleanliness, fallback.cleanliness))),
    customersServed: Math.floor(clampNonNeg(obj.customersServed, 0)),
    itemsSold: Math.floor(clampNonNeg(obj.itemsSold, 0)),
    shelvesRestocked: Math.floor(clampNonNeg(obj.shelvesRestocked, 0)),
    spillsCleaned: Math.floor(clampNonNeg(obj.spillsCleaned, 0)),
    trashCleaned: Math.floor(clampNonNeg(obj.trashCleaned, 0)),
    artisanCrafted: Math.floor(clampNonNeg(obj.artisanCrafted, 0)),
    driveThruServed: Math.floor(clampNonNeg(obj.driveThruServed, 0)),
    thievesCaught: Math.floor(clampNonNeg(obj.thievesCaught, 0)),
    deliveryPalletsCollected: Math.floor(clampNonNeg(obj.deliveryPalletsCollected, 0)),
    vipServed: Math.floor(clampNonNeg(obj.vipServed, 0)),
    totalRevenue: clampNonNeg(obj.totalRevenue, 0),
    totalExpenses: clampNonNeg(obj.totalExpenses, 0),
    dailyRevenue: clampNonNeg(obj.dailyRevenue, 0),
    dailyExpenses: clampNonNeg(obj.dailyExpenses, 0),
    dailyItemsSold: Math.floor(clampNonNeg(obj.dailyItemsSold, 0)),
    dailyCustomersServed: Math.floor(clampNonNeg(obj.dailyCustomersServed, 0)),
    deptUnitsSold,
    warehouseStock,
    shelfStock,
    priceTiers,
    unlockedZones,
    padProgress,
    upgrades,
    claimedAchievements: Array.isArray(obj.claimedAchievements)
      ? obj.claimedAchievements.filter((a): a is string => typeof a === 'string')
      : [],
    claimedStageMilestones: Array.isArray(obj.claimedStageMilestones)
      ? Array.from(
          new Set([
            1,
            ...obj.claimedStageMilestones.filter(
              (n): n is number => typeof n === 'number' && Number.isFinite(n),
            ),
          ]),
        )
      : [1],
    claimedStarMilestones: Array.isArray(obj.claimedStarMilestones)
      ? Array.from(
          new Set(
            obj.claimedStarMilestones.filter(
              (n): n is number => typeof n === 'number' && Number.isFinite(n),
            ),
          ),
        )
      : [],
    activeWorldId,
    unlockedWorlds,
    worldSnapshots: obj.worldSnapshots && typeof obj.worldSnapshots === 'object' ? obj.worldSnapshots : {},
    equippedSkin: obj.equippedSkin ?? 'classic',
    ownedSkins: Array.isArray(obj.ownedSkins) ? Array.from(new Set(['classic', ...obj.ownedSkins])) : ['classic'],
    equippedPet: obj.equippedPet ?? 'none',
    ownedPets: Array.isArray(obj.ownedPets) ? obj.ownedPets : [],
    equippedTheme: obj.equippedTheme ?? 'classic_teal',
    ownedThemes: Array.isArray(obj.ownedThemes)
      ? Array.from(new Set(['classic_teal', ...obj.ownedThemes]))
      : ['classic_teal'],
    tutorialStep: Math.min(
      TUTORIAL_COMPLETE_STEP,
      Math.max(0, Math.floor(clampNonNeg(obj.tutorialStep, 0))),
    ),
    dailyQuests,
    questCounter: Math.floor(clampNonNeg(obj.questCounter, 2)),
    activeDailyPerk: obj.activeDailyPerk ?? null,
    spotlightDept:
      obj.spotlightDept && DEPARTMENT_DEFS.some((d) => d.id === obj.spotlightDept)
        ? obj.spotlightDept
        : null,
    comboBundlesSold: Math.floor(clampNonNeg(obj.comboBundlesSold, 0)),
    inspectionsPassed: Math.floor(clampNonNeg(obj.inspectionsPassed, 0)),
    muted: Boolean(obj.muted),
    musicEnabled: obj.musicEnabled === undefined ? true : Boolean(obj.musicEnabled),
  };
}

function cloneWorldStoreSnapshot(snap: WorldStoreSnapshot): WorldStoreSnapshot {
  return {
    unlockedZones: [...snap.unlockedZones],
    padProgress: { ...snap.padProgress },
    shelfStock: { ...snap.shelfStock },
    warehouseStock: { ...snap.warehouseStock },
    priceTiers: { ...snap.priceTiers },
  };
}

/**
 * Deterministic Cloud <-> Local save reconciliation:
 * - ALL transactional progress (`cash`, `xp`, `level`, `dayNumber`, `shelfStock`, `warehouseStock`,
 *   `unlockedZones`, `padProgress`, `upgrades`, `priceTiers`, `dailyQuests`, `activeWorldId`, etc.)
 *   comes strictly from `preferred` (the timestamp-winning snapshot).
 * - Account-level monotonic unlocks (`unlockedWorlds`, `ownedSkins`, `ownedPets`, `ownedThemes`,
 *   `claimedAchievements`, `claimedStageMilestones`, `claimedStarMilestones`, `comboBundlesSold`,
 *   `inspectionsPassed`) are preserved across both snapshots.
 * - For conflicting `worldSnapshots[worldId]`: `preferred` ALWAYS wins for any world present in
 *   `preferred` (and for `preferred.activeWorldId`); snapshots that exist ONLY on `other` are
 *   carried over as deep clones so progress in another unlocked world is retained without splicing.
 */
export function reconcileSaveSnapshots(
  localSave: SaveState,
  cloudSave: SaveState,
  preferred: SaveState,
): SaveState {
  const other = preferred === localSave ? cloudSave : localSave;
  const unlockedWorlds = Array.from(
    new Set<WorldId>([...preferred.unlockedWorlds, ...other.unlockedWorlds]),
  );

  const mergedWorldSnapshots: Partial<Record<WorldId, WorldStoreSnapshot>> = {};
  for (const worldId of unlockedWorlds) {
    const prefSnap = preferred.worldSnapshots?.[worldId];
    const otherSnap = other.worldSnapshots?.[worldId];
    if (prefSnap) {
      mergedWorldSnapshots[worldId] = cloneWorldStoreSnapshot(prefSnap);
    } else if (otherSnap && worldId !== preferred.activeWorldId) {
      mergedWorldSnapshots[worldId] = cloneWorldStoreSnapshot(otherSnap);
    }
  }

  return {
    ...preferred,
    updatedAtMs: Math.max(preferred.updatedAtMs ?? 0, other.updatedAtMs ?? 0),
    unlockedWorlds,
    worldSnapshots: mergedWorldSnapshots,
    ownedSkins: Array.from(new Set([...preferred.ownedSkins, ...other.ownedSkins])),
    ownedPets: Array.from(new Set([...preferred.ownedPets, ...other.ownedPets])),
    ownedThemes: Array.from(new Set([...preferred.ownedThemes, ...other.ownedThemes])),
    claimedAchievements: Array.from(
      new Set([...preferred.claimedAchievements, ...other.claimedAchievements]),
    ),
    claimedStageMilestones: Array.from(
      new Set([...preferred.claimedStageMilestones, ...other.claimedStageMilestones]),
    ),
    claimedStarMilestones: Array.from(
      new Set([...preferred.claimedStarMilestones, ...other.claimedStarMilestones]),
    ),
    comboBundlesSold: Math.max(preferred.comboBundlesSold ?? 0, other.comboBundlesSold ?? 0),
    inspectionsPassed: Math.max(preferred.inspectionsPassed ?? 0, other.inspectionsPassed ?? 0),
  };
}
