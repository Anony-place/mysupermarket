import * as THREE from 'three';
import {
  ColliderBox,
  DepartmentDef,
  DepartmentId,
  MarketZoneId,
  PassiveGeneratorId,
  RandomOfferState,
  ThemeId,
  UnlockPadDef,
  WorldId,
} from '../game/types';
import {
  DEPARTMENT_DEFS,
  PASSIVE_GENERATOR_DEFS,
  PassiveGeneratorDef,
  UNLOCK_PADS,
  getDepartmentDef,
  getShelfCapacity,
} from '../systems/marketEconomy';
import { getThemeDef, getWorldDef } from '../systems/commercialContent';
import {
  createAisleBannerTexture,
  createAsphaltTexture,
  createAwningStripeTexture,
  createBakeryTileTexture,
  createBoothMatTexture,
  createCobblestonePatioTexture,
  createColdStorageFloorTexture,
  createElectronicsFloorTexture,
  createFloorBumpTexture,
  createFloorTileTexture,
  createFloorZoneLabelTexture,
  createPadTexture,
  createRedCarpetTexture,
  createShelfSignSpriteTexture,
  createStationBadgeTexture,
  createStoreSignTexture,
  createWallPanelTexture,
  createWarehouseBayBadgeTexture,
  createWarehouseFloorTexture,
  createWoodBumpTexture,
  createWoodFloorTexture,
} from '../graphics/TextureFactory';
import {
  LitterPropVariant,
  createArcadeCabinet,
  createBakeryOven,
  createBistroDiningSet,
  createBlastChillerUnit,
  createBurgerGrillStation,
  createCafeTableWithUmbrella,
  createCashStack,
  createCinemaLounge,
  createClawMachineCluster,
  createConstructionBarrier,
  createDeliveryTruck,
  createDonutStation,
  createDroneDeliveryHub,
  createEVChargerHub,
  createEspressoMachine,
  createExpansionPlotLot,
  createExpressDeliveryPallet,
  createFloorLitterProp,
  createGelatoCartStation,
  createIndoorPlanter,
  createJuicePress,
  createLobbyPrizeWheel3D,
  createMarketAwningStall,
  createMysteryCrate,
  createPetSpaBooth,
  createPizzaOvenStation,
  createPlazaFountain,
  createProductMesh,
  createShoppingCart,
  createSpillDecal,
  createSushiBarStation,
  createTechShowcaseDisplay,
  createTrashBinModel,
  createValetBooth,
  createVRArenaPod,
  createWarehouseCrate,
  createWarehouseForkliftLoader,
} from '../graphics/MarketPropsFactory';
import { addInkOutline, pbrMat } from '../graphics/ToonMaterials';

export interface ShelfFixture {
  dept: DepartmentDef;
  group: THREE.Group;
  productSlots: THREE.Object3D[];
  stockBarFill: THREE.Mesh;
  infoSprite: THREE.Sprite;
  lastBadgeKey: string;
  collider: ColliderBox;
  unlocked: boolean;
}

export interface ProductionStation {
  deptId: DepartmentId;
  zoneId: MarketZoneId;
  inputDept: DepartmentId;
  machineX: number;
  machineZ: number;
  loadMatX: number;
  loadMatZ: number;
  group: THREE.Group;
  progressRing: THREE.Mesh;
  statusSprite: THREE.Sprite;
  lastRenderedQueue: number;
  spinner?: THREE.Group;
  fireMesh?: THREE.Mesh;
  unlocked: boolean;
  inputQueue: number;
  craftProgress: number;
  craftDuration: number;
}

export interface WarehouseBay {
  dept: DepartmentDef;
  group: THREE.Group;
  crateMeshes: THREE.Object3D[];
  countSprite: THREE.Sprite;
  lastRenderedCount: number;
}

export interface CheckoutLane {
  index: number;
  zoneId: MarketZoneId | 'starter';
  group: THREE.Group;
  counterX: number;
  counterZ: number;
  cashierStand: { x: number; z: number };
  customerStand: { x: number; z: number };
  queuePoints: { x: number; z: number }[];
  cashPilePos: { x: number; z: number };
  cashPileAnchor: THREE.Group;
  cashPileAmount: number;
  cashBundleMeshes: THREE.Object3D[];
  scannerLight: THREE.Mesh;
  laserBeam: THREE.Mesh;
  laserFlashTimer: number;
  screenMat: THREE.MeshStandardMaterial;
  trayPadMat: THREE.MeshBasicMaterial;
  unlocked: boolean;
}

export interface TrashBinStation {
  id: 'main_hall' | 'warehouse' | 'food_court';
  x: number;
  z: number;
  group: THREE.Group;
  lidPivot: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  lidAngle: number;
  bounceTimer: number;
  unlocked: boolean;
}

export interface FloorLitter {
  id: number;
  x: number;
  z: number;
  variant: LitterPropVariant;
  mesh: THREE.Group;
  stinkTimer: number;
}

export interface UnlockPadVisual {
  def: UnlockPadDef;
  group: THREE.Group;
  plane: THREE.Mesh;
  lastPaidRendered: number;
  visible: boolean;
}

export interface FloorSpill {
  id: number;
  x: number;
  z: number;
  mesh: THREE.Group;
}

export interface MysteryCrateVisual {
  active: boolean;
  x: number;
  z: number;
  group: THREE.Group;
}

export interface DeliveryPalletVisual {
  id: number;
  x: number;
  z: number;
  group: THREE.Group;
}

export interface PassiveGeneratorVisual {
  def: PassiveGeneratorDef;
  group: THREE.Group;
  cashAnchor: THREE.Group;
  cashAmount: number;
  cashMeshes: THREE.Object3D[];
  unlocked: boolean;
}

type ExpandableWingKey =
  | 'bakery'
  | 'cafe'
  | 'coldstorage'
  | 'foodcourt'
  | 'garden'
  | 'galleria'
  | 'electronics';

export class MarketWorld {
  public readonly scene: THREE.Scene;
  public readonly root = new THREE.Group();
  public readonly shelves = new Map<DepartmentId, ShelfFixture>();
  public readonly stations = new Map<DepartmentId, ProductionStation>();
  public readonly warehouseBays = new Map<DepartmentId, WarehouseBay>();
  public readonly checkouts: CheckoutLane[] = [];
  public readonly unlockPads = new Map<MarketZoneId, UnlockPadVisual>();
  public readonly generators = new Map<PassiveGeneratorId, PassiveGeneratorVisual>();
  public readonly spills: FloorSpill[] = [];
  public readonly trashBins: TrashBinStation[] = [];
  public readonly litterItems: FloorLitter[] = [];
  public readonly deliveryPallets: DeliveryPalletVisual[] = [];

  // Express Drive-Thru indoor service zone + giant cash tower!
  public readonly driveThruServiceMat = { x: 10.8, z: 1.6 };
  public readonly driveThruWindowPos = { x: 12.2, z: 1.6 };
  public readonly driveThruCashPos = { x: 10.8, z: 3.6 };
  public driveThruCashAnchor = new THREE.Group();
  public driveThruCashAmount = 0;
  private driveThruCashMeshes: THREE.Object3D[] = [];

  // Interactive Mega-Mall lobby attraction & dynamic random upgrade offer pedestal
  public readonly prizeWheelPos = { x: 1.8, z: 7.6 };
  private prizeWheelDisc?: THREE.Group;
  private fountainJet?: THREE.Mesh;
  private randomOfferGroup = new THREE.Group();
  private randomOfferOrb!: THREE.Group;
  private randomOfferRing!: THREE.Mesh;
  private randomOfferLabelSprite!: THREE.Sprite;
  private randomOfferActive = false;

  // 7 Physically Expanding Adjacent Plot Wings + Surveyed Plot Lots + Infrastructure Upgrades
  private readonly wingGroups: Record<ExpandableWingKey, THREE.Group> = {
    bakery: new THREE.Group(),
    cafe: new THREE.Group(),
    coldstorage: new THREE.Group(),
    foodcourt: new THREE.Group(),
    garden: new THREE.Group(),
    galleria: new THREE.Group(),
    electronics: new THREE.Group(),
  };
  private readonly wingBarriers: Record<ExpandableWingKey, THREE.Group> = {
    bakery: new THREE.Group(),
    cafe: new THREE.Group(),
    coldstorage: new THREE.Group(),
    foodcourt: new THREE.Group(),
    garden: new THREE.Group(),
    galleria: new THREE.Group(),
    electronics: new THREE.Group(),
  };
  private readonly expandedWings = new Set<ExpandableWingKey>();
  private readonly warehouseLoaderGroup = new THREE.Group();
  private readonly fountainVipGroup = new THREE.Group();
  private readonly driveThruGroup = new THREE.Group();
  private readonly driveThruTurboGroup = new THREE.Group();
  private readonly starterServicesGroup = new THREE.Group();
  private readonly popAnimations: { obj: THREE.Object3D; elapsed: number; duration: number }[] = [];
  private activePadId: MarketZoneId | null = null;
  private hasSyncedOnce = false;

  // Mystery Booster Crate
  public mysteryCrate: MysteryCrateVisual;

  public readonly staticColliders: ColliderBox[] = [];
  public readonly storeBounds: ColliderBox = {
    minX: -36.2,
    maxX: 38.6,
    minZ: -15.6,
    maxZ: 19.2,
  };

  public readonly cartCorralPos = { x: -7.2, z: 7.4 };
  public readonly entrancePoint = { x: -1.8, z: 10.6 };
  public readonly exitPoint = { x: -1.8, z: 15.6 };
  public readonly vipCurbPoint = { x: -1.8, z: 19.6 };

  private slidingDoorLeft!: THREE.Group;
  private slidingDoorRight!: THREE.Group;
  private doorSensorMat!: THREE.MeshStandardMaterial;
  private doorWasOpen = false;
  private deliveryTruck!: THREE.Group;
  private groundMesh!: THREE.Mesh;
  private hallFloorMesh!: THREE.Mesh;
  private marqueeFace!: THREE.Mesh;

  // 3-Biome outdoor scenery groups (swapped seamlessly via applyWorldBiome)
  private readonly sceneryParkGroup = new THREE.Group();
  private readonly sceneryBeachGroup = new THREE.Group();
  private readonly scenerySkylineGroup = new THREE.Group();
  private activeWorldId: WorldId = 'suburbs';

  private remodelTrimMaterials: THREE.MeshStandardMaterial[] = [];
  private activeThemeId: ThemeId = 'classic_teal';
  private remodelTier = 0;
  private nextSpillId = 1;
  private nextLitterId = 1;
  private nextPalletId = 1;
  private doorOpenAmount = 0;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scene.add(this.root);

    for (const key of Object.keys(this.wingGroups) as ExpandableWingKey[]) {
      this.wingGroups[key].visible = false;
      this.root.add(this.wingGroups[key]);
      this.root.add(this.wingBarriers[key]);
    }

    this.starterServicesGroup.visible = false;
    this.root.add(this.starterServicesGroup);
    this.driveThruGroup.visible = false;
    this.root.add(this.driveThruGroup);

    this.buildPlazaArchitecture();
    this.buildAllBiomeScenery();
    this.buildShelvesAndStations();
    this.buildWarehouseBays();
    this.buildCheckouts();
    this.buildDriveThruWing();
    this.buildPassiveGenerators();
    this.buildTrashBins();
    this.buildRandomOfferPedestal();
    this.buildUnlockPads();

    // Mystery crate starts hidden until spawned by engine
    const crateGroup = createMysteryCrate();
    crateGroup.visible = false;
    this.root.add(crateGroup);
    this.mysteryCrate = { active: false, x: 0, z: 6.4, group: crateGroup };

    this.applyWorldBiome('suburbs');
    this.applyStoreTheme('classic_teal', 0);
  }

  private triggerPopIn(obj: THREE.Object3D): void {
    if (!this.hasSyncedOnce) {
      obj.scale.setScalar(1);
      return;
    }
    obj.scale.setScalar(0.06);
    this.popAnimations.push({ obj, elapsed: 0, duration: 0.42 });
  }

  private addFloorZoneDecal(
    x: number,
    z: number,
    width: number,
    height: number,
    title: string,
    subtitle: string,
    accentHex: string,
    parent: THREE.Object3D = this.root,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: createFloorZoneLabelTexture(title, subtitle, accentHex),
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 0.022, z);
    parent.add(plane);
  }

  private buildPlazaArchitecture(): void {
    const floorBump = createFloorBumpTexture(12, 10);
    const woodBump = createWoodBumpTexture(6, 1);

    // Ground landscape apron (uncached so biome swaps cleanly: Grass -> Sand -> Slate)
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 180),
      pbrMat(0x74d680, { roughness: 0.92, metalness: 0, uncached: true }),
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(0, -0.08, 4);
    this.groundMesh.receiveShadow = true;
    this.root.add(this.groundMesh);

    // Shared themeable + remodelable PBR flagship trim material (uncached so theme color updates safely)
    const trimMat = pbrMat(0x0f766e, { roughness: 0.36, metalness: 0.12, uncached: true });
    this.remodelTrimMaterials.push(trimMat);

    const wallMat = pbrMat(0xffffff, {
      map: createWallPanelTexture(14, 1),
      roughness: 0.68,
    });
    const oakMat = pbrMat(0xffffff, {
      map: createWoodFloorTexture(6, 1),
      bumpMap: woodBump,
      bumpScale: 0.03,
      roughness: 0.62,
    });
    const glassMat = pbrMat(0xe0f2fe, {
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0.25,
    });
    const frameMat = pbrMat(0x1e293b, { roughness: 0.35, metalness: 0.55 });

    // =========================================================================
    // 1. STARTER CORE: CENTRAL MARKET HALL + NORTH WAREHOUSE + SOUTH ENTRANCE
    // =========================================================================
    this.hallFloorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(23.6, 18.8),
      pbrMat(0xffffff, {
        map: createFloorTileTexture(12, 10),
        bumpMap: floorBump,
        bumpScale: 0.018,
        roughness: 0.42,
        metalness: 0.04,
      }),
    );
    this.hallFloorMesh.rotation.x = -Math.PI / 2;
    this.hallFloorMesh.position.set(0.25, 0, -0.15);
    this.hallFloorMesh.receiveShadow = true;
    this.root.add(this.hallFloorMesh);

    // NORTH OPEN-VIEW WAREHOUSE FLOOR (x: -26.5..12.0, z: -16.4..-9.5) — holds all 12 stock bays!
    const whFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(38.6, 7.0),
      pbrMat(0xffffff, {
        map: createWarehouseFloorTexture(15, 3),
        bumpMap: floorBump,
        bumpScale: 0.02,
        roughness: 0.68,
      }),
    );
    whFloor.rotation.x = -Math.PI / 2;
    whFloor.position.set(-7.2, 0.005, -13.0);
    whFloor.receiveShadow = true;
    this.root.add(whFloor);

    const safetyStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(34.0, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }),
    );
    safetyStrip.rotation.x = -Math.PI / 2;
    safetyStrip.position.set(-7.5, 0.015, -10.45);
    this.root.add(safetyStrip);

    // Starter South Entrance Patio (East of Cafe expansion barrier: x: -6.8..12.4, z: 9.2..19.8)
    const starterPatio = new THREE.Mesh(
      new THREE.PlaneGeometry(19.2, 10.6),
      pbrMat(0xffffff, {
        map: createCobblestonePatioTexture(7, 4),
        bumpMap: floorBump,
        bumpScale: 0.03,
        roughness: 0.78,
      }),
    );
    starterPatio.rotation.x = -Math.PI / 2;
    starterPatio.position.set(2.8, 0.002, 14.5);
    starterPatio.receiveShadow = true;
    this.root.add(starterPatio);

    // South VIP Boulevard Road (z: 19.8..27.0)
    const southRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(114, 7.4),
      pbrMat(0xffffff, { map: createAsphaltTexture(20, 2), roughness: 0.88 }),
    );
    southRoad.rotation.x = -Math.PI / 2;
    southRoad.position.set(-2, -0.02, 23.4);
    southRoad.receiveShadow = true;
    this.root.add(southRoad);

    // Red Carpet Runner from VIP Curb to Main Sliding Doors
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 10.6),
      pbrMat(0xffffff, { map: createRedCarpetTexture(), roughness: 0.85 }),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(-1.8, 0.014, 14.7);
    this.root.add(carpet);

    // Starter Painted Floor Zone Labels
    this.addFloorZoneDecal(-5.4, -10.85, 4.4, 1.0, 'WAREHOUSE', 'GRAB STOCK CRATES HERE', '#0f766e');
    this.addFloorZoneDecal(-1.8, 4.9, 4.4, 1.05, 'MARKET HALL', 'SHOPPING AISLES & DISPLAYS', '#16a34a');
    this.addFloorZoneDecal(7.2, 2.0, 4.5, 1.1, 'CHECKOUTS', 'SCAN & COLLECT CASH', '#0ea5e9');

    // Back North Perimeter Wall (Warehouse + Main Hall span)
    const northBackWall = new THREE.Mesh(new THREE.BoxGeometry(39.0, 3.6, 0.55), wallMat);
    northBackWall.position.set(-7.2, 1.8, -16.4);
    northBackWall.receiveShadow = true;
    this.root.add(northBackWall);

    const northTopCap = new THREE.Mesh(new THREE.BoxGeometry(39.3, 0.24, 0.72), trimMat);
    northTopCap.position.set(-7.2, 3.7, -16.4);
    this.root.add(northTopCap);

    // Iconic Flagship Marquee Sign
    const marqueeBox = new THREE.Mesh(new THREE.BoxGeometry(16.8, 2.5, 0.55), trimMat);
    marqueeBox.position.set(-1.5, 5.15, -16.25);
    addInkOutline(marqueeBox, 1.02);
    this.root.add(marqueeBox);

    this.marqueeFace = new THREE.Mesh(
      new THREE.PlaneGeometry(16.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: createStoreSignTexture(
          'MY SUPER MART',
          '7 EXPANDABLE WINGS · COLD STORAGE · TECH WING',
          '#0f766e',
          '#fbbf24',
        ),
      }),
    );
    this.marqueeFace.position.set(-1.5, 5.15, -15.95);
    this.root.add(this.marqueeFace);

    const whBackSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.15),
      new THREE.MeshBasicMaterial({ map: createAisleBannerTexture('NORTH WAREHOUSE', 'PICK UP CRATES FOR SHELVES', '#0f766e') }),
    );
    whBackSign.position.set(1.6, 2.55, -16.08);
    this.root.add(whBackSign);

    // Low Cutaway Warehouse Dividing Wall (0.82m pony-wall)
    const whDivLeft = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.82, 0.38), wallMat);
    whDivLeft.position.set(-17.0, 0.41, -9.5);
    whDivLeft.receiveShadow = true;
    this.root.add(whDivLeft);
    this.staticColliders.push({ minX: -36.8, maxX: -7.2, minZ: -9.8, maxZ: -9.2 });

    const whCapLeft = new THREE.Mesh(new THREE.BoxGeometry(19.66, 0.14, 0.48), oakMat);
    whCapLeft.position.set(-17.0, 0.86, -9.5);
    this.root.add(whCapLeft);

    const whDivRight = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.82, 0.38), wallMat);
    whDivRight.position.set(4.2, 0.41, -9.5);
    whDivRight.receiveShadow = true;
    this.root.add(whDivRight);
    this.staticColliders.push({ minX: -3.6, maxX: 12.0, minZ: -9.8, maxZ: -9.2 });

    const whCapRight = new THREE.Mesh(new THREE.BoxGeometry(15.66, 0.14, 0.48), oakMat);
    whCapRight.position.set(4.2, 0.86, -9.5);
    this.root.add(whCapRight);

    for (const px of [-7.2, -3.6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.46), trimMat);
      pillar.position.set(px, 0.78, -9.5);
      this.root.add(pillar);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        pbrMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.9, roughness: 0.2 }),
      );
      lamp.position.set(px, 1.68, -9.5);
      this.root.add(lamp);
    }

    // Starter South Glass Storefront (x: -11.5..12.2)
    const curbLeftStarter = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.36, 0.28), trimMat);
    curbLeftStarter.position.set(-7.75, 0.18, 9.2);
    this.root.add(curbLeftStarter);
    const glassLeftStarter = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.92, 0.1), glassMat);
    glassLeftStarter.position.set(-7.75, 0.82, 9.2);
    this.root.add(glassLeftStarter);
    this.staticColliders.push({ minX: -36.8, maxX: -4.0, minZ: 8.95, maxZ: 9.45 });

    const curbRight = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.36, 0.28), trimMat);
    curbRight.position.set(6.2, 0.18, 9.2);
    this.root.add(curbRight);
    const glassRight = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.92, 0.1), glassMat);
    glassRight.position.set(6.2, 0.82, 9.2);
    this.root.add(glassRight);
    this.staticColliders.push({ minX: 0.4, maxX: 12.2, minZ: 8.95, maxZ: 9.45 });

    for (const px of [-4.0, 0.4]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.85, 0.44), trimMat);
      col.position.set(px, 0.925, 9.2);
      this.root.add(col);
    }

    // Framed automatic sliding glass doors at x = -1.8, z = 9.2 + overhead motion sensor bar!
    const doorGlassMat = pbrMat(0xbae6fd, {
      transparent: true,
      opacity: 0.48,
      roughness: 0.08,
      metalness: 0.22,
    });
    const doorFrameMat = pbrMat(0x475569, { roughness: 0.25, metalness: 0.72 });
    const safetyStripeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });
    const buildDoorLeaf = (handleSide: number): THREE.Group => {
      const leaf = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.56, 0.06), doorGlassMat);
      leaf.add(pane);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 0.11), doorFrameMat);
      topRail.position.y = 0.78;
      leaf.add(topRail);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 0.11), doorFrameMat);
      botRail.position.y = -0.74;
      leaf.add(botRail);
      for (const sx of [-1.03, 1.03]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.62, 0.11), doorFrameMat);
        stile.position.x = sx;
        leaf.add(stile);
      }
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.075), safetyStripeMat);
      stripe.position.y = 0.04;
      leaf.add(stripe);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), doorFrameMat);
      handle.position.set(handleSide * 0.82, 0.02, 0.09);
      leaf.add(handle);
      return leaf;
    };

    this.slidingDoorLeft = buildDoorLeaf(1);
    this.slidingDoorLeft.position.set(-2.9, 0.8, 9.2);
    this.root.add(this.slidingDoorLeft);
    this.slidingDoorRight = buildDoorLeaf(-1);
    this.slidingDoorRight.position.set(-0.7, 0.8, 9.2);
    this.root.add(this.slidingDoorRight);

    // Overhead transom beam & automatic motion-sensor housing with live green/amber LED
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.24, 0.36), doorFrameMat);
    headerBar.position.set(-1.8, 1.84, 9.2);
    this.root.add(headerBar);
    const sensorBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.14, 0.22),
      pbrMat(0x0f172a, { roughness: 0.35 }),
    );
    sensorBox.position.set(-1.8, 1.92, 9.38);
    this.root.add(sensorBox);
    this.doorSensorMat = pbrMat(0xfbbf24, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    });
    const sensorLed = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), this.doorSensorMat);
    sensorLed.position.set(-1.8, 1.92, 9.5);
    this.root.add(sensorLed);

    for (const gx of [-3.6, 0.0]) {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.46), frameMat);
      gate.position.set(gx, 0.68, 8.2);
      this.root.add(gate);
    }

    // Starter Main Hall Planters
    for (const [px, pz, col] of [
      [-10.6, 8.2, 0xffffff],
      [10.8, 8.2, 0xffffff],
      [10.8, -8.8, 0xffffff],
    ] as [number, number, number][]) {
      const planter = createIndoorPlanter(col);
      planter.position.set(px, 0, pz);
      this.root.add(planter);
    }

    // Entrance Plaza Fountain Landmark
    const fountain = createPlazaFountain();
    fountain.group.position.set(5.5, 0, 14.8);
    this.root.add(fountain.group);
    this.fountainJet = fountain.waterJet;
    this.staticColliders.push({ minX: 3.7, maxX: 7.3, minZ: 13.0, maxZ: 16.6 });

    // Golden Crown Upgrade on Fountain (plaza_fountain_vip)
    this.fountainVipGroup.position.set(5.5, 0, 14.8);
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.22, 0.14, 10, 24),
      pbrMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.85 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.58;
    this.fountainVipGroup.add(goldRing);
    const goldCrown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      pbrMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.88 }),
    );
    goldCrown.position.y = 2.75;
    this.fountainVipGroup.add(goldCrown);
    this.fountainVipGroup.visible = false;
    this.root.add(this.fountainVipGroup);

    // Robotic Warehouse Forklift Auto-Loader (warehouse_autoloader)
    const forklift = createWarehouseForkliftLoader();
    this.warehouseLoaderGroup.add(forklift);
    this.warehouseLoaderGroup.position.set(-1.6, 0, -14.2);
    this.warehouseLoaderGroup.visible = false;
    this.root.add(this.warehouseLoaderGroup);

    const corralPad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), pbrMat(0xfef3c7, { roughness: 0.6 }));
    corralPad.rotation.x = -Math.PI / 2;
    corralPad.position.set(this.cartCorralPos.x, 0.015, this.cartCorralPos.z);
    this.root.add(corralPad);
    for (let i = 0; i < 3; i++) {
      const c = createShoppingCart();
      c.position.set(this.cartCorralPos.x - 0.8 + i * 0.8, 0, this.cartCorralPos.z);
      c.rotation.y = Math.PI;
      this.root.add(c);
    }

    const shutter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 0.24), pbrMat(0x64748b, { roughness: 0.45, metalness: 0.5 }));
    shutter.position.set(-10.5, 1.4, -16.12);
    this.root.add(shutter);
    this.deliveryTruck = createDeliveryTruck();
    this.deliveryTruck.position.set(-10.5, 0, -19.2);
    this.root.add(this.deliveryTruck);

    // Starter South Entrance Stalls & Umbrella Table (East side)
    const stall2 = createMarketAwningStall('#f59e0b', 0xf97316);
    stall2.position.set(4.5, 0, 11.0);
    this.root.add(stall2);
    const stall3 = createMarketAwningStall('#0ea5e9', 0xa855f7);
    stall3.position.set(8.4, 0, 11.0);
    this.root.add(stall3);
    const starterTable = createCafeTableWithUmbrella('#0f766e');
    starterTable.position.set(1.8, 0, 16.8);
    this.root.add(starterTable);

    // =========================================================================
    // 2. EXPANDABLE WING: WEST BAKERY & JUICE WING (expand_bakery)
    // =========================================================================
    const bakeryWing = this.wingGroups.bakery;
    const bakeryFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(11.0, 18.8),
      pbrMat(0xffffff, {
        map: createBakeryTileTexture(6, 10),
        bumpMap: floorBump,
        bumpScale: 0.02,
        roughness: 0.48,
      }),
    );
    bakeryFloor.rotation.x = -Math.PI / 2;
    bakeryFloor.position.set(-16.95, 0.004, -0.15);
    bakeryFloor.receiveShadow = true;
    bakeryWing.add(bakeryFloor);

    const bakeryCurb = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.36, 0.28), trimMat);
    bakeryCurb.position.set(-16.95, 0.18, 9.2);
    bakeryWing.add(bakeryCurb);
    const bakeryGlass = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.92, 0.1), glassMat);
    bakeryGlass.position.set(-16.95, 0.82, 9.2);
    bakeryWing.add(bakeryGlass);

    for (const cz of [-8.8, 8.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.85, 0.52), oakMat);
      col.position.set(-11.5, 0.92, cz);
      bakeryWing.add(col);
    }
    this.addFloorZoneDecal(-15.4, 6.8, 5.0, 1.2, 'BAKERY & JUICE', 'OVENS · PRESS · DONUTS', '#f97316', bakeryWing);
    const bakeryWingSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.15),
      new THREE.MeshBasicMaterial({ map: createAisleBannerTexture('BAKERY & JUICE', 'OVENS · SMOOTHIES · DONUTS', '#f97316') }),
    );
    bakeryWingSign.position.set(-16.8, 2.55, -16.08);
    bakeryWing.add(bakeryWingSign);
    for (const pz of [-8.4, 8.2]) {
      const pl = createIndoorPlanter(0xfef3c7);
      pl.position.set(-21.2, 0, pz);
      bakeryWing.add(pl);
    }

    const bakeryBarrier = createConstructionBarrier(16.6, true);
    bakeryBarrier.position.set(-11.5, 0, -0.2);
    this.wingBarriers.bakery.add(bakeryBarrier);
    const bakeryPlotLot = createExpansionPlotLot(10.2, 17.6, 'BAKERY & JUICE', '$45', '#f97316');
    bakeryPlotLot.position.set(-16.95, 0, -0.15);
    this.wingBarriers.bakery.add(bakeryPlotLot);

    // =========================================================================
    // 3. EXPANDABLE WING: SOUTH CAFE PATIO (expand_cafe)
    // =========================================================================
    const cafeWing = this.wingGroups.cafe;
    const cafeFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(15.8, 10.6),
      pbrMat(0xffffff, {
        map: createCobblestonePatioTexture(6, 4),
        bumpMap: floorBump,
        bumpScale: 0.03,
        roughness: 0.78,
      }),
    );
    cafeFloor.rotation.x = -Math.PI / 2;
    cafeFloor.position.set(-14.7, 0.002, 14.5);
    cafeFloor.receiveShadow = true;
    cafeWing.add(cafeFloor);
    const stall1 = createMarketAwningStall('#16a34a', 0xef4444);
    stall1.position.set(-18.5, 0, 11.4);
    cafeWing.add(stall1);
    const cafeTable1 = createCafeTableWithUmbrella('#f97316');
    cafeTable1.position.set(-9.2, 0, 17.2);
    cafeWing.add(cafeTable1);
    const cafeTable2 = createCafeTableWithUmbrella('#ec4899');
    cafeTable2.position.set(-16.5, 0, 17.2);
    cafeWing.add(cafeTable2);
    this.addFloorZoneDecal(-14.0, 11.4, 4.6, 1.1, 'CAFE PATIO', 'OUTDOOR ESPRESSO LOUNGE', '#92400e', cafeWing);

    const cafeBarrier = createConstructionBarrier(9.0, true);
    cafeBarrier.position.set(-6.8, 0, 14.5);
    this.wingBarriers.cafe.add(cafeBarrier);
    const cafePlotLot = createExpansionPlotLot(14.6, 9.6, 'CAFE PATIO', '$85', '#92400e');
    cafePlotLot.position.set(-14.7, 0, 14.5);
    this.wingBarriers.cafe.add(cafePlotLot);

    // =========================================================================
    // 3B. EXPANDABLE WING: NW COLD STORAGE FREEZER WING (expand_coldstorage)
    // =========================================================================
    const coldWing = this.wingGroups.coldstorage;
    const frostWallMat = pbrMat(0xe0f2fe, { roughness: 0.32, metalness: 0.25 });
    const frostTrimMat = pbrMat(0x0284c7, { emissive: 0x0369a1, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.4 });
    const pvcStripMat = pbrMat(0xbae6fd, { transparent: true, opacity: 0.46, roughness: 0.14, metalness: 0.15 });

    const coldFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(10.4, 7.0),
      pbrMat(0xffffff, {
        map: createColdStorageFloorTexture(5, 4),
        bumpMap: floorBump,
        bumpScale: 0.02,
        roughness: 0.36,
        metalness: 0.22,
      }),
    );
    coldFloor.rotation.x = -Math.PI / 2;
    coldFloor.position.set(-31.65, 0.006, -13.0);
    coldFloor.receiveShadow = true;
    coldWing.add(coldFloor);

    // Insulated frosted north back wall + glowing icy cornice
    const coldNorthWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.6, 0.55), frostWallMat);
    coldNorthWall.position.set(-31.65, 1.8, -16.4);
    coldNorthWall.receiveShadow = true;
    coldWing.add(coldNorthWall);
    const coldNorthCap = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.26, 0.72), frostTrimMat);
    coldNorthCap.position.set(-31.65, 3.7, -16.4);
    coldWing.add(coldNorthCap);

    // Low cutaway West & South insulated walls
    const coldWestWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.0, 7.0), frostWallMat);
    coldWestWall.position.set(-36.8, 0.5, -13.0);
    coldWing.add(coldWestWall);
    const coldWestCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 7.1), frostTrimMat);
    coldWestCap.position.set(-36.8, 1.04, -13.0);
    coldWing.add(coldWestCap);

    const coldSouthWall = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.82, 0.38), frostWallMat);
    coldSouthWall.position.set(-31.65, 0.41, -9.5);
    coldWing.add(coldSouthWall);
    const coldSouthCap = new THREE.Mesh(new THREE.BoxGeometry(10.46, 0.14, 0.48), frostTrimMat);
    coldSouthCap.position.set(-31.65, 0.86, -9.5);
    coldWing.add(coldSouthCap);

    // Industrial Cold Storage PVC Curtain Archway at x = -26.5, z = -13.0
    for (const cz of [-14.8, -11.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.55, 0.42), frostTrimMat);
      col.position.set(-26.5, 1.275, cz);
      coldWing.add(col);
    }
    const coldHeader = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 4.1), frostTrimMat);
    coldHeader.position.set(-26.5, 2.58, -13.0);
    coldWing.add(coldHeader);
    for (let s = 0; s < 5; s++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.6), pvcStripMat);
      strip.position.set(-26.5, 2.08, -14.35 + s * 0.68);
      coldWing.add(strip);
    }

    const coldSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 1.18),
      new THREE.MeshBasicMaterial({
        map: createAisleBannerTexture('COLD STORAGE WING', '-18°C BLAST CHILLER · +15% COLD', '#0284c7'),
      }),
    );
    coldSign.position.set(-31.6, 2.55, -16.06);
    coldWing.add(coldSign);
    this.addFloorZoneDecal(-31.2, -10.9, 4.3, 0.86, 'COLD STORAGE', 'FROST PLATE · +15% COLD PROFIT', '#0284c7', coldWing);

    const coldBarrier = createConstructionBarrier(6.2, true);
    coldBarrier.position.set(-26.5, 0, -13.0);
    this.wingBarriers.coldstorage.add(coldBarrier);
    const coldPlotLot = createExpansionPlotLot(9.6, 6.2, 'COLD STORAGE', '$65', '#0284c7');
    coldPlotLot.position.set(-31.65, 0, -13.0);
    this.wingBarriers.coldstorage.add(coldPlotLot);

    // =========================================================================
    // 4. EXPANDABLE WING: FAR-WEST FOOD COURT & ARCADE (expand_foodcourt)
    // =========================================================================
    const fcWing = this.wingGroups.foodcourt;
    const foodCourtFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 18.8),
      pbrMat(0xfffbeb, {
        map: createFloorTileTexture(8, 10),
        bumpMap: floorBump,
        bumpScale: 0.018,
        roughness: 0.44,
      }),
    );
    foodCourtFloor.rotation.x = -Math.PI / 2;
    foodCourtFloor.position.set(-29.6, 0.005, -0.15);
    foodCourtFloor.receiveShadow = true;
    fcWing.add(foodCourtFloor);

    const fcWhDiv = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.82, 0.38), wallMat);
    fcWhDiv.position.set(-31.8, 0.41, -9.5);
    fcWing.add(fcWhDiv);
    const fcWhCap = new THREE.Mesh(new THREE.BoxGeometry(10.26, 0.14, 0.48), oakMat);
    fcWhCap.position.set(-31.8, 0.86, -9.5);
    fcWing.add(fcWhCap);

    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 18.8), wallMat);
    westWall.position.set(-36.8, 0.475, -0.15);
    fcWing.add(westWall);
    const westCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 18.9), trimMat);
    westCap.position.set(-36.8, 0.98, -0.15);
    fcWing.add(westCap);
    const fcCurb = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.36, 0.28), trimMat);
    fcCurb.position.set(-29.6, 0.18, 9.2);
    fcWing.add(fcCurb);
    const fcGlass = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.92, 0.1), glassMat);
    fcGlass.position.set(-29.6, 0.82, 9.2);
    fcWing.add(fcGlass);

    for (const cz of [-8.8, 8.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.85, 0.52), oakMat);
      col.position.set(-22.4, 0.92, cz);
      fcWing.add(col);
    }
    this.addFloorZoneDecal(-28.4, 6.8, 5.4, 1.2, 'FOOD COURT', 'PIZZA · SUSHI · BURGERS · VR', '#dc2626', fcWing);
    for (const sx of [-32.4, -27.2]) {
      const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.3, 8), frameMat);
      signPost.position.set(sx, 1.15, -9.45);
      fcWing.add(signPost);
    }
    const foodCourtSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.05),
      new THREE.MeshBasicMaterial({ map: createAisleBannerTexture('FOOD COURT & ARCADE', 'PIZZA · SUSHI · BURGERS · VR', '#dc2626') }),
    );
    foodCourtSign.position.set(-29.8, 2.25, -9.35);
    fcWing.add(foodCourtSign);

    const bistro1 = createBistroDiningSet('#dc2626');
    bistro1.position.set(-35.2, 0, -0.6);
    fcWing.add(bistro1);
    const bistro2 = createBistroDiningSet('#f59e0b');
    bistro2.position.set(-35.2, 0, -5.2);
    fcWing.add(bistro2);
    for (const pz of [-8.4, 8.2]) {
      const pl = createIndoorPlanter(0xfecdd3);
      pl.position.set(-35.4, 0, pz);
      fcWing.add(pl);
    }

    const fcBarrier = createConstructionBarrier(16.6, true);
    fcBarrier.position.set(-22.4, 0, -0.2);
    this.wingBarriers.foodcourt.add(fcBarrier);
    const fcPlotLot = createExpansionPlotLot(13.6, 17.6, 'FOOD COURT', '$115', '#dc2626');
    fcPlotLot.position.set(-29.6, 0, -0.15);
    this.wingBarriers.foodcourt.add(fcPlotLot);

    // =========================================================================
    // 5. EXPANDABLE WING: SW GARDEN & PET PLAZA (expand_garden)
    // =========================================================================
    const gardenWing = this.wingGroups.garden;
    const gardenFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 10.6),
      pbrMat(0xf0fdf4, {
        map: createCobblestonePatioTexture(6, 4),
        bumpMap: floorBump,
        bumpScale: 0.03,
        roughness: 0.78,
      }),
    );
    gardenFloor.rotation.x = -Math.PI / 2;
    gardenFloor.position.set(-29.6, 0.003, 14.5);
    gardenFloor.receiveShadow = true;
    gardenWing.add(gardenFloor);

    // Low green garden hedge perimeter on far west side
    const hedgeMat = pbrMat(0x16a34a, { roughness: 0.75 });
    const westHedge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 10.2), hedgeMat);
    westHedge.position.set(-36.6, 0.425, 14.5);
    gardenWing.add(westHedge);
    for (const [gx, gz] of [[-23.2, 10.2], [-35.5, 10.2], [-23.2, 18.8], [-35.5, 18.8]]) {
      const pl = createIndoorPlanter(0xdcfce7);
      pl.position.set(gx, 0, gz);
      gardenWing.add(pl);
    }
    this.addFloorZoneDecal(-28.6, 10.8, 5.2, 1.1, 'GARDEN & PET PLAZA', 'GELATO · PET SPA · VIP VALET', '#10b981', gardenWing);

    const gardenBarrier = createConstructionBarrier(9.0, true);
    gardenBarrier.position.set(-22.4, 0, 14.5);
    this.wingBarriers.garden.add(gardenBarrier);
    const gardenPlotLot = createExpansionPlotLot(13.6, 9.6, 'GARDEN & PETS', '$145', '#10b981');
    gardenPlotLot.position.set(-29.6, 0, 14.5);
    this.wingBarriers.garden.add(gardenPlotLot);

    // =========================================================================
    // 6. EXPANDABLE WING: NE LUXURY GALLERIA & CINEMA (expand_galleria)
    // =========================================================================
    const galleriaWing = this.wingGroups.galleria;
    const goldMat = pbrMat(0xeab308, { roughness: 0.22, metalness: 0.82 });
    const galleriaFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(15.6, 13.5),
      pbrMat(0xfffbeb, {
        map: createFloorTileTexture(8, 7),
        bumpMap: floorBump,
        bumpScale: 0.014,
        roughness: 0.28,
        metalness: 0.08,
      }),
    );
    galleriaFloor.rotation.x = -Math.PI / 2;
    galleriaFloor.position.set(20.0, 0.006, -9.7);
    galleriaFloor.receiveShadow = true;
    galleriaWing.add(galleriaFloor);

    // North marble back wall + gold cornice
    const gNorth = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.6, 0.55), wallMat);
    gNorth.position.set(20.0, 1.8, -16.4);
    galleriaWing.add(gNorth);
    const gNorthCap = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.28, 0.72), goldMat);
    gNorthCap.position.set(20.0, 3.72, -16.4);
    galleriaWing.add(gNorthCap);

    // Low cutaway East Galleria wall split around the 3.6m Neon Electronics Archway (z = -11.5..-7.9)!
    const gEastNorth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 4.9), wallMat);
    gEastNorth.position.set(27.6, 0.475, -13.95);
    galleriaWing.add(gEastNorth);
    const gEastNorthCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 5.0), goldMat);
    gEastNorthCap.position.set(27.6, 1.0, -13.95);
    galleriaWing.add(gEastNorthCap);

    const gEastSouth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 4.9), wallMat);
    gEastSouth.position.set(27.6, 0.475, -5.45);
    galleriaWing.add(gEastSouth);
    const gEastSouthCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 5.0), goldMat);
    gEastSouthCap.position.set(27.6, 1.0, -5.45);
    galleriaWing.add(gEastSouthCap);

    const gSouth = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.95, 0.45), wallMat);
    gSouth.position.set(20.0, 0.475, -3.0);
    galleriaWing.add(gSouth);
    const gSouthCap = new THREE.Mesh(new THREE.BoxGeometry(15.7, 0.16, 0.56), goldMat);
    gSouthCap.position.set(20.0, 1.0, -3.0);
    galleriaWing.add(gSouthCap);

    // Golden Galleria Archway columns at x = 12.2, z = -8.9 & -5.1
    for (const az of [-8.9, -5.1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.54, 2.35, 0.54), goldMat);
      col.position.set(12.2, 1.18, az);
      galleriaWing.add(col);
    }
    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.25),
      new THREE.MeshBasicMaterial({ map: createAisleBannerTexture('VIP LUXURY GALLERIA', 'JEWELRY · SNEAKERS · PERFUME · CINEMA', '#ca8a04') }),
    );
    gSign.position.set(20.0, 2.55, -16.08);
    galleriaWing.add(gSign);
    this.addFloorZoneDecal(19.6, -9.0, 5.4, 1.2, 'VIP GALLERIA', 'LUXURY BOUTIQUES & CINEMA', '#ca8a04', galleriaWing);

    for (const [gx, gz] of [[13.4, -4.0], [26.4, -4.0], [13.4, -15.2], [26.4, -15.2]]) {
      const pl = createIndoorPlanter(0xfef08a);
      pl.position.set(gx, 0, gz);
      galleriaWing.add(pl);
    }

    const galleriaBarrier = createConstructionBarrier(3.6, true);
    galleriaBarrier.position.set(12.2, 0, -7.0);
    this.wingBarriers.galleria.add(galleriaBarrier);
    const galleriaPlotLot = createExpansionPlotLot(14.6, 12.6, 'VIP GALLERIA', '$180', '#ca8a04');
    galleriaPlotLot.position.set(20.0, 0, -9.7);
    this.wingBarriers.galleria.add(galleriaPlotLot);

    // =========================================================================
    // 7. EXPANDABLE WING: FAR-EAST ELECTRONICS & TECH WING (expand_electronics)
    // =========================================================================
    const techWing = this.wingGroups.electronics;
    const cyberWallMat = pbrMat(0x1e293b, { roughness: 0.34, metalness: 0.42 });
    const cyberCyanMat = pbrMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.05, roughness: 0.16 });
    const cyberVioletMat = pbrMat(0xa78bfa, { emissive: 0x7c3aed, emissiveIntensity: 0.95, roughness: 0.18 });

    const techFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 13.5),
      pbrMat(0xffffff, {
        map: createElectronicsFloorTexture(6, 7),
        bumpMap: floorBump,
        bumpScale: 0.014,
        roughness: 0.24,
        metalness: 0.18,
      }),
    );
    techFloor.rotation.x = -Math.PI / 2;
    techFloor.position.set(33.4, 0.007, -9.7);
    techFloor.receiveShadow = true;
    techWing.add(techFloor);

    // Dark obsidian cyber north back wall + neon cyan cornice
    const tNorth = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.6, 0.55), cyberWallMat);
    tNorth.position.set(33.4, 1.8, -16.4);
    techWing.add(tNorth);
    const tNorthCap = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.28, 0.72), cyberCyanMat);
    tNorthCap.position.set(33.4, 3.72, -16.4);
    techWing.add(tNorthCap);

    // Low cutaway Far-East & South cyber walls (keeps Electronics 100% separate from Drive-Thru road!)
    const tEast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 13.6), cyberWallMat);
    tEast.position.set(39.2, 0.475, -9.7);
    techWing.add(tEast);
    const tEastCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 13.7), cyberCyanMat);
    tEastCap.position.set(39.2, 1.0, -9.7);
    techWing.add(tEastCap);

    const tSouth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.95, 0.45), cyberWallMat);
    tSouth.position.set(33.4, 0.475, -3.0);
    techWing.add(tSouth);
    const tSouthCap = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.16, 0.56), cyberVioletMat);
    tSouthCap.position.set(33.4, 1.0, -3.0);
    techWing.add(tSouthCap);

    // Glowing Neon Tech Archway at x = 27.6, z = -11.5..-7.9
    for (const tz of [-11.5, -7.9]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.45, 0.5), cyberWallMat);
      col.position.set(27.6, 1.225, tz);
      techWing.add(col);
      const neonBand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.58), cyberCyanMat);
      neonBand.position.set(27.6, 2.25, tz);
      techWing.add(neonBand);
    }
    const techLintel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 4.1), cyberCyanMat);
    techLintel.position.set(27.6, 2.52, -9.7);
    techWing.add(techLintel);

    const techSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.24),
      new THREE.MeshBasicMaterial({
        map: createAisleBannerTexture('ELECTRONICS & TECH WING', 'CYBER SHOWCASE · DRONE HUB · +20% TECH', '#06b6d4'),
      }),
    );
    techSign.position.set(33.4, 2.55, -16.06);
    techWing.add(techSign);
    this.addFloorZoneDecal(33.2, -4.15, 5.2, 0.95, 'ELECTRONICS WING', 'OBSIDIAN CYBER-GRID · +20% TECH', '#06b6d4', techWing);

    // Sleek cyber neon corner bollards
    for (const [bx, bz] of [[28.8, -4.0], [38.0, -4.0], [28.8, -15.2], [38.0, -15.2]]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8), cyberWallMat);
      pillar.position.set(bx, 0.55, bz);
      techWing.add(pillar);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), cyberCyanMat);
      orb.position.set(bx, 1.32, bz);
      techWing.add(orb);
    }

    const techBarrier = createConstructionBarrier(3.6, true);
    techBarrier.position.set(27.6, 0, -9.7);
    this.wingBarriers.electronics.add(techBarrier);
    const techPlotLot = createExpansionPlotLot(10.8, 12.4, 'ELECTRONICS WING', '$210', '#06b6d4');
    techPlotLot.position.set(33.4, 0, -9.7);
    this.wingBarriers.electronics.add(techPlotLot);
  }

  /**
   * Builds 3 completely distinct biome backdrops — all perimeter trees/towers positioned cleanly
   * outside ALL 8 Mega-Mall wings and Drive-Thru exit lanes!
   */
  private buildAllBiomeScenery(): void {
    const perimeterSpots: [number, number][] = [
      [-40.5, 16.0],
      [-40.5, 6.0],
      [-40.5, -5.0],
      [-40.5, -14.0],
      [-32.0, -21.8],
      [-18.0, -21.8],
      [4.0, -21.8],
      [18.0, -21.8],
      [34.0, -21.8],
      [43.0, -15.0],
      [43.0, -6.0],
      [31.5, 11.0],
      [31.5, 17.5],
      [-35.0, 29.0],
      [-14.0, 29.0],
      [10.0, 29.0],
      [28.0, 29.0],
    ];
    const dummy = new THREE.Object3D();

    // ---- 1. SUNNY SUBURBS PARK BIOME ----
    const parkTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.38, 2.1, 10),
      pbrMat(0x92400e, { roughness: 0.85 }),
      perimeterSpots.length,
    );
    const parkCanopyBottom = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.55, 1),
      pbrMat(0x22c55e, { roughness: 0.65 }),
      perimeterSpots.length,
    );
    const parkCanopyTop = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.12, 1),
      pbrMat(0x4ade80, { roughness: 0.6 }),
      perimeterSpots.length,
    );

    const tint = new THREE.Color();
    perimeterSpots.forEach(([x, z], idx) => {
      const scaleVar = 0.88 + ((idx * 37) % 25) / 100;
      dummy.position.set(x, 1.05 * scaleVar, z);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.setScalar(scaleVar);
      dummy.updateMatrix();
      parkTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 2.65 * scaleVar, z);
      dummy.scale.set(1.05 * scaleVar, 0.92 * scaleVar, 1.05 * scaleVar);
      dummy.updateMatrix();
      parkCanopyBottom.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.36 + ((idx % 3) - 1) * 0.02, 0.65, 0.46);
      parkCanopyBottom.setColorAt(idx, tint);

      dummy.position.set(x + 0.2, 3.85 * scaleVar, z - 0.15);
      dummy.scale.set(0.95 * scaleVar, 0.9 * scaleVar, 0.95 * scaleVar);
      dummy.updateMatrix();
      parkCanopyTop.setMatrixAt(idx, dummy.matrix);
    });
    parkTrunks.instanceMatrix.needsUpdate = true;
    parkCanopyBottom.instanceMatrix.needsUpdate = true;
    if (parkCanopyBottom.instanceColor) parkCanopyBottom.instanceColor.needsUpdate = true;
    parkCanopyTop.instanceMatrix.needsUpdate = true;
    this.sceneryParkGroup.add(parkTrunks, parkCanopyBottom, parkCanopyTop);

    // Stylized floating clouds
    const cloudMat = pbrMat(0xffffff, { roughness: 0.9 });
    for (const [cx, cy, cz] of [
      [-28, 14, -26],
      [-6, 16, -30],
      [22, 15, -24],
    ]) {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), cloudMat);
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), cloudMat);
      c2.position.set(1.9, -0.3, 0);
      const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), cloudMat);
      c3.position.set(-1.8, -0.4, 0.2);
      cg.add(c1, c2, c3);
      this.sceneryParkGroup.add(cg);
    }
    this.root.add(this.sceneryParkGroup);

    // ---- 2. SUNSET BEACHFRONT RESORT BIOME ----
    const oceanStripNorth = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 56),
      pbrMat(0x06b6d4, { emissive: 0x0891b2, emissiveIntensity: 0.2, roughness: 0.18, metalness: 0.25 }),
    );
    oceanStripNorth.rotation.x = -Math.PI / 2;
    oceanStripNorth.position.set(0, -0.04, -52);
    this.sceneryBeachGroup.add(oceanStripNorth);

    const oceanFoam = new THREE.Mesh(new THREE.PlaneGeometry(180, 2.4), pbrMat(0xe0f2fe, { roughness: 0.5 }));
    oceanFoam.rotation.x = -Math.PI / 2;
    oceanFoam.position.set(0, -0.03, -24.5);
    this.sceneryBeachGroup.add(oceanFoam);

    const palmTrunkMat = pbrMat(0xb45309, { roughness: 0.82 });
    const palmLeafMat = pbrMat(0x16a34a, { roughness: 0.55 });
    const coconutMat = pbrMat(0x78350f, { roughness: 0.78 });

    for (const [x, z] of perimeterSpots) {
      const palm = new THREE.Group();
      palm.position.set(x, 0, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 4.4, 8), palmTrunkMat);
      trunk.position.y = 2.2;
      trunk.rotation.z = x < 0 ? -0.14 : 0.14;
      palm.add(trunk);

      const crownX = x < 0 ? 0.3 : -0.3;
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.4, 5), palmLeafMat);
        frond.position.set(crownX + Math.cos(ang) * 1.0, 4.25, Math.sin(ang) * 1.0);
        frond.rotation.set(Math.sin(ang) * 1.15, -ang, -Math.cos(ang) * 1.15);
        palm.add(frond);
      }
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), coconutMat);
      nut.position.set(crownX, 4.1, 0.2);
      palm.add(nut);
      this.sceneryBeachGroup.add(palm);
    }

    const potMat = pbrMat(0xf97316, { roughness: 0.45 });
    for (const [px, pz] of [
      [-4.9, 9.9],
      [1.3, 9.9],
      [-10.4, 7.6],
      [10.8, -8.2],
    ]) {
      const potPalm = new THREE.Group();
      potPalm.position.set(px, 0, pz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.6, 10), potMat);
      pot.position.y = 0.3;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.3, 8), palmTrunkMat);
      stem.position.y = 1.1;
      potPalm.add(pot, stem);
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15, 5), palmLeafMat);
        leaf.position.set(Math.cos(ang) * 0.48, 1.75, Math.sin(ang) * 0.48);
        leaf.rotation.set(Math.sin(ang) * 1.1, -ang, -Math.cos(ang) * 1.1);
        potPalm.add(leaf);
      }
      this.sceneryBeachGroup.add(potPalm);
    }
    this.sceneryBeachGroup.visible = false;
    this.root.add(this.sceneryBeachGroup);

    // ---- 3. NEON SKYLINE HYPER-MALL BIOME ----
    const towerSpots: [number, number, number, number][] = [
      [-36, -26, 7.5, 16],
      [-21, -29, 8.0, 22],
      [-10, -30, 9.0, 19],
      [3, -30, 8.5, 25],
      [17, -28, 7.5, 18],
      [33, -24, 8.0, 21],
      [-43, -8, 6.5, 14],
      [-43, 8, 6.5, 15],
      [45.5, -12, 6.8, 16],
      [45.5, 14, 6.8, 14],
    ];

    const towerMat = pbrMat(0x1e293b, { roughness: 0.4, metalness: 0.35 });
    const neonCyan = pbrMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 1.0, roughness: 0.15 });
    const neonAmber = pbrMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.15 });
    const neonViolet = pbrMat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 1.0, roughness: 0.15 });

    towerSpots.forEach(([x, z, w, h], idx) => {
      const building = new THREE.Group();
      building.position.set(x, 0, z);

      const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), towerMat);
      core.position.y = h / 2;
      building.add(core);

      const accent = idx % 3 === 0 ? neonCyan : idx % 3 === 1 ? neonAmber : neonViolet;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.45, w * 0.85 + 0.3), accent);
      crown.position.y = h - 0.4;
      building.add(crown);

      for (let wy = 3.5; wy < h - 2.0; wy += 3.2) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.72, w * 0.85 + 0.12), accent);
        band.position.y = wy;
        building.add(band);
      }

      this.scenerySkylineGroup.add(building);
    });

    for (const [nx, nz] of [
      [-4.9, 9.9],
      [1.3, 9.9],
      [-10.4, 7.6],
      [10.8, -8.2],
    ]) {
      const bollard = new THREE.Group();
      bollard.position.set(nx, 0, nz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.25, 10), towerMat);
      base.position.y = 0.625;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), neonCyan);
      orb.position.y = 1.55;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 12), neonViolet);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.18;
      bollard.add(base, orb, ring);
      this.scenerySkylineGroup.add(bollard);
    }
    this.scenerySkylineGroup.visible = false;
    this.root.add(this.scenerySkylineGroup);
  }

  public applyWorldBiome(worldId: WorldId): void {
    this.activeWorldId = worldId;
    const def = getWorldDef(worldId);

    const gMat = this.groundMesh.material as THREE.MeshStandardMaterial;
    gMat.color.setHex(def.groundHex);

    const fMat = this.hallFloorMesh.material as THREE.MeshStandardMaterial;
    fMat.color.setHex(
      worldId === 'beach' ? 0xfff7e6 : worldId === 'skyline' ? 0xeef2ff : 0xffffff,
    );

    this.sceneryParkGroup.visible = def.sceneryStyle === 'park';
    this.sceneryBeachGroup.visible = def.sceneryStyle === 'beach';
    this.scenerySkylineGroup.visible = def.sceneryStyle === 'skyline';

    const mMat = this.marqueeFace.material as THREE.MeshBasicMaterial;
    mMat.map?.dispose();
    mMat.map = createStoreSignTexture(def.marqueeTitle, def.marqueeSub, def.accentHex, '#fbbf24');
    mMat.needsUpdate = true;
  }

  public applyStoreTheme(themeId: ThemeId, remodelTier: number): void {
    this.activeThemeId = themeId;
    this.remodelTier = remodelTier;
    const theme = getThemeDef(themeId);

    for (const mat of this.remodelTrimMaterials) {
      if (remodelTier >= 2 && themeId === 'classic_teal') {
        mat.color.setHex(0xd97706);
        mat.emissive.setHex(0xb45309);
        mat.emissiveIntensity = 0.22;
      } else {
        mat.color.setHex(theme.trimColor);
        mat.emissive.setHex(remodelTier >= 1 ? theme.trimColor : 0x000000);
        mat.emissiveIntensity = remodelTier >= 2 ? 0.25 : remodelTier === 1 ? 0.12 : 0;
      }
      mat.needsUpdate = true;
    }
  }

  public applyRemodelTier(tier: number): void {
    this.applyStoreTheme(this.activeThemeId, tier);
  }

  /**
   * Builds rich multi-part commercial retail fixtures (slatted produce stalls with striped canopies,
   * glowing glass-front chilled coolers, frosted chest freezers, glass bakery cases, tech showcases)
   * PLUS crisp camera-facing floating item/stock/price badges above every shelf & station!
   */
  private buildShelvesAndStations(): void {
    const woodBump = createWoodBumpTexture(2, 2);
    const chromeMat = pbrMat(0xe2e8f0, { roughness: 0.18, metalness: 0.85 });
    const kickMat = pbrMat(0x1e293b, { roughness: 0.6 });

    for (const dept of DEPARTMENT_DEFS) {
      const group = new THREE.Group();
      group.position.set(dept.shelfX, 0, dept.shelfZ);

      const accentMat = pbrMat(dept.accentColor, { roughness: 0.34, metalness: 0.1 });
      const isProduce = dept.fixtureType === 'produce';
      const isFreezer = dept.fixtureType === 'freezer';
      const isCooler = dept.fixtureType === 'cooler' || dept.id === 'beverages';
      const isBakeryLike =
        dept.fixtureType === 'bakery' || dept.fixtureType === 'juice' || dept.fixtureType === 'cafe';
      const isTech = dept.fixtureType === 'electronics';
      const isIsland = isProduce || isFreezer;

      const width = isIsland ? 2.45 : 1.78;
      const depth = isIsland ? 2.6 : 3.25;

      // Grounded recessed dark toe-kick plinth
      const kick = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.16, depth - 0.1), kickMat);
      kick.position.y = 0.08;
      group.add(kick);

      // Distinct retail fixture silhouettes per department type!
      if (isProduce) {
        // Warm slatted oak farmer's market produce island + striped awning canopy!
        const oakBody = new THREE.Mesh(
          new THREE.BoxGeometry(width, 0.74, depth),
          pbrMat(0xb45309, { roughness: 0.72, bumpMap: woodBump, bumpScale: 0.03 }),
        );
        oakBody.position.y = 0.53;
        oakBody.castShadow = true;
        oakBody.receiveShadow = true;
        group.add(oakBody);

        const greenLip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.14, depth + 0.12), accentMat);
        greenLip.position.y = 0.92;
        group.add(greenLip);

        // Wooden corner posts + charming striped mini-canopy overhead
        const postMat = pbrMat(0x78350f, { roughness: 0.75 });
        for (const [px, pz] of [
          [-width / 2 + 0.14, -depth / 2 + 0.14],
          [width / 2 - 0.14, -depth / 2 + 0.14],
          [-width / 2 + 0.14, depth / 2 - 0.14],
          [width / 2 - 0.14, depth / 2 - 0.14],
        ]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.48, 8), postMat);
          post.position.set(px, 1.66, pz);
          group.add(post);
        }
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.25, 0.14, depth + 0.25),
          pbrMat(0xffffff, { map: createAwningStripeTexture(dept.accentHex), roughness: 0.7 }),
        );
        canopy.position.y = 2.42;
        canopy.castShadow = true;
        group.add(canopy);
      } else if (isFreezer) {
        // Frosty chest freezer island with glowing cyan ice rim & chrome rails
        const body = new THREE.Mesh(new THREE.BoxGeometry(width, 0.78, depth), pbrMat(0xf8fafc, { roughness: 0.26 }));
        body.position.y = 0.55;
        body.castShadow = true;
        group.add(body);

        const iceRim = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.1, 0.14, depth + 0.1),
          pbrMat(0x38bdf8, { emissive: 0x06b6d4, emissiveIntensity: 0.35, roughness: 0.2 }),
        );
        iceRim.position.y = 0.96;
        group.add(iceRim);

        const glassTop = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.16, 0.06, depth - 0.16),
          pbrMat(0xe0f2fe, { transparent: true, opacity: 0.45, roughness: 0.08 }),
        );
        glassTop.position.y = 1.02;
        group.add(glassTop);
      } else {
        // Tall commercial retail gondola / glass-front chilled cooler / pastry showcase / tech display
        const bodyColor = isTech ? 0x1e293b : isBakeryLike ? 0xfef3c7 : 0xf8fafc;
        const bodyMat = pbrMat(bodyColor, { roughness: isTech ? 0.28 : 0.42, metalness: isTech ? 0.3 : 0.04 });

        const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.72, depth), bodyMat);
        base.position.y = 0.52;
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.14, depth + 0.1), accentMat);
        trim.position.y = 0.9;
        group.add(trim);

        // Back panel (illuminated icy blue inside coolers, warm amber inside bakeries!)
        const backMat = isCooler
          ? pbrMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.25, roughness: 0.22 })
          : isTech
            ? pbrMat(0x0f172a, { emissive: 0x7c3aed, emissiveIntensity: 0.28, roughness: 0.25 })
            : bodyMat;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, depth), backMat);
        back.position.set(0, 1.24, 0);
        group.add(back);

        // Chrome shelf lip + upper shelf deck
        const shelfMid = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.09, depth - 0.1), bodyMat);
        shelfMid.position.y = 1.54;
        group.add(shelfMid);

        const chromeLip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.05, depth - 0.06), chromeMat);
        chromeLip.position.y = 1.54;
        group.add(chromeLip);

        // Canopy top fascia header
        const header = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.34, depth + 0.1), accentMat);
        header.position.y = 2.42;
        header.castShadow = true;
        group.add(header);

        // Glass side panels on chilled coolers & bakery glass cases!
        if (isCooler || isBakeryLike) {
          const sideGlass = pbrMat(0xe0f2fe, { transparent: true, opacity: 0.3, roughness: 0.08 });
          for (const sz of [-depth / 2 + 0.04, depth / 2 - 0.04]) {
            const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 1.35, 0.06), sideGlass);
            pane.position.set(0, 1.62, sz);
            group.add(pane);
          }
        }
      }

      // Color-coded floor loading mat right on the restock side so players see where to stand!
      const matOffsetX = dept.restockStandX - dept.shelfX;
      const matOffsetZ = dept.restockStandZ - dept.shelfZ;
      const standMat = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.6),
        new THREE.MeshBasicMaterial({
          color: dept.accentColor,
          transparent: true,
          opacity: 0.2,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      standMat.rotation.x = -Math.PI / 2;
      standMat.position.set(matOffsetX * 0.72, 0.018, matOffsetZ * 0.72);
      group.add(standMat);

      // Stock bar indicator on front side
      const barBg = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.13, 0.07),
        new THREE.MeshBasicMaterial({ color: 0x0f172a }),
      );
      barBg.position.set(0, 0.28, depth / 2 + 0.06);
      group.add(barBg);

      const stockBarFill = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.09, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x22c55e }),
      );
      stockBarFill.position.set(0, 0.28, depth / 2 + 0.07);
      group.add(stockBarFill);

      // Camera-facing crisp Floating Product Icon + Stock + Price Badge!
      const badgeTex = createShelfSignSpriteTexture(dept, dept.baseShelfCapacity, dept.baseShelfCapacity, dept.baseRetailPrice);
      const infoSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
      );
      infoSprite.position.set(0, isIsland ? 3.25 : 3.35, 0);
      infoSprite.scale.set(2.95, 1.16, 1);
      infoSprite.renderOrder = 22;
      group.add(infoSprite);

      // Visible oversized 3D product slots on shelf (up to 10 visible items)
      const productSlots: THREE.Object3D[] = [];
      for (let i = 0; i < 10; i++) {
        const mesh = createProductMesh(dept.id);
        const col = i % 5;
        const row = Math.floor(i / 5);
        if (isIsland) {
          mesh.position.set(row === 0 ? -0.52 : 0.52, 0.99, -0.95 + col * 0.48);
        } else {
          mesh.position.set(row === 0 ? 0.42 : -0.42, row === 0 ? 0.97 : 1.59, -1.12 + col * 0.56);
        }
        group.add(mesh);
        productSlots.push(mesh);
      }

      this.root.add(group);
      this.shelves.set(dept.id, {
        dept,
        group,
        productSlots,
        stockBarFill,
        infoSprite,
        lastBadgeKey: '',
        collider: {
          minX: dept.shelfX - width / 2 - 0.12,
          maxX: dept.shelfX + width / 2 + 0.12,
          minZ: dept.shelfZ - depth / 2 - 0.12,
          maxZ: dept.shelfZ + depth / 2 + 0.12,
        },
        unlocked: false,
      });

      // 2. Live Artisan Production Machine (Bakery Oven, Juice Press, Espresso Cafe!)
      if (dept.isArtisan && dept.inputDept && dept.machineX !== undefined && dept.machineZ !== undefined) {
        const stGroup = new THREE.Group();
        stGroup.position.set(dept.machineX, 0, dept.machineZ);

        let spinner: THREE.Group | undefined;
        let fireMesh: THREE.Mesh | undefined;
        if (dept.id === 'croissant') {
          const oven = createBakeryOven();
          stGroup.add(oven.group);
          fireMesh = oven.fireMesh;
        } else if (dept.id === 'smoothie') {
          const press = createJuicePress();
          stGroup.add(press.group);
          spinner = press.spinner;
        } else if (dept.id === 'donuts') {
          stGroup.add(createDonutStation());
        } else if (dept.id === 'pizza') {
          stGroup.add(createPizzaOvenStation());
        } else if (dept.id === 'sushi') {
          stGroup.add(createSushiBarStation());
        } else if (dept.id === 'burgers') {
          stGroup.add(createBurgerGrillStation());
        } else if (dept.id === 'gelato') {
          stGroup.add(createGelatoCartStation());
        } else {
          const cafe = createEspressoMachine();
          stGroup.add(cafe);
        }

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.38, 1.7, 28),
          new THREE.MeshBasicMaterial({
            color: dept.accentColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        stGroup.add(ring);

        const inputDef = getDepartmentDef(dept.inputDept);
        const stSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: createStationBadgeTexture(dept, 2, inputDef.shortLabel),
            transparent: true,
            depthTest: false,
          }),
        );
        stSprite.position.set(0, 4.15, 0);
        stSprite.scale.set(2.95, 1.1, 1);
        stSprite.renderOrder = 22;
        stGroup.add(stSprite);

        this.root.add(stGroup);

        this.stations.set(dept.id, {
          deptId: dept.id,
          zoneId: dept.zoneId,
          inputDept: dept.inputDept,
          machineX: dept.machineX,
          machineZ: dept.machineZ,
          loadMatX: dept.restockStandX,
          loadMatZ: dept.restockStandZ,
          group: stGroup,
          progressRing: ring,
          statusSprite: stSprite,
          lastRenderedQueue: -1,
          spinner,
          fireMesh,
          unlocked: false,
          inputQueue: 2,
          craftProgress: 0,
          craftDuration: 2.2,
        });
      }
    }
  }

  /**
   * Open-view North Warehouse Bays with slatted wooden pallets, open-top crates visibly packed
   * with 3D products, glowing pickup pads, and giant camera-facing icon + crate count badges!
   */
  private buildWarehouseBays(): void {
    const woodBump = createWoodBumpTexture(2, 2);
    for (const dept of DEPARTMENT_DEFS) {
      if (dept.isArtisan) continue;
      const group = new THREE.Group();
      group.position.set(dept.warehouseX, 0, dept.warehouseZ);

      // Wooden shipping pallet
      const pallet = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.16, 1.9),
        pbrMat(0xb45309, { roughness: 0.78, bumpMap: woodBump, bumpScale: 0.03 }),
      );
      pallet.position.y = 0.08;
      pallet.receiveShadow = true;
      group.add(pallet);

      // Color-coded illuminated floor pickup zone ring
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 2.25),
        new THREE.MeshBasicMaterial({
          color: dept.accentColor,
          transparent: true,
          opacity: 0.34,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.y = 0.018;
      group.add(stripe);

      // Stacked open-top wooden crates displaying recognizable 3D goods inside!
      const crateMeshes: THREE.Object3D[] = [];
      for (let i = 0; i < 6; i++) {
        const crate = createWarehouseCrate(dept.id, dept.accentColor);
        const col = i % 2;
        const level = Math.floor(i / 2);
        crate.position.set(col === 0 ? -0.52 : 0.52, 0.16 + level * 0.64, 0);
        group.add(crate);
        crateMeshes.push(crate);
      }

      // Bold camera-facing Warehouse Bay Icon + Stock Counter Badge!
      const countSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createWarehouseBayBadgeTexture(dept, 20),
          transparent: true,
          depthTest: false,
        }),
      );
      countSprite.position.set(0, 2.9, 0);
      countSprite.scale.set(2.95, 1.16, 1);
      countSprite.renderOrder = 23;
      group.add(countSprite);

      this.root.add(group);
      this.warehouseBays.set(dept.id, {
        dept,
        group,
        crateMeshes,
        countSprite,
        lastRenderedCount: -1,
      });
    }
  }

  private buildCheckouts(): void {
    const laneConfigs: { x: number; z: number; zoneId: MarketZoneId }[] = [
      { x: 8.2, z: 4.4, zoneId: 'checkout_1' },
      { x: 5.0, z: 4.4, zoneId: 'checkout_2' },
      { x: 1.8, z: 4.4, zoneId: 'checkout_3' },
      { x: -1.4, z: 4.4, zoneId: 'checkout_4' },
    ];

    const trimMat = this.remodelTrimMaterials[0];
    const beltMat = pbrMat(0x1e293b, { roughness: 0.72 });
    const counterMat = pbrMat(0xf8fafc, { roughness: 0.28, metalness: 0.06 });
    const chromeMat = pbrMat(0xcbd5e1, { roughness: 0.2, metalness: 0.85 });

    laneConfigs.forEach((cfg, index) => {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.96, 2.7), counterMat);
      body.position.y = 0.48;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 2.25), beltMat);
      belt.position.set(-0.18, 0.98, 0);
      group.add(belt);

      // Glowing red barcode scanner window inlaid in counter + active scanning laser fan!
      const laser = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.03, 0.22),
        pbrMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.2, roughness: 0.1 }),
      );
      laser.position.set(-0.18, 1.03, 0.35);
      group.add(laser);

      const laserBeam = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.72, 4, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff2e4c,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      laserBeam.position.set(-0.18, 1.38, 0.35);
      laserBeam.rotation.x = Math.PI;
      laserBeam.visible = false;
      group.add(laserBeam);

      const accent = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 2.76), trimMat);
      accent.position.y = 0.22;
      group.add(accent);

      const screenMat = pbrMat(0x0ea5e9, {
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.15,
      });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.09), screenMat);
      screen.position.set(0.3, 1.34, 0.35);
      screen.rotation.y = -0.35;
      group.add(screen);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.75, 10), chromeMat);
      pole.position.set(0.32, 1.72, -0.95);
      group.add(pole);

      const scannerLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.48, 0.48),
        pbrMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 0.75, roughness: 0.2 }),
      );
      scannerLight.position.set(0.32, 2.66, -0.95);
      group.add(scannerLight);

      const mat = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 1.35),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.38 }),
      );
      mat.rotation.x = -Math.PI / 2;
      mat.position.set(1.05, 0.02, 0.2);
      group.add(mat);

      const cashPileAnchor = new THREE.Group();
      cashPileAnchor.position.set(1.05, 0.02, 1.48);
      group.add(cashPileAnchor);

      const trayPadMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      });
      const trayPad = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.12), trayPadMat);
      trayPad.rotation.x = -Math.PI / 2;
      trayPad.position.set(1.05, 0.015, 1.48);
      group.add(trayPad);

      this.root.add(group);

      this.checkouts.push({
        index,
        zoneId: cfg.zoneId,
        group,
        counterX: cfg.x,
        counterZ: cfg.z,
        cashierStand: { x: cfg.x + 1.05, z: cfg.z + 0.2 },
        customerStand: { x: cfg.x - 1.05, z: cfg.z + 0.25 },
        queuePoints: [
          { x: cfg.x - 1.05, z: cfg.z + 0.25 },
          { x: cfg.x - 1.05, z: cfg.z - 0.95 },
          { x: cfg.x - 1.05, z: cfg.z - 2.15 },
          { x: cfg.x - 1.05, z: cfg.z - 3.35 },
        ],
        cashPilePos: { x: cfg.x + 1.05, z: cfg.z + 1.48 },
        cashPileAnchor,
        cashPileAmount: 0,
        cashBundleMeshes: [],
        scannerLight,
        laserBeam,
        laserFlashTimer: 0,
        screenMat,
        trayPadMat,
        unlocked: false,
      });
    });
  }

  private buildTrashBins(): void {
    const configs: {
      id: TrashBinStation['id'];
      x: number;
      z: number;
      rotY: number;
      parent: THREE.Object3D;
      unlocked: boolean;
    }[] = [
      // Main Hall Trash Bin: crisp & unmistakable near front-right hall concourse
      { id: 'main_hall', x: 3.8, z: 7.4, rotY: 0, parent: this.root, unlocked: true },
      // North Warehouse Trash Bin: right beside stock bays so mistaken crates dump in 1 second!
      { id: 'warehouse', x: 5.8, z: -11.4, rotY: 0, parent: this.root, unlocked: true },
      // Food Court Trash Bin: unlocks seamlessly with the West Food Court wing
      { id: 'food_court', x: -24.4, z: 6.4, rotY: 0.2, parent: this.wingGroups.foodcourt, unlocked: false },
    ];

    for (const cfg of configs) {
      const { group, lidPivot, ringMat } = createTrashBinModel();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.rotY;
      cfg.parent.add(group);
      this.trashBins.push({
        id: cfg.id,
        x: cfg.x,
        z: cfg.z,
        group,
        lidPivot,
        ringMat,
        lidAngle: 0,
        bounceTimer: 0,
        unlocked: cfg.unlocked,
      });
    }
  }

  private buildDriveThruWing(): void {
    const trimMat = this.remodelTrimMaterials[0];

    // L-Shaped Express Drive-Thru Road: South entry apron + East exit lane (100% clear of NE Galleria!)
    const entryRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, 25.0),
      pbrMat(0xffffff, { map: createAsphaltTexture(3, 10), roughness: 0.88 }),
    );
    entryRoad.rotation.x = -Math.PI / 2;
    entryRoad.position.set(16.6, -0.01, 10.2);
    entryRoad.receiveShadow = true;
    this.root.add(entryRoad);

    const exitRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(30.0, 7.6),
      pbrMat(0xffffff, { map: createAsphaltTexture(12, 3), roughness: 0.88 }),
    );
    exitRoad.rotation.x = -Math.PI / 2;
    exitRoad.position.set(30.6, -0.008, 1.6);
    exitRoad.receiveShadow = true;
    this.root.add(exitRoad);

    const curbMat = pbrMat(0xfacc15, { roughness: 0.5 });
    for (let z = 4.5; z <= 18.5; z += 4.5) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.0), curbMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(16.6, 0.015, z);
      this.root.add(dash);
    }
    for (let x = 22.0; x <= 38.0; x += 4.8) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.28), curbMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.015, 1.6);
      this.root.add(dash);
    }

    // Low cutaway East dividing wall with wide 3.8m Golden Galleria Archway at z = -7.0!
    const wallMat = pbrMat(0xffffff, { map: createWallPanelTexture(6, 1), roughness: 0.68 });
    const eastWallNorth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 7.5), wallMat);
    eastWallNorth.position.set(12.2, 0.46, -12.65);
    this.root.add(eastWallNorth);
    this.staticColliders.push({ minX: 11.95, maxX: 12.45, minZ: -16.4, maxZ: -8.9 });

    const eastWallMid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 4.7), wallMat);
    eastWallMid.position.set(12.2, 0.46, -2.75);
    this.root.add(eastWallMid);
    this.staticColliders.push({ minX: 11.95, maxX: 12.45, minZ: -5.1, maxZ: -0.4 });

    const eastWallSouth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 5.8), wallMat);
    eastWallSouth.position.set(12.2, 0.46, 6.4);
    this.root.add(eastWallSouth);
    this.staticColliders.push({ minX: 11.95, maxX: 12.45, minZ: -0.4, maxZ: 9.2 });

    const windowSill = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 3.8), trimMat);
    windowSill.position.set(12.2, 0.525, 1.6);
    this.driveThruGroup.add(windowSill);

    const windowCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 4.4), trimMat);
    windowCanopy.position.set(13.2, 3.25, 1.6);
    this.driveThruGroup.add(windowCanopy);

    // Express Drive-Thru Overhead Arch positioned cleanly at z = 7.4 (South approach!)
    const archMat = pbrMat(0x0f172a, { roughness: 0.35, metalness: 0.45 });
    for (const ax of [12.9, 20.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 4.4, 0.44), archMat);
      pillar.position.set(ax, 2.2, 7.4);
      this.driveThruGroup.add(pillar);
    }
    const archHeader = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.25, 0.55), trimMat);
    archHeader.position.set(16.65, 4.35, 7.4);
    this.driveThruGroup.add(archHeader);

    const archSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 1.05),
      new THREE.MeshBasicMaterial({
        map: createStoreSignTexture('DRIVE-THRU EXPRESS', 'FAST CAR PICKUP · 24/7', '#15803d', '#fde047'),
      }),
    );
    archSign.position.set(16.65, 4.35, 7.7);
    this.driveThruGroup.add(archSign);

    // Turbo Lane #2 glowing emerald topper on Drive-Thru Arch (drivethru_lane2)
    const turboStrip = new THREE.Mesh(
      new THREE.BoxGeometry(8.3, 0.42, 0.62),
      pbrMat(0x10b981, { emissive: 0x059669, emissiveIntensity: 1.0, roughness: 0.2 }),
    );
    turboStrip.position.set(16.65, 5.2, 7.4);
    this.driveThruTurboGroup.add(turboStrip);
    this.driveThruTurboGroup.visible = false;
    this.root.add(this.driveThruTurboGroup);

    const serviceMat = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.5),
      new THREE.MeshBasicMaterial({
        map: createBoothMatTexture('DRIVE-THRU', 'SERVE CARS HERE', '#10b981'),
      }),
    );
    serviceMat.rotation.x = -Math.PI / 2;
    serviceMat.position.set(this.driveThruServiceMat.x, 0.02, this.driveThruServiceMat.z);
    this.driveThruGroup.add(serviceMat);

    this.driveThruCashAnchor.position.set(this.driveThruCashPos.x, 0.02, this.driveThruCashPos.z);
    this.driveThruGroup.add(this.driveThruCashAnchor);

    const dtCashPad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.2),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.32 }),
    );
    dtCashPad.rotation.x = -Math.PI / 2;
    dtCashPad.position.set(this.driveThruCashPos.x, 0.015, this.driveThruCashPos.z);
    this.driveThruGroup.add(dtCashPad);
  }

  /**
   * Builds all 7 unlockable Passive Cash Tower Generators across the 8-Wing Mega-Mall!
   */
  private buildPassiveGenerators(): void {
    for (const def of PASSIVE_GENERATOR_DEFS) {
      const group = new THREE.Group();
      group.position.set(def.x, 0, def.z);

      if (def.id === 'claw_corner') {
        const cluster = createClawMachineCluster();
        cluster.rotation.y = Math.PI / 2;
        group.add(cluster);
      } else if (def.id === 'arcade_zone') {
        const arcadeColors = [0x7c3aed, 0xec4899, 0x06b6d4];
        for (let i = 0; i < 3; i++) {
          const cab = createArcadeCabinet(arcadeColors[i]);
          cab.position.set(-1.6, 0, (i - 1) * 1.45);
          cab.rotation.y = Math.PI / 2;
          group.add(cab);
        }
      } else if (def.id === 'vr_arena') {
        group.add(createVRArenaPod());
      } else if (def.id === 'ev_chargers') {
        group.add(createEVChargerHub());
      } else if (def.id === 'pet_spa') {
        group.add(createPetSpaBooth());
      } else if (def.id === 'valet_lot') {
        group.add(createValetBooth());
      } else if (def.id === 'cinema_lounge') {
        group.add(createCinemaLounge());
      } else if (def.id === 'cold_vault') {
        group.add(createBlastChillerUnit());
      } else if (def.id === 'tech_showcase') {
        group.add(createTechShowcaseDisplay());
      } else if (def.id === 'drone_hub') {
        group.add(createDroneDeliveryHub());
      }

      // Cash collection pad + anchor positioned at def.cashX / def.cashZ
      const cashOffsetX = def.cashX - def.x;
      const cashOffsetZ = def.cashZ - def.z;
      const cashPad = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.25),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.34 }),
      );
      cashPad.rotation.x = -Math.PI / 2;
      cashPad.position.set(cashOffsetX, 0.02, cashOffsetZ);
      group.add(cashPad);

      const cashAnchor = new THREE.Group();
      cashAnchor.position.set(cashOffsetX, 0.04, cashOffsetZ);
      group.add(cashAnchor);

      // Overhead crisp passive income banner
      const banner = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createAisleBannerTexture(def.shortLabel, `+$${def.basePayout} AUTO CASH`, def.accentHex),
          transparent: true,
          depthTest: false,
        }),
      );
      banner.position.set(0, 3.25, 0);
      banner.scale.set(2.5, 0.78, 1);
      banner.renderOrder = 21;
      group.add(banner);

      group.visible = false;
      this.root.add(group);
      this.generators.set(def.id, {
        def,
        group,
        cashAnchor,
        cashAmount: 0,
        cashMeshes: [],
        unlocked: false,
      });
    }
  }

  private buildRandomOfferPedestal(): void {
    this.randomOfferGroup.visible = false;

    const ringGeo = new THREE.RingGeometry(0.95, 1.32, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    this.randomOfferRing = new THREE.Mesh(ringGeo, ringMat);
    this.randomOfferRing.rotation.x = -Math.PI / 2;
    this.randomOfferRing.position.y = 0.04;
    this.randomOfferGroup.add(this.randomOfferRing);

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.42,
      }),
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.03;
    this.randomOfferGroup.add(innerDisc);

    // Floating stylized 3D gift / upgrade cube with ribbon & top star
    this.randomOfferOrb = new THREE.Group();
    this.randomOfferOrb.position.y = 0.95;

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.76, 0.76),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.28,
        metalness: 0.25,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
      }),
    );
    box.castShadow = true;
    this.randomOfferOrb.add(box);

    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      emissive: 0xfef08a,
      emissiveIntensity: 0.3,
    });
    const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.16), ribbonMat);
    const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.8), ribbonMat);
    this.randomOfferOrb.add(ribbonA, ribbonB);

    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.8,
        roughness: 0.15,
      }),
    );
    star.position.y = 0.62;
    this.randomOfferOrb.add(star);

    this.randomOfferGroup.add(this.randomOfferOrb);

    const labelTex = createPadTexture('FLASH OFFER', 'WALK TO CLAIM', 'FREE!', '#f59e0b', 0);
    const spriteMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    this.randomOfferLabelSprite = new THREE.Sprite(spriteMat);
    this.randomOfferLabelSprite.scale.set(2.8, 1.3, 1);
    this.randomOfferLabelSprite.position.set(0, 2.35, 0);
    this.randomOfferLabelSprite.renderOrder = 22;
    this.randomOfferGroup.add(this.randomOfferLabelSprite);

    this.root.add(this.randomOfferGroup);
  }

  public showRandomOffer(offer: RandomOfferState): void {
    this.randomOfferGroup.position.set(offer.x, 0, offer.z);
    const ringMat = this.randomOfferRing.material as THREE.MeshBasicMaterial;
    ringMat.color.set(offer.accentHex);

    const priceLine = offer.cost > 0 ? `$${offer.cost}` : 'FREE!';
    const newTex = createPadTexture(
      offer.title.toUpperCase().slice(0, 18),
      offer.badgeLabel,
      priceLine,
      offer.accentHex,
      0,
    );
    const spriteMat = this.randomOfferLabelSprite.material as THREE.SpriteMaterial;
    if (spriteMat.map) spriteMat.map.dispose();
    spriteMat.map = newTex;
    spriteMat.needsUpdate = true;

    this.randomOfferActive = true;
    this.randomOfferGroup.visible = true;
    this.triggerPopIn(this.randomOfferGroup);
  }

  public hideRandomOffer(): void {
    this.randomOfferActive = false;
    this.randomOfferGroup.visible = false;
  }

  private buildUnlockPads(): void {
    for (const def of UNLOCK_PADS) {
      const group = new THREE.Group();
      group.position.set(def.x, 0.03, def.z);

      const tex = createPadTexture(def.label, def.sublabel, `$${def.cost}`, def.accentHex, 0);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.65),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
      );
      plane.rotation.x = -Math.PI / 2;
      group.add(plane);

      this.root.add(group);
      this.unlockPads.set(def.id, {
        def,
        group,
        plane,
        lastPaidRendered: -1,
        visible: true,
      });
    }
  }

  public syncUnlockedZones(
    unlockedZones: MarketZoneId[],
    padProgress: Partial<Record<MarketZoneId, number>>,
  ): void {
    const unlockedSet = new Set(unlockedZones);

    // 1. Sync 7 Physically Expanding Adjacent Plot Wings + Pre-Unlock Construction Lots!
    const wingMap: { key: ExpandableWingKey; zone: MarketZoneId; barrierPrereq?: MarketZoneId }[] = [
      { key: 'bakery', zone: 'expand_bakery', barrierPrereq: 'dept_dairy' },
      { key: 'cafe', zone: 'expand_cafe', barrierPrereq: 'expand_bakery' },
      { key: 'coldstorage', zone: 'expand_coldstorage', barrierPrereq: 'expand_bakery' },
      { key: 'foodcourt', zone: 'expand_foodcourt', barrierPrereq: 'expand_coldstorage' },
      { key: 'garden', zone: 'expand_garden', barrierPrereq: 'expand_cafe' },
      { key: 'galleria', zone: 'expand_galleria', barrierPrereq: 'expand_foodcourt' },
      { key: 'electronics', zone: 'expand_electronics', barrierPrereq: 'expand_galleria' },
    ];
    for (const w of wingMap) {
      const isOpen = unlockedSet.has(w.zone);
      const grp = this.wingGroups[w.key];
      if (isOpen && !grp.visible) {
        grp.visible = true;
        this.triggerPopIn(grp);
      } else if (!isOpen) {
        grp.visible = false;
      }
      if (isOpen) this.expandedWings.add(w.key);
      else this.expandedWings.delete(w.key);

      const showBarrier = !isOpen && (!w.barrierPrereq || unlockedSet.has(w.barrierPrereq));
      this.wingBarriers[w.key].visible = showBarrier;
    }

    // 2. Sync Shelves, Artisan Stations & Warehouse Bays
    for (const shelf of this.shelves.values()) {
      const nowOpen = unlockedSet.has(shelf.dept.zoneId);
      if (nowOpen && !shelf.group.visible) {
        shelf.group.visible = true;
        this.triggerPopIn(shelf.group);
      } else if (!nowOpen) {
        shelf.group.visible = false;
      }
      shelf.unlocked = nowOpen;
    }

    for (const st of this.stations.values()) {
      const nowOpen = unlockedSet.has(st.zoneId);
      if (nowOpen && !st.group.visible) {
        st.group.visible = true;
        this.triggerPopIn(st.group);
      } else if (!nowOpen) {
        st.group.visible = false;
      }
      st.unlocked = nowOpen;
    }

    for (const bay of this.warehouseBays.values()) {
      const relevantUnlocked =
        unlockedSet.has(bay.dept.zoneId) ||
        (bay.dept.id === 'grocery' &&
          (unlockedSet.has('station_bakery') ||
            unlockedSet.has('station_juice') ||
            unlockedSet.has('station_donuts') ||
            unlockedSet.has('station_pizza') ||
            unlockedSet.has('station_sushi') ||
            unlockedSet.has('station_burgers'))) ||
        (bay.dept.id === 'beverages' &&
          (unlockedSet.has('station_cafe') || unlockedSet.has('station_gelato')));
      bay.group.visible = relevantUnlocked;
    }

    // 3. Sync 7 Passive Cash Tower Generators
    for (const gen of this.generators.values()) {
      const nowOpen = unlockedSet.has(gen.def.id);
      if (nowOpen && !gen.group.visible) {
        gen.group.visible = true;
        this.triggerPopIn(gen.group);
      } else if (!nowOpen) {
        gen.group.visible = false;
      }
      gen.unlocked = nowOpen;
    }

    // 4. Sync Infrastructure 3D Upgrades
    const loaderOpen = unlockedSet.has('warehouse_autoloader');
    if (loaderOpen && !this.warehouseLoaderGroup.visible) {
      this.warehouseLoaderGroup.visible = true;
      this.triggerPopIn(this.warehouseLoaderGroup);
    } else if (!loaderOpen) {
      this.warehouseLoaderGroup.visible = false;
    }

    const fountainVip = unlockedSet.has('plaza_fountain_vip');
    if (fountainVip && !this.fountainVipGroup.visible) {
      this.fountainVipGroup.visible = true;
      this.triggerPopIn(this.fountainVipGroup);
    } else if (!fountainVip) {
      this.fountainVipGroup.visible = false;
    }

    const driveThruOpen = unlockedSet.has('drive_thru');
    if (driveThruOpen && !this.driveThruGroup.visible) {
      this.driveThruGroup.visible = true;
      this.triggerPopIn(this.driveThruGroup);
    } else if (!driveThruOpen) {
      this.driveThruGroup.visible = false;
    }

    const servicesOpen = unlockedSet.has('dept_snacks');
    if (servicesOpen && !this.starterServicesGroup.visible) {
      this.starterServicesGroup.visible = true;
      this.triggerPopIn(this.starterServicesGroup);
    } else if (!servicesOpen) {
      this.starterServicesGroup.visible = false;
    }

    this.driveThruTurboGroup.visible = unlockedSet.has('drivethru_lane2');

    // 5. Sync Checkouts #1 - #4 (Checkout #1 now builds from zero!)
    for (const lane of this.checkouts) {
      const nowOpen = lane.zoneId === 'starter' || unlockedSet.has(lane.zoneId);
      if (nowOpen && !lane.group.visible) {
        lane.group.visible = true;
        this.triggerPopIn(lane.group);
      } else if (!nowOpen) {
        lane.group.visible = false;
      }
      lane.unlocked = nowOpen;
    }

    // Sync Food Court Trash Bin unlock status
    const fcBin = this.trashBins.find((b) => b.id === 'food_court');
    if (fcBin) {
      fcBin.unlocked = unlockedSet.has('expand_foodcourt');
    }

    // 6. Sync Unlock Pads
    for (const pad of this.unlockPads.values()) {
      const alreadyUnlocked = unlockedSet.has(pad.def.id);
      const prereqMet = !pad.def.prerequisite || unlockedSet.has(pad.def.prerequisite);
      pad.visible = !alreadyUnlocked && prereqMet;
      pad.group.visible = pad.visible;

      if (pad.visible) {
        const paid = Math.floor(padProgress[pad.def.id] ?? 0);
        if (paid !== pad.lastPaidRendered) {
          pad.lastPaidRendered = paid;
          const remaining = Math.max(0, Math.ceil(pad.def.cost - paid));
          const progress = Math.min(1, paid / Math.max(1, pad.def.cost));
          const mat = pad.plane.material as THREE.MeshBasicMaterial;
          mat.map?.dispose();
          mat.map = createPadTexture(
            pad.def.label,
            pad.def.sublabel,
            `$${remaining}`,
            pad.def.accentHex,
            progress,
          );
          mat.needsUpdate = true;
        }
      }
    }

    this.hasSyncedOnce = true;
  }

  public syncStockVisuals(
    shelfStock: Record<DepartmentId, number>,
    warehouseStock: Record<DepartmentId, number>,
    shelfCapUpgradeLevel: number,
    retailPrices?: Partial<Record<DepartmentId, number>>,
  ): void {
    for (const [deptId, shelf] of this.shelves) {
      const stock = shelfStock[deptId] ?? 0;
      const cap = getShelfCapacity(deptId, shelfCapUpgradeLevel);
      const price = retailPrices?.[deptId] ?? shelf.dept.baseRetailPrice;
      const ratio = Math.max(0, Math.min(1, stock / Math.max(1, cap)));
      const visibleSlots = Math.ceil(ratio * shelf.productSlots.length);

      shelf.productSlots.forEach((slot, i) => {
        slot.visible = i < visibleSlots;
      });

      shelf.stockBarFill.scale.x = Math.max(0.01, ratio);
      shelf.stockBarFill.position.x = -(1 - ratio) * 0.74;
      const barMat = shelf.stockBarFill.material as THREE.MeshBasicMaterial;
      barMat.color.setHex(ratio <= 0.15 ? 0xef4444 : ratio <= 0.4 ? 0xf59e0b : 0x22c55e);

      const badgeKey = `${stock}|${cap}|${price}`;
      if (badgeKey !== shelf.lastBadgeKey) {
        shelf.lastBadgeKey = badgeKey;
        const mat = shelf.infoSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = createShelfSignSpriteTexture(shelf.dept, stock, cap, price);
        mat.needsUpdate = true;
      }
    }

    for (const [deptId, bay] of this.warehouseBays) {
      const count = warehouseStock[deptId] ?? 0;
      const visibleCrates = Math.min(bay.crateMeshes.length, Math.ceil(count / 5));
      bay.crateMeshes.forEach((c, idx) => {
        c.visible = idx < visibleCrates;
      });

      if (count !== bay.lastRenderedCount) {
        bay.lastRenderedCount = count;
        const mat = bay.countSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = createWarehouseBayBadgeTexture(bay.dept, count);
        mat.needsUpdate = true;
      }
    }

    for (const st of this.stations.values()) {
      if (st.inputQueue !== st.lastRenderedQueue) {
        st.lastRenderedQueue = st.inputQueue;
        const dept = getDepartmentDef(st.deptId);
        const inputDef = getDepartmentDef(st.inputDept);
        const mat = st.statusSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = createStationBadgeTexture(dept, st.inputQueue, inputDef.shortLabel);
        mat.needsUpdate = true;
      }
    }
  }

  private syncCashTowerMeshes(
    anchor: THREE.Group,
    meshes: THREE.Object3D[],
    amount: number,
  ): void {
    const targetBundles = amount <= 0 ? 0 : Math.min(36, Math.max(1, Math.ceil(amount / 18)));
    while (meshes.length < targetBundles) {
      const stack = createCashStack();
      const idx = meshes.length;
      const col = idx % 3;
      const row = Math.floor(idx / 3) % 2;
      const tier = Math.floor(idx / 6);
      stack.position.set((col - 1) * 0.44, tier * 0.145, (row - 0.5) * 0.34);
      stack.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.07;
      anchor.add(stack);
      meshes.push(stack);
      if (this.hasSyncedOnce) {
        stack.scale.setScalar(0.08);
        this.popAnimations.push({ obj: stack, elapsed: 0, duration: 0.28 });
      }
    }
    while (meshes.length > targetBundles) {
      const removed = meshes.pop()!;
      anchor.remove(removed);
    }
  }

  public triggerCheckoutScanFlash(laneIndex: number): void {
    const lane = this.checkouts[laneIndex];
    if (!lane) return;
    lane.laserFlashTimer = 0.28;
    lane.laserBeam.visible = true;
  }

  public pulseTrashBin(binId: TrashBinStation['id']): void {
    const bin = this.trashBins.find((b) => b.id === binId);
    if (!bin) return;
    bin.bounceTimer = 0.28;
  }

  public addCashToCheckout(laneIndex: number, amount: number): void {
    const lane = this.checkouts[laneIndex];
    if (!lane) return;
    lane.cashPileAmount += amount;
    this.syncCashTowerMeshes(lane.cashPileAnchor, lane.cashBundleMeshes, lane.cashPileAmount);
  }

  public collectCheckoutCash(laneIndex: number): number {
    const lane = this.checkouts[laneIndex];
    if (!lane || lane.cashPileAmount <= 0) return 0;
    const collected = lane.cashPileAmount;
    lane.cashPileAmount = 0;
    this.syncCashTowerMeshes(lane.cashPileAnchor, lane.cashBundleMeshes, 0);
    return collected;
  }

  public addCashToDriveThru(amount: number): void {
    this.driveThruCashAmount += amount;
    this.syncCashTowerMeshes(
      this.driveThruCashAnchor,
      this.driveThruCashMeshes,
      this.driveThruCashAmount,
    );
  }

  public collectDriveThruCash(): number {
    if (this.driveThruCashAmount <= 0) return 0;
    const collected = this.driveThruCashAmount;
    this.driveThruCashAmount = 0;
    this.syncCashTowerMeshes(this.driveThruCashAnchor, this.driveThruCashMeshes, 0);
    return collected;
  }

  public addCashToGenerator(id: PassiveGeneratorId, amount: number): void {
    const gen = this.generators.get(id);
    if (!gen) return;
    gen.cashAmount += amount;
    this.syncCashTowerMeshes(gen.cashAnchor, gen.cashMeshes, gen.cashAmount);
  }

  public collectGeneratorCash(id: PassiveGeneratorId): number {
    const gen = this.generators.get(id);
    if (!gen || gen.cashAmount <= 0) return 0;
    const collected = gen.cashAmount;
    gen.cashAmount = 0;
    this.syncCashTowerMeshes(gen.cashAnchor, gen.cashMeshes, 0);
    return collected;
  }

  public spawnSpill(x: number, z: number): FloorSpill {
    const mesh = createSpillDecal();
    mesh.position.set(x, 0.01, z);
    this.root.add(mesh);
    const spill: FloorSpill = { id: this.nextSpillId++, x, z, mesh };
    this.spills.push(spill);
    return spill;
  }

  public removeSpill(id: number): boolean {
    const idx = this.spills.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    this.root.remove(this.spills[idx].mesh);
    this.spills.splice(idx, 1);
    return true;
  }

  public spawnLitter(x: number, z: number, variant?: LitterPropVariant): FloorLitter {
    const variants: LitterPropVariant[] = ['cup', 'wrapper', 'box'];
    const chosen = variant ?? variants[Math.floor(Math.random() * variants.length)];
    const mesh = createFloorLitterProp(chosen);
    mesh.position.set(x, 0.01, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.root.add(mesh);
    if (this.hasSyncedOnce) {
      mesh.scale.setScalar(0.1);
      this.popAnimations.push({ obj: mesh, elapsed: 0, duration: 0.28 });
    }
    const item: FloorLitter = {
      id: this.nextLitterId++,
      x,
      z,
      variant: chosen,
      mesh,
      stinkTimer: 0.8 + Math.random() * 1.4,
    };
    this.litterItems.push(item);
    return item;
  }

  public removeLitter(id: number): boolean {
    const idx = this.litterItems.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    this.root.remove(this.litterItems[idx].mesh);
    this.litterItems.splice(idx, 1);
    return true;
  }

  public spawnMysteryCrate(x: number, z: number): void {
    this.mysteryCrate.active = true;
    this.mysteryCrate.x = x;
    this.mysteryCrate.z = z;
    this.mysteryCrate.group.position.set(x, 0, z);
    this.mysteryCrate.group.visible = true;
  }

  public hideMysteryCrate(): void {
    this.mysteryCrate.active = false;
    this.mysteryCrate.group.visible = false;
  }

  public spawnDeliveryPallets(): void {
    this.clearDeliveryPallets();
    const spots: [number, number][] = [
      [-10.2, -14.4],
      [-7.4, -14.4],
      [-4.6, -14.4],
    ];
    for (const [x, z] of spots) {
      const group = createExpressDeliveryPallet();
      group.position.set(x, 0, z);
      this.root.add(group);
      this.deliveryPallets.push({ id: this.nextPalletId++, x, z, group });
    }
  }

  public collectDeliveryPallet(id: number): boolean {
    const idx = this.deliveryPallets.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.root.remove(this.deliveryPallets[idx].group);
    this.deliveryPallets.splice(idx, 1);
    return true;
  }

  public clearDeliveryPallets(): void {
    for (const p of this.deliveryPallets) {
      this.root.remove(p.group);
    }
    this.deliveryPallets.length = 0;
  }

  public getActiveColliders(): ColliderBox[] {
    const list = [...this.staticColliders];

    // Dynamic wing barriers: physically block un-expanded adjacent plots until bought!
    if (!this.expandedWings.has('bakery')) {
      list.push({ minX: -11.9, maxX: -11.2, minZ: -9.4, maxZ: 9.2 });
    }
    if (!this.expandedWings.has('coldstorage')) {
      list.push({ minX: -26.85, maxX: -26.25, minZ: -16.4, maxZ: -9.5 });
    } else {
      list.push({ minX: -36.95, maxX: -36.5, minZ: -16.4, maxZ: -9.5 });
    }
    if (!this.expandedWings.has('foodcourt')) {
      list.push({ minX: -22.8, maxX: -22.1, minZ: -9.4, maxZ: 9.2 });
    }
    if (!this.expandedWings.has('cafe')) {
      list.push({ minX: -7.2, maxX: -6.5, minZ: 9.3, maxZ: 19.6 });
    }
    if (!this.expandedWings.has('garden')) {
      list.push({ minX: -22.8, maxX: -22.1, minZ: 9.3, maxZ: 19.8 });
    }
    if (!this.expandedWings.has('galleria')) {
      list.push({ minX: 11.95, maxX: 12.55, minZ: -9.0, maxZ: -5.0 });
    } else {
      // Galleria outer south wall + split east wall around the z=-11.5..-7.9 Neon Electronics Archway
      list.push({ minX: 12.2, maxX: 27.8, minZ: -3.25, maxZ: -2.75 });
      list.push({ minX: 27.35, maxX: 27.85, minZ: -16.4, maxZ: -11.5 });
      list.push({ minX: 27.35, maxX: 27.85, minZ: -7.9, maxZ: -3.0 });
      if (!this.expandedWings.has('electronics')) {
        list.push({ minX: 27.35, maxX: 27.85, minZ: -11.5, maxZ: -7.9 });
      } else {
        // Electronics Wing outer south & far-east perimeter walls
        list.push({ minX: 27.6, maxX: 39.4, minZ: -3.25, maxZ: -2.75 });
        list.push({ minX: 38.95, maxX: 39.45, minZ: -16.4, maxZ: -3.0 });
      }
    }

    for (const shelf of this.shelves.values()) {
      if (shelf.unlocked) list.push(shelf.collider);
    }
    for (const st of this.stations.values()) {
      if (st.unlocked) {
        list.push({
          minX: st.machineX - 1.25,
          maxX: st.machineX + 1.25,
          minZ: st.machineZ - 1.25,
          maxZ: st.machineZ + 1.25,
        });
      }
    }
    for (const lane of this.checkouts) {
      if (lane.unlocked) {
        list.push({
          minX: lane.counterX - 0.65,
          maxX: lane.counterX + 0.65,
          minZ: lane.counterZ - 1.4,
          maxZ: lane.counterZ + 1.4,
        });
      }
    }
    return list;
  }

  public setActivePadId(padId: MarketZoneId | null): void {
    this.activePadId = padId;
  }

  public getActivePopCount(): number {
    return this.popAnimations.length;
  }

  public update(
    dt: number,
    anyoneNearDoor: boolean,
    playerPos?: { x: number; z: number },
    playerCarryMode: 'empty' | 'crates' | 'trash' = 'empty',
  ): { doorJustOpened: boolean } {
    this.elapsed += dt;

    // Cartoon elastic squash-and-stretch pop-in spring animations when unlocking wings, stations & generators!
    for (let i = this.popAnimations.length - 1; i >= 0; i--) {
      const anim = this.popAnimations[i];
      anim.elapsed += dt;
      const t = Math.min(1, anim.elapsed / Math.max(0.1, anim.duration));
      let sx = 1;
      let sy = 1;
      if (t < 0.42) {
        // Spring rocket upward: skinny & tall overshoot!
        const u = t / 0.42;
        const ease = 1 - Math.pow(1 - u, 3);
        sx = 0.05 + ease * 0.85;
        sy = 0.05 + ease * 1.19;
      } else if (t < 0.74) {
        // Bouncy comic squash wide & short!
        const u = (t - 0.42) / 0.32;
        const wave = Math.sin(u * Math.PI);
        sx = 0.9 + u * 0.1 + wave * 0.15;
        sy = 1.24 - u * 0.24 - wave * 0.14;
      } else {
        // Smooth elastic settle into 1.0
        const u = (t - 0.74) / 0.26;
        const settle = Math.sin(u * Math.PI) * 0.04;
        sx = 1 - settle;
        sy = 1 + settle;
      }
      anim.obj.scale.set(Math.max(0.05, sx), Math.max(0.05, sy), Math.max(0.05, sx));
      if (t >= 1) {
        anim.obj.scale.set(1, 1, 1);
        this.popAnimations.splice(i, 1);
      }
    }

    // Smooth framed auto-sliding entrance doors + live overhead sensor LED!
    const doorJustOpened = anyoneNearDoor && !this.doorWasOpen;
    this.doorWasOpen = anyoneNearDoor;
    const targetOpen = anyoneNearDoor ? 1 : 0;
    this.doorOpenAmount += (targetOpen - this.doorOpenAmount) * Math.min(1, dt * 8.5);
    this.slidingDoorLeft.position.x = -2.9 - this.doorOpenAmount * 1.45;
    this.slidingDoorRight.position.x = -0.7 + this.doorOpenAmount * 1.45;
    if (this.doorSensorMat) {
      const activeSensor = anyoneNearDoor || this.doorOpenAmount > 0.25;
      this.doorSensorMat.color.setHex(activeSensor ? 0x22c55e : 0xfbbf24);
      this.doorSensorMat.emissive.setHex(activeSensor ? 0x16a34a : 0xd97706);
      this.doorSensorMat.emissiveIntensity = activeSensor ? 1.55 : 0.65;
    }

    // Animate Trash Bin hinged spring lids, state-aware floor rings & dump squash bounce!
    for (const bin of this.trashBins) {
      if (!bin.unlocked) continue;
      const dist = playerPos ? Math.hypot(playerPos.x - bin.x, playerPos.z - bin.z) : 99;
      const near = dist < 2.25;
      const targetAngle =
        bin.bounceTimer > 0
          ? 1.32
          : near && playerCarryMode !== 'empty'
            ? 1.24
            : near
              ? 0.42
              : 0;
      bin.lidAngle += (targetAngle - bin.lidAngle) * Math.min(1, dt * 13);
      bin.lidPivot.rotation.x = -bin.lidAngle;

      if (bin.bounceTimer > 0) {
        bin.bounceTimer = Math.max(0, bin.bounceTimer - dt);
        const u = 1 - bin.bounceTimer / 0.28;
        const squash = Math.sin(u * Math.PI) * 0.16;
        bin.group.scale.set(1 + squash, 1 - squash * 0.85, 1 + squash);
      } else {
        bin.group.scale.set(1, 1, 1);
      }

      if (playerCarryMode === 'trash') {
        bin.ringMat.color.setHex(0x10b981);
        bin.ringMat.opacity = 0.65 + Math.sin(this.elapsed * 7) * 0.22;
      } else if (playerCarryMode === 'crates') {
        bin.ringMat.color.setHex(0xf59e0b);
        bin.ringMat.opacity = 0.52 + Math.sin(this.elapsed * 5.5) * 0.16;
      } else {
        bin.ringMat.color.setHex(0x94a3b8);
        bin.ringMat.opacity = near ? 0.5 : 0.28;
      }
    }

    // Animate Checkout red barcode laser scan fan & pulsing cash tray shimmer!
    for (const lane of this.checkouts) {
      if (!lane.unlocked) continue;
      if (lane.laserFlashTimer > 0) {
        lane.laserFlashTimer = Math.max(0, lane.laserFlashTimer - dt);
        const t = lane.laserFlashTimer / 0.28;
        lane.laserBeam.visible = lane.laserFlashTimer > 0;
        lane.laserBeam.rotation.y = Math.sin(this.elapsed * 32) * 0.55;
        lane.laserBeam.scale.set(0.85 + t * 0.35, 0.85 + t * 0.25, 0.85 + t * 0.35);
        lane.screenMat.emissive.setHex(0x22c55e);
        lane.screenMat.emissiveIntensity = 1.45;
      } else {
        lane.laserBeam.visible = false;
        lane.screenMat.emissive.setHex(0x0284c7);
        lane.screenMat.emissiveIntensity = 0.72;
      }

      if (lane.cashPileAmount > 0) {
        lane.trayPadMat.color.setHex(0x22c55e);
        lane.trayPadMat.opacity = 0.45 + Math.sin(this.elapsed * 6.5 + lane.index) * 0.24;
      } else {
        lane.trayPadMat.color.setHex(0x22c55e);
        lane.trayPadMat.opacity = 0.22;
      }
    }

    // Animate live Bakery Oven glow & Juice Press spinner
    for (const st of this.stations.values()) {
      if (!st.unlocked) continue;
      if (st.spinner) {
        st.spinner.rotation.y += dt * (st.inputQueue > 0 ? 4.8 : 1.1);
      }
      if (st.fireMesh) {
        const mat = st.fireMesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity =
          st.inputQueue > 0
            ? 1.3 + Math.sin(this.elapsed * 9) * 0.38
            : 0.5 + Math.sin(this.elapsed * 3) * 0.1;
      }
      const pulse = st.inputQueue > 0 ? 1 + Math.sin(this.elapsed * 7) * 0.08 : 1.0;
      st.progressRing.scale.setScalar(pulse);
    }

    // Robotic Forklift Auto-Loader gentle warehouse patrol animation
    if (this.warehouseLoaderGroup.visible) {
      this.warehouseLoaderGroup.position.x = -5.4 + Math.sin(this.elapsed * 0.85) * 6.4;
      this.warehouseLoaderGroup.rotation.y = Math.cos(this.elapsed * 0.85) >= 0 ? 0 : Math.PI;
    }

    // VIP Golden Fountain gentle crown spin
    if (this.fountainVipGroup.visible) {
      this.fountainVipGroup.rotation.y += dt * 1.25;
    }

    // Floating Mystery Booster Crate spin & bob
    if (this.mysteryCrate.active) {
      this.mysteryCrate.group.rotation.y += dt * 1.8;
      this.mysteryCrate.group.position.y = Math.sin(this.elapsed * 4.2) * 0.16;
    }

    // Glowing Express Delivery Pallets gentle bounce
    for (let i = 0; i < this.deliveryPallets.length; i++) {
      const p = this.deliveryPallets[i];
      p.group.position.y = Math.abs(Math.sin(this.elapsed * 4.5 + i)) * 0.14;
      p.group.rotation.y = Math.sin(this.elapsed * 2.2 + i) * 0.14;
    }

    // Tactile unlock pad pulse — snappy pressed bounce while paying cash!
    for (const pad of this.unlockPads.values()) {
      if (pad.visible) {
        if (this.activePadId === pad.def.id) {
          const bounce = 1.05 + Math.sin(this.elapsed * 18) * 0.035;
          pad.group.scale.set(bounce, 0.86, bounce);
        } else {
          const s = 1 + Math.sin(this.elapsed * 3.5 + pad.def.x) * 0.028;
          pad.group.scale.set(s, 1, s);
        }
      }
    }

    // Lobby 3D Lucky Prize Wheel slow enticing spin
    if (this.prizeWheelDisc) {
      this.prizeWheelDisc.rotation.z += dt * 0.9;
    }

    // Dynamic Random Offer Pedestal spin, bob & halo pulse
    if (this.randomOfferActive && this.randomOfferGroup.visible) {
      this.randomOfferOrb.rotation.y += dt * 2.1;
      this.randomOfferOrb.position.y = 0.95 + Math.sin(this.elapsed * 4.4) * 0.16;
      const ringPulse = 1 + Math.sin(this.elapsed * 5.2) * 0.08;
      this.randomOfferRing.scale.setScalar(ringPulse);
      this.randomOfferLabelSprite.position.y = 2.25 + Math.sin(this.elapsed * 3.8) * 0.08;
    }

    // Entrance Plaza Fountain shimmering water plume
    if (this.fountainJet) {
      this.fountainJet.scale.set(
        1 + Math.sin(this.elapsed * 5.2) * 0.09,
        1 + Math.cos(this.elapsed * 6.5) * 0.12,
        1 + Math.sin(this.elapsed * 5.2) * 0.09,
      );
    }

    void this.activeWorldId;
    return { doorJustOpened };
  }
}
