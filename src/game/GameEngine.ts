import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ActiveBooster,
  ActiveEventBanner,
  BoosterType,
  DepartmentHUDSnapshot,
  DepartmentId,
  GamePhase,
  HUDState,
  JoystickVisualState,
  MarketZoneId,
  MiniMapSnapshot,
  PassiveGeneratorId,
  PetId,
  PriceTier,
  QuestMetric,
  RandomOfferKind,
  RandomOfferState,
  RewardNotification,
  SaveState,
  SkinId,
  ThemeId,
  UpgradeKey,
  WingId,
  WorldId,
} from './types';
import { MarketWorld } from '../world/MarketWorld';
import { CharacterRig } from '../entities/CharacterRig';
import { PetRig } from '../entities/PetRig';
import { TutorialGuide3D } from '../entities/TutorialGuide3D';
import { ActionRing3D } from '../entities/ActionRing3D';
import { createCarriedTrashBagMesh, createProductMesh } from '../graphics/MarketPropsFactory';
import { CustomerCheckoutCallback, CustomerManager } from '../ai/CustomerAI';
import { DriveThruManager } from '../ai/DriveThruAI';
import { WorldEventsCallbacks, WorldEventsManager } from '../ai/WorldEventsAI';
import { EmployeeManager } from '../ai/EmployeeAI';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';
import {
  AdAvailability,
  computeEffectiveMute,
  isDefaultEmptySave,
  parseRawSaveJson,
  portalSDK,
  resolveSaveConflict,
} from '../systems/portalSDK';
import {
  PET_DEFS,
  SKIN_DEFS,
  THEME_DEFS,
  TUTORIAL_COMPLETE_STEP,
  TUTORIAL_REWARD_CASH,
  TUTORIAL_REWARD_XP,
  TUTORIAL_STEPS,
  claimDailyQuestChest,
  getPerkDef,
  getPetBuffs,
  getSkinDef,
  getThemeDef,
  getWorldDef,
  getWorldMultiplier,
  incrementQuestProgress,
} from '../systems/commercialContent';
import {
  applyRandomOfferClaim,
  generateRandomOffer,
  getRandomOfferCooldownSec,
} from '../systems/randomOffers';
import {
  DAY_LENGTH_SECONDS,
  DEPARTMENT_DEFS,
  EMPLOYEE_CATALOG,
  EXPANSION_PLOT_DEFS,
  PRICE_TIER_CONFIG,
  RUSH_HOUR_DURATION_SEC,
  RUSH_HOUR_INITIAL_DELAY_SEC,
  RUSH_HOUR_INTERVAL_SEC,
  SAVE_STORAGE_KEY,
  UNLOCK_PADS,
  UPGRADE_CONFIGS,
  WAREHOUSE_AUTO_REFILL_BASE_SEC,
  WING_EXPANSION_IDS,
  addExperience,
  applyWarehouseAutoRefill,
  calculateStoreRating,
  claimDueMilestones,
  computeDailyObjectives,
  computeInventoryAlerts,
  computeUnlockDrain,
  createInitialSaveState,
  getCheckoutSpeedMultiplier,
  getDepartmentByZoneId,
  getDepartmentDef,
  getDepartmentPlotMultiplier,
  getEffectivePriceMultiplier,
  getLitterCleanupTip,
  getMaxActiveLitter,
  getNextExpansionHint,
  getPlayerCarryCapacity,
  getPlayerSpeed,
  getRetailPrice,
  getShelfCapacity,
  getShelfStockStatus,
  getSpillCleanupTip,
  getStoreStageInfo,
  getUnitProfitMargin,
  getUpgradeCost,
  getWarehouseAutoRefillInterval,
  getWholesaleCrateCost,
  getXpForNextLevel,
  orderWholesaleCrate,
  purchaseExpansionPlot,
  reconcileSaveSnapshots,
  sanitizeSaveState,
  switchActiveWorld,
  unlockWorldLocation,
} from '../systems/marketEconomy';
import {
  ActiveMarketTrendState,
  INSPECTION_INTERVAL_SEC,
  QualityInspectionReport,
  evaluateQualityInspection,
  getEffectiveWholesaleCrateCost,
  pickNextMarketTrend,
} from '../systems/marketStrategy';
import {
  claimAchievement,
  evaluateAchievements,
  getCurrentObjective,
} from '../systems/progression';
import { resolveCircleAABB } from '../systems/navigation';

type HardwareTier = 'low' | 'medium' | 'high';

function detectHardwareTier(isSoftwareGl: boolean): HardwareTier {
  if (isSoftwareGl) return 'low';
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;
    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
    if (mem <= 4 || cores <= 4) return 'low';
    if (mem <= 8 || cores <= 6) return 'medium';
    return 'high';
  } catch {
    return 'medium';
  }
}

export interface GameEngineCallbacks {
  onHUDUpdate: (hud: HUDState) => void;
  onBoothTriggered?: (tab: 'upgrades' | 'staff') => void;
  onPrizeWheelTriggered?: () => void;
}

const WING_SPAWN_POINTS: Record<WingId, { x: number; z: number }> = {
  hall: { x: 0.4, z: 5.8 },
  bakery: { x: -13.2, z: 1.5 },
  coldstorage: { x: -29.2, z: -13.0 },
  foodcourt: { x: -26.0, z: 0.2 },
  drivethru: { x: 10.6, z: 1.6 },
  plaza: { x: -4.2, z: 13.6 },
  warehouse: { x: -6.2, z: -11.2 },
  galleria: { x: 14.4, z: -7.0 },
  electronics: { x: 30.4, z: -9.7 },
  garden: { x: -24.4, z: 13.8 },
};

const WING_REQUIRED_EXPANSION: Partial<
  Record<WingId, { zoneId: MarketZoneId; approachX: number; approachZ: number; label: string }>
> = {
  bakery: { zoneId: 'expand_bakery', approachX: -8.9, approachZ: 2.0, label: 'Bakery Wing' },
  coldstorage: {
    zoneId: 'expand_coldstorage',
    approachX: -24.2,
    approachZ: -13.0,
    label: 'Cold Storage Wing',
  },
  plaza: { zoneId: 'expand_cafe', approachX: -5.6, approachZ: 9.8, label: 'Cafe Patio' },
  foodcourt: { zoneId: 'expand_foodcourt', approachX: -19.6, approachZ: 2.0, label: 'Food Court' },
  garden: { zoneId: 'expand_garden', approachX: -19.6, approachZ: 13.8, label: 'Garden Plaza' },
  galleria: { zoneId: 'expand_galleria', approachX: 8.8, approachZ: -7.0, label: 'VIP Galleria' },
  electronics: {
    zoneId: 'expand_electronics',
    approachX: 24.8,
    approachZ: -9.7,
    label: 'Electronics Wing',
  },
};

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly isSoftwareGl: boolean;
  private readonly hardwareTier: HardwareTier;
  private readonly hudEmitInterval: number;

  private readonly world: MarketWorld;
  private readonly vfx: VFXManager;
  private readonly sound: SoundEngine;
  private readonly customers: CustomerManager;
  private readonly driveThru: DriveThruManager;
  private readonly events: WorldEventsManager;
  private readonly employees: EmployeeManager;
  private readonly playerRig: CharacterRig;
  private readonly petRig: PetRig;
  private readonly tutorialGuide: TutorialGuide3D;
  private readonly actionRing: ActionRing3D;
  private readonly playerRing: THREE.Mesh;

  private save: SaveState;
  private phase: GamePhase = 'title';
  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private adPaused = false;
  private adBusy = false;
  private tabHidden = false;
  private menuOpen = false;
  private cloudHydrated = false;
  private allowEmptyOverwrite = false;
  private lastSaveSyncStatus = 'pending';
  private unsubscribeMute: (() => void) | null = null;
  private unsubscribeAdsState: (() => void) | null = null;
  private unsubscribeReady: (() => void) | null = null;
  private activeMarketTrend: ActiveMarketTrendState | null = null;
  private inspectionTimer = INSPECTION_INTERVAL_SEC;
  private lastInspection: QualityInspectionReport | null = null;
  private processedRewardGrants = new Set<number>();
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private saveAccum = 0;
  private spillTimer = 18;
  private litterTimer = 11;
  private rushHourActiveSec = 0;
  private rushHourMaxSec = RUSH_HOUR_DURATION_SEC;
  private rushHourCooldownSec = RUSH_HOUR_INITIAL_DELAY_SEC;
  private steamAccum = 0;
  private pickupCooldown = 0;
  private restockCooldown = 0;
  private trashDumpCooldown = 0;
  private popupTextCooldown = 0;
  private padDrainJuiceCooldown = 0;
  private footstepAccum = 0;
  private windTrailAccum = 0;
  private prevMoveDirX = 0;
  private prevMoveDirZ = 0;
  private comboCount = 0;
  private comboDecayTimer = 0;
  private shakeIntensity = 0;

  // Endless Hyper-Casual Arcade Loop state
  private feverPct = 0;
  private feverActiveSec = 0;
  private dashStamina = 100;
  private dashActiveSec = 0;
  private ridingScooter = false;
  private generatorTimers = new Map<PassiveGeneratorId, number>();
  private warehouseRefillTimer = WAREHOUSE_AUTO_REFILL_BASE_SEC;
  private stockSyncAccum = 0;
  private stockVisualsDirty = true;

  // Dynamic My Perfect Hotel / Pizza Ready style Random Upgrade & Boost Offers
  private activeRandomOffer: RandomOfferState | null = null;
  private randomOfferCooldownSec = 14;
  private nextRandomOfferId = 1;
  private randomOfferWalkCooldown = 0;

  private playerCarry: DepartmentId[] = [];
  private playerTrashCarry = 0;
  private activeEvent: ActiveEventBanner | null = null;
  private activeBooster: ActiveBooster | null = null;
  private notification: RewardNotification | null = null;
  private notifTimer = 0;
  private notifCounter = 1;

  // Input state
  private keys = new Set<string>();
  private pointerId: number | null = null;
  private joystick: JoystickVisualState = {
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  };
  private joyDirX = 0;
  private joyDirZ = 0;
  private playerVelX = 0;
  private playerVelZ = 0;
  private camLookAheadX = 0;
  private camLookAheadZ = 0;
  private buildZoomTimer = 0;

  private titleAngle = 0;
  private readonly cameraTarget = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly smoothedCamTarget = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.save = this.loadSave();

    // Detect software WebGL (SwiftShader / llvmpipe) to pace loop safely without changing scene visuals
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    let rendererStr = '';
    if (probeGl) {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        rendererStr = String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      }
    }
    this.isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererStr);
    this.hardwareTier = detectHardwareTier(this.isSoftwareGl);
    this.hudEmitInterval =
      this.hardwareTier === 'low' ? 0.16 : this.hardwareTier === 'medium' ? 0.14 : 0.12;

    const maxPixelRatio =
      this.hardwareTier === 'low' ? 1 : this.hardwareTier === 'medium' ? 1.25 : 1.5;

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.hardwareTier !== 'low',
      powerPreference: this.hardwareTier === 'low' ? 'default' : 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type =
      this.hardwareTier === 'low'
        ? THREE.BasicShadowMap
        : this.hardwareTier === 'medium'
          ? THREE.PCFShadowMap
          : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    container.appendChild(this.renderer.domElement);

    // Stylized Toon Mega-Plaza Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcbe8ff);
    this.scene.fog = new THREE.Fog(0xcbe8ff, 50, 125);

    // RoomEnvironment IBL on all devices so surfaces stay rich & consistent everywhere
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 175);
    this.camera.position.set(16, 19.5, 25.5);
    this.camera.lookAt(-1.5, 1.2, 1.0);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x8fa88e, 0.78);
    this.scene.add(this.hemiLight);

    const shadowRes = this.hardwareTier === 'low' ? 512 : 1024;
    this.sunLight = new THREE.DirectionalLight(0xfff8dc, 1.25);
    this.sunLight.position.set(22, 34, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 85;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Subtle 3-point warm rim/backlight for stylized commercial silhouette separation
    const rimLight = new THREE.DirectionalLight(0xffe4b5, 0.42);
    rimLight.position.set(-24, 18, -26);
    rimLight.castShadow = false;
    this.scene.add(rimLight);

    this.sound = new SoundEngine();
    this.syncEffectiveAudioMute();
    this.sound.setMusicEnabled(this.save.musicEnabled);
    this.unsubscribeMute = portalSDK.onMuteChange(() => {
      this.syncEffectiveAudioMute();
      this.emitHUD();
    });
    this.unsubscribeAdsState = portalSDK.onAdsStateChange(() => {
      this.emitHUD();
    });
    this.unsubscribeReady = portalSDK.onReady(() => {
      if (this.disposed) return;
      this.syncEffectiveAudioMute();
      this.hydrateFromCloudSave();
      portalSDK.loadingStop();
      this.emitHUD();
    });
    void portalSDK.init().then(() => {
      if (this.disposed) return;
      this.syncEffectiveAudioMute();
      if (!this.cloudHydrated) {
        this.hydrateFromCloudSave();
      }
      portalSDK.loadingStop();
      this.emitHUD();
    });

    this.vfx = new VFXManager(this.scene);
    this.vfx.setQualityScale(
      this.hardwareTier === 'low' ? 0.55 : this.hardwareTier === 'medium' ? 0.8 : 1.0,
    );
    this.world = new MarketWorld(this.scene);
    this.customers = new CustomerManager(this.scene, this.world, this.vfx, this.sound);
    this.customers.setMaxCapacityCap(
      this.hardwareTier === 'low' ? 14 : this.hardwareTier === 'medium' ? 20 : 24,
    );
    this.driveThru = new DriveThruManager(this.scene, this.world, this.vfx, this.sound);
    this.events = new WorldEventsManager(this.scene, this.world, this.vfx, this.sound);
    this.employees = new EmployeeManager(this.scene, this.world, this.vfx, this.sound);

    // Expressive Store Manager avatar with equipped skin
    const skin = getSkinDef(this.save.equippedSkin);
    this.playerRig = new CharacterRig({
      shirtColor: skin.shirtColor,
      pantsColor: skin.pantsColor,
      hatColor: skin.hatColor,
      hatStyle: skin.hatStyle,
      scale: 1.06,
    });
    const startX = this.save.unlockedZones.length === 0 ? -3.8 : 2.2;
    const startZ = this.save.unlockedZones.length === 0 ? 5.2 : 5.2;
    this.playerRig.group.position.set(startX, 0, startZ);
    if (this.save.unlockedZones.includes('vehicle_scooter')) {
      this.ridingScooter = true;
      this.playerRig.setRidingScooter(true);
    }
    this.scene.add(this.playerRig.group);

    this.playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      }),
    );
    this.playerRing.rotation.x = -Math.PI / 2;
    this.playerRing.position.y = 0.035;
    this.playerRig.group.add(this.playerRing);

    // Animated 3D Companion Pet
    this.petRig = new PetRig();
    this.petRig.setPet(this.save.equippedPet);
    this.petRig.group.position.set(startX + 1.0, 0, startZ + 1.0);
    this.scene.add(this.petRig.group);

    // Live 3D Guided Onboarding Tutorial Arrow & Floor Chevrons
    this.tutorialGuide = new TutorialGuide3D(this.scene);
    this.tutorialGuide.setVisible(false);

    // Snappy 3D radial progress ring around the player's feet during interactions
    this.actionRing = new ActionRing3D();
    this.scene.add(this.actionRing.group);

    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.spawnActiveWorldTraffic();

    this.bindEvents();
    this.exposeDebugHooks();
    this.emitHUD();

    // Render hero frame immediately so the stylized 3D world is alive from frame 0!
    this.renderer.render(this.scene, this.camera);
    this.lastTimestamp = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.loop(performance.now());
      });
    } else {
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timerId = window.setTimeout(fn, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.timerId = window.setTimeout(fn, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
        gl.deleteSync(sync);
        this.timerId = window.setTimeout(fn, 80);
      } else {
        this.timerId = window.setTimeout(poll, 5);
      }
    };
    this.timerId = window.setTimeout(poll, 5);
  }

  private exposeDebugHooks(): void {
    (window as unknown as Record<string, unknown>).__SUPER_MART__ = {
      startGame: () => this.startGame(),
      goToWing: (wing: WingId) => this.goToWing(wing),
      warpToNextExpansion: () => this.warpToNextExpansion(),
      stepSimulation: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds / 0.05));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(dt);
        }
        this.renderer.render(this.scene, this.camera);
        this.emitHUD();
      },
      addCash: (amount: number) => {
        this.save.cash += amount;
        this.emitHUD();
      },
      unlockZone: (zoneId: MarketZoneId) => {
        if (!this.save.unlockedZones.includes(zoneId)) {
          this.save.unlockedZones.push(zoneId);
          this.syncWorldFromSave();
          this.emitHUD();
        }
      },
      buyExpansionPlot: (plotId: MarketZoneId) => this.buyExpansionPlot(plotId),
      buyUpgrade: (key: UpgradeKey) => this.buyUpgrade(key),
      travelToWorld: (worldId: WorldId) => this.travelToWorld(worldId),
      buyOrEquipSkin: (skinId: SkinId) => this.buyOrEquipSkin(skinId),
      buyOrEquipPet: (petId: PetId) => this.buyOrEquipPet(petId),
      buyOrEquipTheme: (themeId: ThemeId) => this.buyOrEquipTheme(themeId),
      skipTutorial: () => this.skipTutorial(),
      toggleScooter: () => this.toggleScooter(),
      triggerDash: () => this.triggerDash(),
      triggerRushHourNow: (durationSec?: number) => this.triggerRushHourNow(durationSec),
      spawnRandomOfferNow: (kind?: RandomOfferKind) => this.spawnRandomOfferNow(kind),
      claimRandomOffer: () => this.claimRandomOffer(),
      dismissRandomOffer: () => this.dismissRandomOffer(),
      spawnSpillNow: (x = 0.0, z = 4.2) => {
        this.world.spawnSpill(x, z);
        this.emitHUD();
      },
      playPlayerEmote: (
        emote: 'happy_hop' | 'victory_flip' | 'mop_spin' | 'startle_jump' | 'catch_pop',
      ) => {
        this.playerRig.playEmote(emote);
        this.renderer.render(this.scene, this.camera);
      },
      triggerShopperEmote: (kind: 'queue_hop' | 'mega_rage' | 'victory_spin') => {
        const res = this.customers.triggerDemoShopperEmote(kind);
        this.renderer.render(this.scene, this.camera);
        return res;
      },
      spawnLitterNow: (x = 1.6, z = 6.2, variant?: 'cup' | 'wrapper' | 'box') => {
        const item = this.world.spawnLitter(x, z, variant);
        this.renderer.render(this.scene, this.camera);
        return item.id;
      },
      givePlayerCrate: (deptId: DepartmentId = 'grocery', count = 2) => {
        this.playerTrashCarry = 0;
        for (let i = 0; i < count; i++) this.playerCarry.push(deptId);
        this.syncPlayerCarryVisuals();
        this.emitHUD();
        this.renderer.render(this.scene, this.camera);
      },
      setPlayerPos: (x: number, z: number) => {
        this.playerRig.group.position.set(x, 0, z);
        this.renderer.render(this.scene, this.camera);
      },
      triggerCheckoutScanDemo: (laneIndex = 0, cashAmount = 95) => {
        this.world.triggerCheckoutScanFlash(laneIndex);
        if (cashAmount > 0) this.world.addCashToCheckout(laneIndex, cashAmount);
        this.renderer.render(this.scene, this.camera);
      },
      triggerRewardedBoost: (kind: 'rush_2x' | 'mega_cash' = 'rush_2x') =>
        this.triggerRewardedBoost(kind),
      setSpotlightDepartment: (deptId: DepartmentId | null) => this.setSpotlightDepartment(deptId),
      setDepartmentPriceTier: (deptId: DepartmentId, tier: PriceTier) =>
        this.setDepartmentPriceTier(deptId, tier),
      buyWholesaleCrate: (deptId: DepartmentId) => this.buyWholesaleCrate(deptId),
      claimQuestById: (questId: string) => this.claimQuestById(questId),
      claimAchievementById: (achievementId: string) => this.claimAchievementById(achievementId),
      triggerInspectionNow: () => this.triggerInspectionNow(),
      rotateMarketTrendNow: () => this.rotateMarketTrendNow(),
      setMenuOpen: (open: boolean) => this.setMenuOpen(open),
      setMuted: (muted: boolean) => this.setMuted(muted),
      getPerfStats: () => ({
        hardwareTier: this.hardwareTier,
        isSoftwareGl: this.isSoftwareGl,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        activeCustomers: this.customers.customers.length,
        vfx: this.vfx.getActiveStats(),
      }),
      getState: () => ({
        phase: this.phase,
        cash: Math.floor(this.save.cash),
        level: this.save.level,
        starRating: calculateStoreRating(this.save),
        activeWorldId: this.save.activeWorldId,
        unlockedWorlds: [...this.save.unlockedWorlds],
        equippedSkin: this.save.equippedSkin,
        equippedPet: this.save.equippedPet,
        equippedTheme: this.save.equippedTheme,
        tutorialStep: this.save.tutorialStep,
        isOnboardingMode:
          this.save.tutorialStep < TUTORIAL_COMPLETE_STEP &&
          !this.save.unlockedZones.includes('dept_beverages'),
        storeStage: getStoreStageInfo(this.save.unlockedZones),
        claimedStageMilestones: [...(this.save.claimedStageMilestones ?? [1])],
        claimedStarMilestones: [...(this.save.claimedStarMilestones ?? [])],
        visiblePadIds: Array.from(this.world.unlockPads.values())
          .filter((p) => p.visible)
          .map((p) => p.def.id),
        unlockedZones: [...this.save.unlockedZones],
        warehouseStock: { ...this.save.warehouseStock },
        spillsActive: this.world.spills.length,
        spillsCleaned: this.save.spillsCleaned,
        litterActive: this.world.litterItems.length,
        trashCleaned: this.save.trashCleaned,
        carryingCount: this.playerCarry.length,
        carryingTrashCount: this.playerTrashCarry,
        trashBinsUnlocked: this.world.trashBins.filter((b) => b.unlocked).map((b) => b.id),
        checkoutCashPending: this.world.checkouts.reduce((s, c) => s + c.cashPileAmount, 0),
        activeCustomers: this.customers.customers.length,
        shopperEmotes: this.customers.getEmoteSummary(),
        maxCustomerCapacity: this.customers.getMaxCapacity(this.save, this.rushHourActiveSec > 0),
        driveThruQueue: this.driveThru.getWaitingQueueCount(),
        driveThruServed: this.save.driveThruServed,
        artisanCrafted: this.save.artisanCrafted,
        remodelLevel: this.save.upgrades.storeRemodel,
        booster: this.activeBooster?.type ?? null,
        rushHourActiveSec: Number(this.rushHourActiveSec.toFixed(1)),
        rushHourCooldownSec: Number(this.rushHourCooldownSec.toFixed(1)),
        currentPlayerSpeed: Number(this.getCurrentPlayerSpeed().toFixed(2)),
        playerEmote: this.playerRig.getActiveEmote(),
        playerMood: this.playerRig.getMoodPose(),
        sleepingStaffCount: Array.from(this.employees.employees.values()).filter((e) => e.isSleeping)
          .length,
        activePopCount: this.world.getActivePopCount(),
        ridingScooter: this.ridingScooter,
        arcadeCashPending: this.getTotalGeneratorCash(),
        expandedWingCount: WING_EXPANSION_IDS.filter((z) => this.save.unlockedZones.includes(z)).length,
        activeRandomOffer: this.activeRandomOffer ? { ...this.activeRandomOffer } : null,
        spotlightDept: this.save.spotlightDept,
        activeMarketTrend: this.activeMarketTrend ? { ...this.activeMarketTrend } : null,
        comboBundlesSold: this.save.comboBundlesSold,
        inspectionsPassed: this.save.inspectionsPassed,
        lastInspection: this.lastInspection ? { ...this.lastInspection } : null,
        portalState: {
          sdkInitialized: portalSDK.isInitialized(),
          initStatus: portalSDK.getInitStatus(),
          environment: portalSDK.getEnvironment(),
          launchMode: portalSDK.getLaunchMode(),
          insideCrazyGames: portalSDK.isInsideCrazyGames(),
          adsAvailability: portalSDK.getAdsAvailability(),
          adBusy: this.adBusy || portalSDK.isAdBusy(),
          platformMuted: portalSDK.isPlatformMuted(),
          userMuted: this.save.muted,
          effectiveMuted: computeEffectiveMute(
            this.save.muted || this.adPaused || this.tabHidden,
            portalSDK.isPlatformMuted(),
          ),
          adPaused: this.adPaused,
          tabHidden: this.tabHidden,
          menuOpen: this.menuOpen,
          cloudHydrated: this.cloudHydrated,
          lastSaveSyncStatus: this.lastSaveSyncStatus,
          lifecycleCounts: portalSDK.getLifecycleCounts(),
        },
        playerPos: {
          x: Number(this.playerRig.group.position.x.toFixed(2)),
          z: Number(this.playerRig.group.position.z.toFixed(2)),
        },
      }),
      movePlayerTo: (x: number, z: number) => {
        this.playerRig.group.position.set(x, 0, z);
        this.playerVelX = 0;
        this.playerVelZ = 0;
        this.renderer.render(this.scene, this.camera);
        this.emitHUD();
      },
    };
  }

  private spawnActiveWorldTraffic(): void {
    const storeOpen =
      this.save.unlockedZones.includes('dept_grocery') &&
      this.save.unlockedZones.includes('checkout_1');
    if (storeOpen) {
      this.customers.spawnInitialShoppers(this.save, 3);
      this.customers.spawnInstantCheckoutShopper(this.save);
    }
    if (this.save.unlockedZones.includes('drive_thru')) {
      this.driveThru.spawnInitialCars();
    }
  }

  private loadSave(): SaveState {
    const parsed = parseRawSaveJson(portalSDK.getLocalItem(SAVE_STORAGE_KEY));
    if (!parsed) return createInitialSaveState();
    return sanitizeSaveState(parsed);
  }

  private hydrateFromCloudSave(): void {
    if (!portalSDK.isInsideCrazyGames()) {
      this.cloudHydrated = true;
      this.lastSaveSyncStatus = 'standalone_local';
      return;
    }

    try {
      const cloudRead = portalSDK.getCloudOnlyItem(SAVE_STORAGE_KEY);
      if (!cloudRead.ok) {
        this.cloudHydrated = true;
        this.lastSaveSyncStatus = 'cloud_read_unavailable';
        return;
      }

      let cloudSave: SaveState | null = null;
      if (cloudRead.value) {
        const parsedCloud = parseRawSaveJson(cloudRead.value);
        if (parsedCloud) {
          cloudSave = sanitizeSaveState(parsedCloud);
        } else {
          this.lastSaveSyncStatus = 'cloud_corrupt_ignored';
        }
      }

      const resolution = resolveSaveConflict(this.save, cloudSave, true);
      this.lastSaveSyncStatus = resolution.reason;

      if (resolution.winner === 'cloud' && resolution.chosen) {
        const reconciled = reconcileSaveSnapshots(this.save, resolution.chosen, resolution.chosen);
        this.save = reconciled;
        const skin = getSkinDef(this.save.equippedSkin);
        this.playerRig.applySkin(skin.shirtColor, skin.pantsColor, skin.hatColor, skin.hatStyle);
        this.petRig.setPet(this.save.equippedPet);
        this.ridingScooter = this.save.unlockedZones.includes('vehicle_scooter');
        this.playerRig.setRidingScooter(this.ridingScooter);
        this.syncEffectiveAudioMute();
        this.sound.setMusicEnabled(this.save.musicEnabled);
        this.applyWorldVisuals();
        this.syncWorldFromSave();
        this.cloudHydrated = true;

        // Only write back to Cloud if reconciliation added account-level unlocks
        if (JSON.stringify(reconciled) !== JSON.stringify(resolution.chosen)) {
          this.persistSave();
        }
      } else {
        this.cloudHydrated = true;
        // Migrate non-empty local progress up to Cloud; NEVER push an untouched default empty save
        if (!isDefaultEmptySave(this.save)) {
          this.persistSave();
        }
      }
    } catch {
      this.cloudHydrated = true;
      this.lastSaveSyncStatus = 'cloud_hydrate_error';
    }
  }

  private persistSave(): void {
    try {
      const insideCrazyGames = portalSDK.isInsideCrazyGames();
      if (insideCrazyGames) {
        if (!this.cloudHydrated) return;
        if (!this.allowEmptyOverwrite && isDefaultEmptySave(this.save)) return;
      }
      this.save.updatedAtMs = Date.now();
      portalSDK.setAuthoritativeItem(SAVE_STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      // Incognito / storage quota safe
    }
  }

  private syncEffectiveAudioMute(): void {
    const effective = computeEffectiveMute(
      this.save.muted || this.adPaused || this.tabHidden,
      portalSDK.isPlatformMuted(),
    );
    this.sound.setMuted(effective);
  }

  private createAdHooks() {
    return {
      onAdRequested: () => {
        this.adBusy = true;
        this.clearMovementInput();
        this.emitHUD();
      },
      onAdStart: () => {
        this.adBusy = true;
        this.adPaused = true;
        this.clearMovementInput();
        this.syncEffectiveAudioMute();
        this.emitHUD();
      },
      onAdEnd: () => {
        this.adBusy = false;
        this.adPaused = false;
        this.syncEffectiveAudioMute();
        if (this.phase === 'playing') {
          portalSDK.gameplayStart();
        }
        this.emitHUD();
      },
    };
  }

  private isOnboardingActive(): boolean {
    return (
      this.save.tutorialStep < TUTORIAL_COMPLETE_STEP &&
      !this.save.unlockedZones.includes('dept_beverages')
    );
  }

  private applyWorldVisuals(): void {
    const def = getWorldDef(this.save.activeWorldId);
    this.scene.background = new THREE.Color(def.skyHex);
    this.scene.fog = new THREE.Fog(def.fogHex, 50, 125);
    this.sunLight.color.setHex(def.sunColorHex);
    this.sunLight.intensity = def.sunIntensity;
    this.hemiLight.color.setHex(def.hemiSkyHex);
    this.hemiLight.groundColor.setHex(def.hemiGroundHex);

    this.world.applyWorldBiome(this.save.activeWorldId);
    this.world.applyStoreTheme(this.save.equippedTheme, this.save.upgrades.storeRemodel ?? 0);
  }

  private computeRetailPriceMap(): Partial<Record<DepartmentId, number>> {
    const remodelLevel = this.save.upgrades.storeRemodel ?? 0;
    const extraMult = getEffectivePriceMultiplier(this.save);
    const prices: Partial<Record<DepartmentId, number>> = {};
    for (const def of DEPARTMENT_DEFS) {
      const plotMult = getDepartmentPlotMultiplier(this.save, def.id);
      prices[def.id] = getRetailPrice(
        def.id,
        this.save.priceTiers[def.id],
        this.save.level,
        false,
        remodelLevel,
        this.save.activeWorldId,
        extraMult * plotMult,
      );
    }
    return prices;
  }

  private getTotalGeneratorCash(): number {
    let total = 0;
    for (const gen of this.world.generators.values()) {
      total += gen.cashAmount;
    }
    return total;
  }

  private syncWorldFromSave(): void {
    this.world.syncUnlockedZones(this.save.unlockedZones, this.save.padProgress);
    this.world.syncStockVisuals(
      this.save.shelfStock,
      this.save.warehouseStock,
      this.save.upgrades.shelfCapacity,
      this.computeRetailPriceMap(),
    );
    this.stockVisualsDirty = false;
    this.world.applyStoreTheme(this.save.equippedTheme, this.save.upgrades.storeRemodel ?? 0);
    this.employees.syncHiredStaff(this.save);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private handleWindowBlur = (): void => {
    this.clearMovementInput();
  };

  private handleVisibilityChange = (): void => {
    const hidden = document.hidden;
    if (this.tabHidden === hidden) return;
    this.tabHidden = hidden;
    if (hidden) {
      this.clearMovementInput();
      this.syncEffectiveAudioMute();
    } else {
      this.lastTimestamp = performance.now();
      this.syncEffectiveAudioMute();
    }
    this.emitHUD();
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.adPaused || this.adBusy || this.tabHidden) return;
    this.keys.add(e.code);
    if (e.code === 'Escape' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
    } else if (
      this.phase === 'playing' &&
      (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')
    ) {
      e.preventDefault();
      this.triggerDash();
    } else if (this.phase === 'playing' && e.code === 'KeyE') {
      this.toggleScooter();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.adPaused || this.adBusy || this.tabHidden) return;
    if (this.pointerId !== null) return;
    this.sound.unlock();
    this.pointerId = e.pointerId;
    this.joystick = {
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: e.clientX,
      knobY: e.clientY,
    };
    this.joyDirX = 0;
    this.joyDirZ = 0;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId || !this.joystick.active) return;
    const dx = e.clientX - this.joystick.originX;
    const dy = e.clientY - this.joystick.originY;
    const maxR = 54;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 2 ? dx / dist : 0;
    const ny = dist > 2 ? dy / dist : 0;

    this.joystick.knobX = this.joystick.originX + nx * clamped;
    this.joystick.knobY = this.joystick.originY + ny * clamped;
    this.joyDirX = dist > 8 ? nx * (clamped / maxR) : 0;
    this.joyDirZ = dist > 8 ? ny * (clamped / maxR) : 0;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    this.pointerId = null;
    this.joystick.active = false;
    this.joyDirX = 0;
    this.joyDirZ = 0;
  };

  // ---------------- PUBLIC UI CONTROLS ----------------

  public startGame(): void {
    this.sound.unlock();
    this.sound.playClick();
    this.phase = 'playing';
    portalSDK.gameplayStart();
    this.emitHUD();
  }

  public togglePause(): void {
    if (this.adPaused || this.adBusy) return;
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearMovementInput();
      portalSDK.gameplayStop();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      if (!this.adPaused && !this.adBusy) {
        portalSDK.gameplayStart();
      }
    }
    this.emitHUD();
  }

  public setMenuOpen(open: boolean): void {
    if (this.menuOpen === open) return;
    this.menuOpen = open;
    if (open) {
      this.clearMovementInput();
    }
  }

  /**
   * Rewarded Ad Boost (CrazyGames SDK v3 rewarded video -> 2x Rush Speed & Bonus Cash).
   * STRICT COMPLIANCE: NEVER grants a reward unless SDK fires `adFinished` with a fresh grantId.
   * During Basic Launch (`adsDisabled`) or adblock, returns false cleanly with no unearned grant.
   */
  public async triggerRewardedBoost(kind: 'rush_2x' | 'mega_cash' = 'rush_2x'): Promise<boolean> {
    if (this.adPaused || this.adBusy || this.tabHidden) return false;
    const res = await portalSDK.requestRewardedAd(this.createAdHooks());
    if (res.outcome !== 'rewarded' || res.grantId === undefined) {
      if (res.outcome === 'disabled') {
        this.pushNotification(
          'Ads Unavailable',
          'Earn boosts via Rush Hour, Combo Bundles & Quality Inspections!',
          'teal',
        );
      } else if (res.errorCode === 'adblock') {
        this.pushNotification(
          'Ad Blocker Active',
          'Rewarded video unavailable with ad blocker enabled.',
          'amber',
        );
      } else if (res.errorCode === 'unfilled') {
        this.pushNotification(
          'No Ad Ready Yet',
          'Please try again in a moment for a rewarded boost.',
          'amber',
        );
      } else {
        this.pushNotification(
          'Boost Not Granted',
          'Watch the full rewarded ad to claim your boost.',
          'amber',
        );
      }
      this.emitHUD();
      return false;
    }

    if (this.processedRewardGrants.has(res.grantId)) {
      return false;
    }
    this.processedRewardGrants.add(res.grantId);

    const p = this.playerRig.group.position;
    if (kind === 'rush_2x') {
      const startedWave = this.triggerRushHourNow(26);
      if (!startedWave) {
        this.rushHourActiveSec = 26;
        this.rushHourMaxSec = 26;
        this.playerRig.setTurboAura(true);
      }
      this.activeBooster = {
        type: 'fever_2x',
        label: '2× RUSH BOOST',
        remainingSec: 26,
        maxSec: 26,
      };
      const bonus = Math.max(75, Math.round(75 + this.save.level * 30));
      this.save.cash += bonus;
      this.save.totalRevenue += bonus;
      this.sound.playBoosterPickup();
      portalSDK.happytime(0.9);
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 28);
      this.vfx.spawnFloatingText(p.x, 2.7, p.z, `2× RUSH +$${bonus}!`, '#f59e0b');
      this.pushNotification(
        'FREE 2× RUSH BOOST!',
        `2× Speed + 2× Sales for 26s and +$${bonus} bonus cash!`,
        'amber',
      );
    } else {
      const grant = Math.max(150, Math.round(150 + this.save.level * 55));
      this.save.cash += grant;
      this.save.totalRevenue += grant;
      this.sound.playLevelUp();
      portalSDK.happytime(0.85);
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 24);
      this.vfx.spawnFloatingText(p.x, 2.7, p.z, `+$${grant} BONUS!`, '#10b981');
      this.pushNotification('FREE CASH CRATE!', `+$${grant} added to your register!`, 'green');
    }

    this.persistSave();
    this.emitHUD();
    return true;
  }

  private clearMovementInput(): void {
    this.keys.clear();
    this.joystick.active = false;
    this.joyDirX = 0;
    this.joyDirZ = 0;
    this.pointerId = null;
  }

  public goToWing(wing: WingId): void {
    const req = WING_REQUIRED_EXPANSION[wing];
    if (req && !this.save.unlockedZones.includes(req.zoneId)) {
      // Never teleport the player behind a locked construction barrier — warp to its EXPAND pad instead!
      const pad = UNLOCK_PADS.find((p) => p.id === req.zoneId);
      const prereqUnlocked = !pad?.prerequisite || this.save.unlockedZones.includes(pad.prerequisite);
      if (pad && prereqUnlocked) {
        this.sound.playClick();
        this.playerRig.group.position.set(req.approachX, 0, req.approachZ);
        this.vfx.spawnBurst(req.approachX, 0.5, req.approachZ, 0xf59e0b, 10);
        this.pushNotification(
          `Unlock ${req.label}!`,
          `Step on the glowing $${pad.cost} gold EXPAND pad right ahead!`,
          'amber',
        );
        this.emitHUD();
        return;
      }
      // Prerequisite wing isn't open yet -> guide player to the next available expansion!
      this.warpToNextExpansion();
      return;
    }

    const target = WING_SPAWN_POINTS[wing];
    if (!target) return;
    this.sound.playClick();
    this.playerRig.group.position.set(target.x, 0, target.z);
    this.vfx.spawnBurst(target.x, 0.5, target.z, 0x10b981, 8);
    this.emitHUD();
  }

  public warpToNextExpansion(): void {
    const hint = getNextExpansionHint(this.save);
    if (!hint) return;
    this.sound.playClick();
    // Place manager just inside/beside the pad so they can immediately see and trigger it!
    const safeX = hint.x > 8 ? hint.x - 1.1 : hint.x < -20 ? hint.x + 1.1 : hint.x;
    const safeZ = hint.z < -10 ? hint.z + 1.1 : hint.z > 10 ? hint.z - 1.1 : hint.z + 0.9;
    this.playerRig.group.position.set(safeX, 0, safeZ);
    this.vfx.spawnBurst(hint.x, 0.6, hint.z, 0xf59e0b, 12);
    this.pushNotification(
      hint.affordable ? `Ready to Unlock: ${hint.label}!` : `Next Goal: ${hint.label}`,
      hint.affordable
        ? `Step onto the pad ($${hint.remainingCost}) to expand your mall!`
        : `Save $${hint.remainingCost} to unlock this expansion!`,
      hint.affordable ? 'green' : 'amber',
    );
    this.emitHUD();
  }

  public buyExpansionPlot(plotId: MarketZoneId): boolean {
    const plot = EXPANSION_PLOT_DEFS.find((p) => p.id === plotId);
    const result = purchaseExpansionPlot(this.save, plotId);
    if (!result.purchased || !plot) {
      const msg =
        result.reason === 'prerequisite_locked'
          ? 'Unlock the adjacent connecting plot first!'
          : result.reason === 'insufficient_cash'
            ? `Need $${result.cost} cash to expand ${plot?.name ?? 'this plot'}!`
            : result.reason === 'already_unlocked'
              ? `${plot?.name ?? 'This plot'} is already built!`
              : 'Unable to expand plot right now.';
      this.pushNotification('Plot Locked', msg, 'amber');
      this.emitHUD();
      return false;
    }

    const xpResult = addExperience(this.save.level, this.save.xp, 55);
    this.save.level = xpResult.level;
    this.save.xp = xpResult.xp;
    this.sound.playLevelUp();
    this.syncWorldFromSave();

    // Warp manager neatly into the newly transformed wing so they witness the new floor immediately!
    const spawn = WING_SPAWN_POINTS[plot.wing];
    if (spawn) {
      this.playerRig.group.position.set(spawn.x, 0, spawn.z);
      const accentNum = parseInt(plot.accentHex.replace('#', ''), 16) || 0xfbbf24;
      this.vfx.spawnUnlockCelebration(spawn.x, 0.6, spawn.z, accentNum);
      this.vfx.spawnFloatingText(
        spawn.x,
        2.8,
        spawn.z,
        `${plot.name.toUpperCase()} BUILT!`,
        plot.accentHex,
      );
    }

    this.pushNotification(
      `${plot.name} Expanded!`,
      `${plot.floorStyleName} built · ${plot.perkSummary}${xpResult.leveledUp ? ` · Level ${this.save.level}!` : ''}`,
      'green',
    );
    this.checkAndAwardMilestones();
    this.persistSave();
    this.emitHUD();
    return true;
  }

  /**
   * 1-Tap / Spacebar Turbo Dash with rechargeable stamina bar from Second 1!
   */
  public triggerDash(): boolean {
    if (this.phase !== 'playing' || this.adPaused || this.adBusy || this.tabHidden) return false;
    if (this.dashStamina < 35 || this.dashActiveSec > 0) return false;
    this.dashStamina = Math.max(0, this.dashStamina - 45);
    this.dashActiveSec = 0.85;
    this.sound.playPickup();
    const p = this.playerRig.group.position;
    this.vfx.spawnBurst(p.x, 0.4, p.z, 0x38bdf8, 12);
    this.vfx.spawnFloatingText(p.x, 2.3, p.z, 'DASH!', '#38bdf8');
    this.emitHUD();
    return true;
  }

  /**
   * Ride or park the Golden Electric Turbo Scooter (+50% Speed, +4 Carry Stack)!
   */
  public toggleScooter(): boolean {
    if (this.adPaused || this.adBusy || this.tabHidden) return false;
    if (!this.save.unlockedZones.includes('vehicle_scooter')) return false;
    this.ridingScooter = !this.ridingScooter;
    this.playerRig.setRidingScooter(this.ridingScooter);
    this.sound.playUpgrade();
    const p = this.playerRig.group.position;
    this.vfx.spawnBurst(p.x, 0.5, p.z, 0xf59e0b, 14);
    this.vfx.spawnFloatingText(
      p.x,
      2.4,
      p.z,
      this.ridingScooter ? 'SCOOTER ON!' : 'ON FOOT',
      '#f59e0b',
    );
    this.emitHUD();
    return true;
  }

  private checkAndAwardMilestones(): void {
    const res = claimDueMilestones(this.save);
    if (res.cashAwarded <= 0 || res.labels.length === 0) return;
    const p = this.playerRig.group.position;
    this.sound.playLevelUp();
    portalSDK.happytime();
    this.vfx.spawnConfettiBurst(p.x, 1.6, p.z, 32);
    this.vfx.spawnFloatingText(p.x, 2.9, p.z, `MILESTONE +$${res.cashAwarded}!`, '#fbbf24');
    this.pushNotification('STORE MILESTONE!', res.labels.join(' · '), 'amber');
    const stageNum = getStoreStageInfo(this.save.unlockedZones).stageNumber;
    if (stageNum >= 3) {
      void portalSDK.requestMidgameAd(
        this.isOnboardingActive(),
        this.rushHourActiveSec > 0,
        this.createAdHooks(),
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.save.muted = muted;
    this.syncEffectiveAudioMute();
    this.persistSave();
    this.emitHUD();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.save.musicEnabled = enabled;
    this.sound.setMusicEnabled(enabled);
    this.persistSave();
    this.emitHUD();
  }

  public skipTutorial(): void {
    if (this.save.tutorialStep >= TUTORIAL_COMPLETE_STEP) return;
    this.save.tutorialStep = TUTORIAL_COMPLETE_STEP;
    this.tutorialGuide.setVisible(false);
    this.sound.playClick();
    this.persistSave();
    this.emitHUD();
  }

  /**
   * Unlocks or switches between the 3 Commercial Store Locations (Biomes)!
   */
  public travelToWorld(worldId: WorldId): boolean {
    const alreadyOwned = this.save.unlockedWorlds.includes(worldId);
    const ok = alreadyOwned
      ? switchActiveWorld(this.save, worldId)
      : unlockWorldLocation(this.save, worldId);

    if (!ok) {
      this.sound.playError();
      return false;
    }

    // Reset transient entities cleanly for the new location
    this.playerCarry = [];
    this.playerRig.setCarriedVisuals([]);
    this.playerRig.group.position.set(2.2, 0, 5.2);
    this.customers.clearAll();
    this.driveThru.clearAll();
    this.events.clearAll();
    this.employees.clearAll();
    this.world.clearDeliveryPallets();
    for (const lane of this.world.checkouts) {
      this.world.collectCheckoutCash(lane.index);
    }
    this.world.collectDriveThruCash();
    for (const id of this.world.generators.keys()) {
      this.world.collectGeneratorCash(id);
    }
    this.generatorTimers.clear();
    for (const s of [...this.world.spills]) {
      this.world.removeSpill(s.id);
    }
    for (const l of [...this.world.litterItems]) {
      this.world.removeLitter(l.id);
    }
    this.playerTrashCarry = 0;
    this.syncPlayerCarryVisuals();

    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.spawnActiveWorldTraffic();

    const def = getWorldDef(worldId);
    this.sound.playLevelUp();
    this.vfx.spawnUnlockCelebration(2.2, 1.0, 5.2, def.trimHex);
    if (!alreadyOwned) portalSDK.happytime();
    this.pushNotification(
      alreadyOwned ? `Arrived: ${def.name}` : `NEW WORLD: ${def.name}!`,
      `${def.incomeMultiplier}x Store & Drive-Thru Earnings Active!`,
      'amber',
    );
    this.persistSave();
    this.renderer.render(this.scene, this.camera);
    this.emitHUD();
    void portalSDK.requestMidgameAd(
      this.isOnboardingActive(),
      this.rushHourActiveSec > 0,
      this.createAdHooks(),
    );
    return true;
  }

  /**
   * Buy or equip one of the 6 Manager Wardrobe Skins (swaps 3D outfit live)!
   */
  public buyOrEquipSkin(skinId: SkinId): boolean {
    const def = SKIN_DEFS.find((s) => s.id === skinId);
    if (!def) return false;
    const owned = this.save.ownedSkins.includes(skinId);
    if (!owned) {
      if (this.save.cash < def.cost) {
        this.sound.playError();
        return false;
      }
      this.save.cash -= def.cost;
      this.save.totalExpenses += def.cost;
      this.save.dailyExpenses += def.cost;
      this.save.ownedSkins.push(skinId);
      this.sound.playUnlock();
      portalSDK.happytime();
    } else {
      this.sound.playClick();
    }

    this.save.equippedSkin = skinId;
    this.playerRig.applySkin(def.shirtColor, def.pantsColor, def.hatColor, def.hatStyle);
    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 1.0, p.z, def.shirtColor);
    this.pushNotification(`Equipped: ${def.name}`, def.tagline, 'teal');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  /**
   * Buy or equip one of the 4 Animated 3D Companion Pets (spawns behind player live)!
   */
  public buyOrEquipPet(petId: PetId): boolean {
    if (petId === 'none') {
      this.save.equippedPet = 'none';
      this.petRig.setPet('none');
      this.sound.playClick();
      this.persistSave();
      this.emitHUD();
      return true;
    }
    const def = PET_DEFS.find((p) => p.id === petId);
    if (!def) return false;
    const owned = this.save.ownedPets.includes(petId);
    if (!owned) {
      if (this.save.cash < def.cost) {
        this.sound.playError();
        return false;
      }
      this.save.cash -= def.cost;
      this.save.totalExpenses += def.cost;
      this.save.dailyExpenses += def.cost;
      this.save.ownedPets.push(petId);
      this.sound.playLevelUp();
      portalSDK.happytime();
    } else {
      this.sound.playClick();
    }

    this.save.equippedPet = petId;
    this.petRig.setPet(petId);
    const p = this.playerRig.group.position;
    this.petRig.group.position.set(p.x + 1.0, 0, p.z + 1.0);
    this.vfx.spawnUnlockCelebration(p.x + 1.0, 0.7, p.z + 1.0, 0xfbbf24);
    this.pushNotification(`Pet Buddy: ${def.name}`, def.buffLabel, 'amber');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  /**
   * Buy or equip one of the 4 Store Architectural Themes!
   */
  public buyOrEquipTheme(themeId: ThemeId): boolean {
    const def = THEME_DEFS.find((t) => t.id === themeId);
    if (!def) return false;
    const owned = this.save.ownedThemes.includes(themeId);
    if (!owned) {
      if (this.save.cash < def.cost) {
        this.sound.playError();
        return false;
      }
      this.save.cash -= def.cost;
      this.save.totalExpenses += def.cost;
      this.save.dailyExpenses += def.cost;
      this.save.ownedThemes.push(themeId);
      this.sound.playUpgrade();
      portalSDK.happytime();
    } else {
      this.sound.playClick();
    }

    this.save.equippedTheme = themeId;
    this.world.applyStoreTheme(themeId, this.save.upgrades.storeRemodel ?? 0);
    const p = this.playerRig.group.position;
    this.vfx.spawnBurst(p.x, 1.0, p.z, def.trimColor, 14);
    this.pushNotification(`Theme: ${def.name}`, def.tagline, 'teal');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public claimQuestById(questId: string): boolean {
    const res = claimDailyQuestChest(this.save, questId);
    if (!res.claimed) return false;
    this.sound.playLevelUp();
    this.gainXp(res.xp);
    portalSDK.happytime();
    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 0.9, p.z, 0xfbbf24);
    this.pushNotification('Milestone Claimed!', `+$${res.cash} and +${res.xp} XP!`, 'amber');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    const cfg = UPGRADE_CONFIGS.find((u) => u.key === key);
    if (!cfg) return false;
    const cur = this.save.upgrades[key];
    if (cur >= cfg.maxLevel) return false;
    const cost = getUpgradeCost(key, cur);
    if (this.save.cash < cost) {
      this.sound.playError();
      return false;
    }

    this.save.cash -= cost;
    this.save.totalExpenses += cost;
    this.save.dailyExpenses += cost;
    this.save.upgrades[key] = cur + 1;

    this.sound.playUpgrade();
    this.gainXp(25);
    this.world.applyStoreTheme(this.save.equippedTheme, this.save.upgrades.storeRemodel ?? 0);
    this.world.syncStockVisuals(
      this.save.shelfStock,
      this.save.warehouseStock,
      this.save.upgrades.shelfCapacity,
      this.computeRetailPriceMap(),
    );

    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 0.6, p.z, key === 'storeRemodel' ? 0xf59e0b : 0x0f766e);
    if (key === 'storeRemodel') portalSDK.happytime();
    this.pushNotification(
      key === 'storeRemodel' ? 'FLAGSHIP REMODEL!' : `${cfg.label} Lv.${cur + 1}`,
      cfg.description,
      key === 'storeRemodel' ? 'amber' : 'teal',
    );
    this.checkAndAwardMilestones();
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public buyWholesaleCrate(deptId: DepartmentId): boolean {
    const def = getDepartmentDef(deptId);
    const targetDef = def.isArtisan && def.inputDept ? getDepartmentDef(def.inputDept) : def;
    const pricing = getEffectiveWholesaleCrateCost(targetDef.id, this.activeMarketTrend);
    const res = orderWholesaleCrate(this.save, deptId, pricing.cost);
    if (!res.purchased) {
      this.sound.playError();
      return false;
    }
    this.sound.playPickup();
    this.vfx.spawnBurst(targetDef.warehouseX, 1.0, targetDef.warehouseZ, targetDef.accentColor, 10);
    this.vfx.spawnFloatingText(
      targetDef.warehouseX,
      2.3,
      targetDef.warehouseZ,
      pricing.discountPct > 0
        ? `+${res.unitsAdded} FLASH (-${Math.round(pricing.discountPct * 100)}%)`
        : `+${res.unitsAdded} CRATE`,
      targetDef.accentHex,
    );
    this.world.syncStockVisuals(
      this.save.shelfStock,
      this.save.warehouseStock,
      this.save.upgrades.shelfCapacity,
      this.computeRetailPriceMap(),
    );
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public setDepartmentPriceTier(deptId: DepartmentId, tier: PriceTier): void {
    this.save.priceTiers[deptId] = tier;
    this.world.syncStockVisuals(
      this.save.shelfStock,
      this.save.warehouseStock,
      this.save.upgrades.shelfCapacity,
      this.computeRetailPriceMap(),
    );
    this.sound.playClick();
    this.persistSave();
    this.emitHUD();
  }

  public setSpotlightDepartment(deptId: DepartmentId | null): boolean {
    if (deptId !== null) {
      const def = getDepartmentDef(deptId);
      if (!this.save.unlockedZones.includes(def.zoneId)) return false;
      this.save.spotlightDept = this.save.spotlightDept === deptId ? null : deptId;
      if (this.save.spotlightDept) {
        this.sound.playUpgrade();
        this.vfx.spawnBurst(def.shelfX, 1.4, def.shelfZ, 0xfbbf24, 16);
        this.vfx.spawnFloatingText(def.shelfX, 2.7, def.shelfZ, 'SPOTLIGHT AISLE!', '#f59e0b');
        this.pushNotification(
          `Spotlight: ${def.name}`,
          'Shoppers flock here & grab extra impulse items — keep it stocked!',
          'amber',
        );
      } else {
        this.sound.playClick();
      }
    } else {
      this.save.spotlightDept = null;
      this.sound.playClick();
    }
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public rotateMarketTrendNow(): ActiveMarketTrendState | null {
    const next = pickNextMarketTrend(
      this.save.unlockedZones,
      this.activeMarketTrend?.id ?? null,
    );
    this.activeMarketTrend = next;
    this.customers.setActiveTrend(next);
    if (next) {
      this.pushNotification(`MARKET TREND: ${next.title}`, next.subtitle, 'teal');
    }
    this.emitHUD();
    return next ? { ...next } : null;
  }

  public triggerInspectionNow(): QualityInspectionReport {
    const report = evaluateQualityInspection(
      this.save,
      this.world.spills.length,
      this.world.litterItems.length,
    );
    this.lastInspection = report;
    this.inspectionTimer = INSPECTION_INTERVAL_SEC;

    if (report.cashBonus > 0) {
      this.save.cash += report.cashBonus;
      this.save.totalRevenue += report.cashBonus;
      this.save.dailyRevenue += report.cashBonus;
    }
    this.save.reputation = Math.max(0, Math.min(1000, this.save.reputation + report.reputationDelta));
    if (report.grade === 'A+' || report.grade === 'A') {
      this.save.inspectionsPassed += 1;
      this.sound.playLevelUp();
      const p = this.playerRig.group.position;
      this.vfx.spawnConfettiBurst(p.x, 1.6, p.z, report.grade === 'A+' ? 26 : 14);
      this.vfx.spawnFloatingText(
        p.x,
        2.9,
        p.z,
        `INSPECTION ${report.grade}! +$${report.cashBonus}`,
        '#10b981',
      );
      if (report.grade === 'A+') {
        portalSDK.happytime(0.8);
      }
    } else if (report.grade === 'C') {
      this.sound.playError();
    } else {
      this.sound.playPickup();
    }

    this.pushNotification(
      `Quality Inspection: Grade ${report.grade} (${report.score}/100)`,
      report.summary,
      report.grade === 'A+' || report.grade === 'A'
        ? 'green'
        : report.grade === 'B'
          ? 'amber'
          : 'red',
    );
    this.persistSave();
    this.emitHUD();
    return { ...report };
  }

  public hireEmployeeFromOffice(zoneId: MarketZoneId): boolean {
    if (this.save.unlockedZones.includes(zoneId)) return false;
    const emp = EMPLOYEE_CATALOG.find((e) => e.zoneId === zoneId);
    if (!emp) return false;
    if (this.save.cash < emp.cost) {
      this.sound.playError();
      return false;
    }
    this.save.cash -= emp.cost;
    this.save.totalExpenses += emp.cost;
    this.save.dailyExpenses += emp.cost;
    this.completeZoneUnlock(zoneId);
    return true;
  }

  public claimAchievementById(achievementId: string): boolean {
    const res = claimAchievement(this.save, achievementId);
    if (!res.claimed) return false;
    this.sound.playLevelUp();
    this.gainXp(res.xp);
    portalSDK.happytime();
    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 0.8, p.z, 0xf59e0b);
    this.pushNotification('Milestone Claimed!', `+$${res.cash} and +${res.xp} XP`, 'amber');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public resetStoreProgress(): void {
    this.save = createInitialSaveState();
    this.playerCarry = [];
    this.playerRig.setCarriedVisuals([]);
    const skin = getSkinDef(this.save.equippedSkin);
    this.playerRig.applySkin(skin.shirtColor, skin.pantsColor, skin.hatColor, skin.hatStyle);
    this.petRig.setPet('none');
    this.playerRig.group.position.set(2.2, 0, 5.2);
    this.customers.clearAll();
    this.driveThru.clearAll();
    this.events.clearAll();
    this.employees.clearAll();
    this.world.clearDeliveryPallets();
    for (const lane of this.world.checkouts) {
      this.world.collectCheckoutCash(lane.index);
    }
    this.world.collectDriveThruCash();
    for (const id of this.world.generators.keys()) {
      this.world.collectGeneratorCash(id);
    }
    this.generatorTimers.clear();
    this.warehouseRefillTimer = WAREHOUSE_AUTO_REFILL_BASE_SEC;
    for (const s of [...this.world.spills]) {
      this.world.removeSpill(s.id);
    }
    for (const l of [...this.world.litterItems]) {
      this.world.removeLitter(l.id);
    }
    this.playerTrashCarry = 0;
    this.syncPlayerCarryVisuals();
    this.world.hideMysteryCrate();
    this.world.hideRandomOffer();
    this.activeEvent = null;
    this.activeBooster = null;
    this.activeRandomOffer = null;
    this.activeMarketTrend = null;
    this.customers.setActiveTrend(null);
    this.inspectionTimer = INSPECTION_INTERVAL_SEC;
    this.lastInspection = null;
    this.processedRewardGrants.clear();
    this.randomOfferCooldownSec = 14;
    this.rushHourActiveSec = 0;
    this.rushHourMaxSec = RUSH_HOUR_DURATION_SEC;
    this.rushHourCooldownSec = RUSH_HOUR_INITIAL_DELAY_SEC;
    this.spillTimer = 18;
    this.litterTimer = 11;
    this.comboCount = 0;
    this.feverPct = 0;
    this.feverActiveSec = 0;
    this.dashStamina = 100;
    this.dashActiveSec = 0;
    this.ridingScooter = false;
    this.playerRig.setRidingScooter(false);
    this.playerRig.setTurboAura(false);

    this.playerRig.group.position.set(-3.8, 0, 5.2);
    this.petRig.group.position.set(-2.8, 0, 6.2);
    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.spawnActiveWorldTraffic();
    portalSDK.removeAuthoritativeItem(SAVE_STORAGE_KEY);
    this.allowEmptyOverwrite = true;
    this.persistSave();
    this.allowEmptyOverwrite = false;
    this.phase = 'playing';
    portalSDK.gameplayStart();
    this.emitHUD();
  }

  // ---------------- MAIN LOOP ----------------

  private loop(now: number): void {
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (this.adPaused || this.tabHidden) {
      this.scheduleNextTick();
      return;
    }

    if (this.phase === 'title') {
      this.titleAngle += dt * 0.14;
      this.camera.position.set(
        Math.sin(this.titleAngle) * 26 - 1.5,
        17.5,
        Math.cos(this.titleAngle) * 24 + 5.5,
      );
      this.camera.lookAt(-1.5, 1.5, 1.0);
      this.tutorialGuide.setVisible(false);
      this.world.update(dt, true);
      this.driveThru.update(dt, this.save);
      this.vfx.update(dt);
    } else if (this.phase === 'playing') {
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private stepSimulation(dt: number): void {
    if (this.adPaused) return;
    this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
    this.restockCooldown = Math.max(0, this.restockCooldown - dt);
    this.popupTextCooldown = Math.max(0, this.popupTextCooldown - dt);
    this.padDrainJuiceCooldown = Math.max(0, this.padDrainJuiceCooldown - dt);
    this.randomOfferWalkCooldown = Math.max(0, this.randomOfferWalkCooldown - dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);

    // Rechargeable Turbo Dash stamina
    if (this.dashActiveSec > 0) {
      this.dashActiveSec = Math.max(0, this.dashActiveSec - dt);
    } else {
      this.dashStamina = Math.min(100, this.dashStamina + dt * 24);
    }

    // Rush Hour 2x movement speed & shopper wave countdown
    if (this.rushHourActiveSec > 0) {
      this.rushHourActiveSec = Math.max(0, this.rushHourActiveSec - dt);
      if (this.rushHourActiveSec <= 0) {
        if (this.activeBooster?.type !== 'turbo_speed') {
          this.playerRig.setTurboAura(false);
        }
        if (this.activeEvent?.type === 'rush_hour') {
          this.activeEvent = null;
        }
      }
    }

    // Passive Cash Tower Attractions
    const worldMult = getWorldMultiplier(this.save.activeWorldId);
    for (const gen of this.world.generators.values()) {
      if (!gen.unlocked) continue;
      const curTimer = (this.generatorTimers.get(gen.def.id) ?? gen.def.intervalSec) - dt;
      if (curTimer <= 0) {
        this.generatorTimers.set(gen.def.id, gen.def.intervalSec);
        const payout = Math.round(gen.def.basePayout * worldMult);
        this.world.addCashToGenerator(gen.def.id, payout);
        this.vfx.spawnCashSparkle(gen.def.cashX, 0.8, gen.def.cashZ);
      } else {
        this.generatorTimers.set(gen.def.id, curTimer);
      }
    }

    // Automatic Free Warehouse Refill Timer (zero manual crate menus!)
    const hasAnyRawDept = DEPARTMENT_DEFS.some(
      (d) => !d.isArtisan && this.save.unlockedZones.includes(d.zoneId),
    );
    if (hasAnyRawDept) {
      const refillInterval = getWarehouseAutoRefillInterval(this.save);
      this.warehouseRefillTimer -= dt;
      if (this.warehouseRefillTimer <= 0) {
        this.warehouseRefillTimer = refillInterval;
        const refilledIds = applyWarehouseAutoRefill(this.save);
        if (refilledIds.length > 0) {
          this.stockVisualsDirty = true;
          const firstDef = getDepartmentDef(refilledIds[0]);
          this.vfx.spawnBurst(firstDef.warehouseX, 1.0, firstDef.warehouseZ, 0x10b981, 6);
        }
      }
    }

    const isGrandOpened =
      this.save.unlockedZones.includes('dept_beverages') ||
      this.save.tutorialStep >= TUTORIAL_COMPLETE_STEP;

    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.comboCount = 0;
    }

    if (this.notifTimer > 0) {
      this.notifTimer -= dt;
      if (this.notifTimer <= 0) this.notification = null;
    }

    if (this.activeEvent) {
      this.activeEvent.remainingSec -= dt;
      if (this.activeEvent.remainingSec <= 0) {
        this.activeEvent = null;
      }
    }

    if (this.activeBooster) {
      this.activeBooster.remainingSec -= dt;
      if (this.activeBooster.remainingSec <= 0) {
        this.activeBooster = null;
        if (this.rushHourActiveSec <= 0) {
          this.playerRig.setTurboAura(false);
        }
      }
    }

    // Pure 3-Event Endless Hyper-Casual Loop (post-opening):
    // 1. Periodic Rush Hour (2x speed & customer surge)
    // 2. Dynamic Random Upgrade & Free Boost Offers
    // 3. Floor Spills to mop for instant cash tips
    if (isGrandOpened) {
      // Live Neighborhood Market Trend rotation & Quality Inspection cycle
      if (!this.activeMarketTrend) {
        this.activeMarketTrend = pickNextMarketTrend(this.save.unlockedZones, null);
        this.customers.setActiveTrend(this.activeMarketTrend);
      } else {
        this.activeMarketTrend.remainingSec -= dt;
        if (this.activeMarketTrend.remainingSec <= 0) {
          this.rotateMarketTrendNow();
        }
      }

      this.inspectionTimer -= dt;
      if (this.inspectionTimer <= 0) {
        this.triggerInspectionNow();
      }

      if (this.rushHourActiveSec <= 0) {
        this.rushHourCooldownSec -= dt;
        if (this.rushHourCooldownSec <= 0) {
          this.triggerRushHourNow();
        }
      }

      if (this.activeRandomOffer) {
        this.activeRandomOffer.remainingSec -= dt;
        if (this.activeRandomOffer.remainingSec <= 0) {
          this.activeRandomOffer = null;
          this.world.hideRandomOffer();
          this.randomOfferCooldownSec = getRandomOfferCooldownSec();
        }
      } else {
        this.randomOfferCooldownSec -= dt;
        if (this.randomOfferCooldownSec <= 0) {
          this.spawnRandomOfferNow();
        }
      }

      this.spillTimer -= dt;
      if (this.spillTimer <= 0 && this.world.spills.length < 2) {
        const spots = [
          { x: -2.6, z: 3.4 },
          { x: 2.8, z: -0.6 },
          { x: -3.2, z: -4.2 },
          { x: 0.4, z: 4.8 },
        ];
        const spot = spots[Math.floor(Math.random() * spots.length)];
        this.world.spawnSpill(spot.x, spot.z);
        this.spillTimer = 24;
      }

      // Shopper litter spawning (cups, wrappers, snack boxes) scaled by unlocked store wings!
      const maxLitter = getMaxActiveLitter(this.save.unlockedZones);
      this.litterTimer -= dt;
      if (this.litterTimer <= 0 && this.world.litterItems.length < maxLitter) {
        const litterSpots: { x: number; z: number }[] = [
          { x: -1.6, z: 5.8 },
          { x: 1.9, z: 3.4 },
          { x: -4.2, z: 2.4 },
          { x: 4.2, z: 1.6 },
          { x: -0.8, z: -2.4 },
          { x: 2.6, z: 5.6 },
        ];
        if (this.save.unlockedZones.includes('expand_foodcourt')) {
          litterSpots.push({ x: -26.8, z: 4.2 }, { x: -29.2, z: 1.4 });
        }
        const spot = litterSpots[Math.floor(Math.random() * litterSpots.length)];
        const tooClose = this.world.litterItems.some(
          (l) => Math.hypot(l.x - spot.x, l.z - spot.z) < 1.35,
        );
        if (!tooClose) {
          this.world.spawnLitter(
            spot.x + (Math.random() - 0.5) * 0.7,
            spot.z + (Math.random() - 0.5) * 0.7,
          );
        }
        this.litterTimer = this.rushHourActiveSec > 0 ? 8.5 : 13.5;
      }
    }

    // Playful tiny stink wisps rising off floor litter
    for (const litter of this.world.litterItems) {
      litter.stinkTimer -= dt;
      if (litter.stinkTimer <= 0) {
        litter.stinkTimer = 1.4 + Math.random() * 1.1;
        this.vfx.spawnStinkWisp(litter.x, litter.z);
      }
    }

    const totalMess = this.world.spills.length + this.world.litterItems.length * 0.45;
    if (totalMess > 0) {
      this.save.cleanliness = Math.max(58, this.save.cleanliness - dt * 0.22 * totalMess);
    } else {
      this.save.cleanliness = Math.min(100, this.save.cleanliness + dt * 0.65);
    }

    const fever2x = this.activeBooster?.type === 'fever_2x';
    const hasTurbo = this.activeBooster?.type === 'turbo_speed';
    const isRushHour = this.rushHourActiveSec > 0;

    this.updatePlayerMovement(dt, hasTurbo, isRushHour);
    this.petRig.update(dt, this.playerRig.group.position, this.playerRig.group.rotation.y);
    this.updateTutorialArrow(dt);
    this.updateArtisanStations(dt);
    this.updatePlayerInteractions(dt, fever2x);

    const checkoutCallbacks = this.getCheckoutCallbacks();
    const eventCallbacks = this.getEventCallbacks();

    this.customers.update(dt, this.save, isRushHour, fever2x, checkoutCallbacks);
    this.driveThru.update(dt, this.save, isRushHour);

    const p = this.playerRig.group.position;
    this.employees.update(
      dt,
      this.save,
      this.customers,
      this.driveThru,
      this.events,
      fever2x,
      checkoutCallbacks,
      eventCallbacks,
      (collected, x, z) => {
        this.save.cash += collected;
        this.vfx.spawnCashSparkle(x, 0.8, z);
        this.vfx.spawnFloatingText(x, 2.0, z, `+$${collected}`, '#22c55e');
      },
      (rev) => this.recordDriveThruSale(rev),
      () => {
        this.save.spillsCleaned += 1;
        this.save.cleanliness = Math.min(100, this.save.cleanliness + 14);
        this.gainXp(10);
      },
      p,
    );

    const playerNearDoor = Math.hypot(p.x - -1.8, p.z - 9.2) < 3.1;
    const carryMode: 'empty' | 'crates' | 'trash' =
      this.playerTrashCarry > 0 ? 'trash' : this.playerCarry.length > 0 ? 'crates' : 'empty';
    const worldUpdate = this.world.update(
      dt,
      playerNearDoor || this.customers.isAnyoneNearDoor(),
      p,
      carryMode,
    );
    if (worldUpdate.doorJustOpened) {
      this.sound.playDoorChime();
    }
    this.stockSyncAccum += dt;
    if (this.stockVisualsDirty || this.stockSyncAccum >= 0.25) {
      this.stockVisualsDirty = false;
      this.stockSyncAccum = 0;
      this.world.syncStockVisuals(
        this.save.shelfStock,
        this.save.warehouseStock,
        this.save.upgrades.shelfCapacity,
        this.computeRetailPriceMap(),
      );
    }
    this.vfx.update(dt);

    // Smooth frame-rate-independent damped follow camera + movement look-ahead + celebratory build zoom pulse!
    if (this.buildZoomTimer > 0) {
      this.buildZoomTimer = Math.max(0, this.buildZoomTimer - dt);
    }
    const buildZoomAmount =
      this.buildZoomTimer > 0 ? Math.sin((this.buildZoomTimer / 1.0) * Math.PI) * 2.1 : 0;

    const targetFov =
      isRushHour || hasTurbo || this.dashActiveSec > 0 || this.ridingScooter
        ? 47
        : 44;
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    const targetLookX = Math.max(-2.0, Math.min(2.0, this.playerVelX * 0.22));
    const targetLookZ = Math.max(-2.0, Math.min(2.0, this.playerVelZ * 0.22));
    const lookAlpha = 1 - Math.exp(-5.0 * dt);
    this.camLookAheadX += (targetLookX - this.camLookAheadX) * lookAlpha;
    this.camLookAheadZ += (targetLookZ - this.camLookAheadZ) * lookAlpha;

    this.desiredCamPos.set(
      p.x + 1.8 + this.camLookAheadX * 0.75,
      15.2 + buildZoomAmount,
      p.z + 15.8 + this.camLookAheadZ * 0.75 + buildZoomAmount * 0.85,
    );
    const camPosAlpha = 1 - Math.exp(-6.8 * dt);
    this.camera.position.lerp(this.desiredCamPos, camPosAlpha);

    const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 0.7 : 0;
    this.cameraTarget.set(
      p.x + this.camLookAheadX * 0.55 + shakeX,
      0.9 + shakeY,
      p.z - 1.0 + this.camLookAheadZ * 0.55,
    );
    if (this.smoothedCamTarget.lengthSq() < 0.001) {
      this.smoothedCamTarget.copy(this.cameraTarget);
    } else {
      this.smoothedCamTarget.lerp(this.cameraTarget, 1 - Math.exp(-10.5 * dt));
    }
    this.camera.lookAt(this.smoothedCamTarget);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= this.hudEmitInterval) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }

    this.saveAccum += dt;
    if (this.saveAccum >= 3.0) {
      this.saveAccum = 0;
      this.persistSave();
    }
  }

  private updateTutorialArrow(dt: number): void {
    const step = this.save.tutorialStep;
    if (step >= TUTORIAL_COMPLETE_STEP) {
      this.tutorialGuide.setVisible(false);
      return;
    }
    const def = TUTORIAL_STEPS[step];
    if (!def) {
      this.tutorialGuide.setVisible(false);
      return;
    }
    this.tutorialGuide.setVisible(true);
    let tx = def.targetX;
    let tz = def.targetZ;
    // On Step 6/6, point directly to Checkout #1's green cash stack first if cash is waiting!
    if (step === 5 && (this.world.checkouts[0]?.cashPileAmount ?? 0) > 0) {
      tx = this.world.checkouts[0].cashPilePos.x;
      tz = this.world.checkouts[0].cashPilePos.z;
    }
    const p = this.playerRig.group.position;
    this.tutorialGuide.update(dt, p.x, p.z, tx, tz);
  }

  private advanceTutorialIf(expectedStep: number): void {
    if (this.save.tutorialStep !== expectedStep) return;
    this.save.tutorialStep += 1;
    this.sound.playPickup();

    if (this.save.tutorialStep >= TUTORIAL_COMPLETE_STEP) {
      this.tutorialGuide.setVisible(false);
      this.save.cash += TUTORIAL_REWARD_CASH;
      this.gainXp(TUTORIAL_REWARD_XP);
      portalSDK.happytime();
      const p = this.playerRig.group.position;
      this.vfx.spawnUnlockCelebration(p.x, 1.0, p.z, 0xfbbf24);
      this.vfx.spawnConfettiBurst(p.x, 1.8, p.z, 36);
      this.pushNotification(
        'GRAND OPENING COMPLETE!',
        `+$${TUTORIAL_REWARD_CASH} Bonus Chest & 7 Adjacent Mega-Mall Plots Unlocked!`,
        'amber',
      );
    } else {
      const next = TUTORIAL_STEPS[this.save.tutorialStep];
      if (next) {
        this.pushNotification('Great Job!', next.title, 'teal');
      }
    }
    this.persistSave();
  }

  private trackQuest(metric: QuestMetric, delta: number): void {
    const newlyReady = incrementQuestProgress(this.save, metric, delta);
    if (newlyReady) {
      this.sound.playUnlock();
      this.pushNotification('Quest Chest Ready!', 'Tap CLAIM CHEST on your HUD for bonus Cash & XP!', 'amber');
    }
  }

  private getCheckoutCallbacks(): CustomerCheckoutCallback {
    return {
      onSaleCompleted: (_lane, revenue, items, isVip, satDelta, comboBundleName) => {
        this.save.totalRevenue += revenue;
        this.save.dailyRevenue += revenue;
        this.save.customersServed += 1;
        this.save.dailyCustomersServed += 1;
        this.save.itemsSold += items.length;
        this.save.dailyItemsSold += items.length;
        if (comboBundleName) {
          this.save.comboBundlesSold += 1;
        }
        if (isVip) {
          this.save.vipServed += 1;
          const lane = this.world.checkouts[_lane];
          if (lane) this.vfx.spawnConfettiBurst(lane.counterX, 1.5, lane.counterZ, 18);
        }
        for (const deptId of items) {
          this.save.deptUnitsSold[deptId] = (this.save.deptUnitsSold[deptId] ?? 0) + 1;
        }
        this.save.satisfaction = Math.min(100, Math.max(40, this.save.satisfaction + satDelta));
        this.save.reputation = Math.min(1000, this.save.reputation + (isVip ? 16 : comboBundleName ? 9 : 5));
        this.trackQuest('itemsSold', items.length);
        this.gainXp(isVip ? 28 : 10 + items.length * 2 + (comboBundleName ? 6 : 0));
        this.advanceTutorialIf(4);
      },
      onCustomerLeftUnhappy: () => {
        this.save.satisfaction = Math.max(40, this.save.satisfaction - 2.2);
      },
      onSpillChance: (x, z) => {
        if (this.world.spills.length < 2) {
          this.world.spawnSpill(x, z);
        }
      },
    };
  }

  private getEventCallbacks(): WorldEventsCallbacks {
    return {
      onThiefSpawned: () => {
        this.activeEvent = {
          type: 'shoplifter',
          title: 'SHOPLIFTER SPOTTED!',
          subtitle: 'Run into the masked bandit to tackle for a Security Bounty!',
          remainingSec: 18,
          maxSec: 18,
        };
      },
      onThiefTackled: (bounty) => {
        this.save.cash += bounty;
        this.save.totalRevenue += bounty;
        this.save.dailyRevenue += bounty;
        this.save.thievesCaught += 1;
        this.shakeIntensity = 0.55;
        this.gainXp(35);
        portalSDK.happytime();
        if (this.activeEvent?.type === 'shoplifter') this.activeEvent = null;
        this.pushNotification('Shoplifter Tackled!', `+$${bounty} Security Bounty!`, 'amber');
      },
      onThiefEscaped: () => {
        if (this.activeEvent?.type === 'shoplifter') this.activeEvent = null;
        this.pushNotification('Shoplifter Escaped!', 'Hire Security Guard to auto-tackle!', 'red');
      },
      onVipLimoArrived: () => {
        this.customers.spawnVipAtRedCarpet(this.save);
        this.activeEvent = {
          type: 'vip_limo',
          title: 'VIP LIMO ARRIVAL!',
          subtitle: '3x Spend VIP guest entering on the Red Carpet!',
          remainingSec: 12,
          maxSec: 12,
        };
      },
    };
  }

  private recordDriveThruSale(revenue: number): void {
    this.save.totalRevenue += revenue;
    this.save.dailyRevenue += revenue;
    this.save.driveThruServed += 1;
    this.save.dailyCustomersServed += 1;
    this.save.itemsSold += 2;
    this.save.dailyItemsSold += 2;
    this.save.reputation = Math.min(1000, this.save.reputation + 8);
    this.gainXp(18);
    this.advanceTutorialIf(4);
  }

  public triggerRushHourNow(durationSec = RUSH_HOUR_DURATION_SEC): boolean {
    const storeOpen =
      this.save.unlockedZones.includes('dept_grocery') &&
      this.save.unlockedZones.includes('checkout_1');
    if (!storeOpen) return false;

    this.rushHourActiveSec = durationSec;
    this.rushHourMaxSec = durationSec;
    this.rushHourCooldownSec = RUSH_HOUR_INTERVAL_SEC;
    this.playerRig.setTurboAura(true);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);

    if (!this.events.activeThief && this.activeEvent?.type !== 'delivery_rush') {
      this.activeEvent = {
        type: 'rush_hour',
        title: 'RUSH HOUR! 2x SPEED',
        subtitle: '2x move speed & huge shopper wave incoming!',
        remainingSec: durationSec,
        maxSec: durationSec,
      };
    }

    this.customers.spawnRushWave(this.save, 3);
    this.sound.playUnlock();
    this.playerRig.playEmote('happy_hop', 0.44);
    const p = this.playerRig.group.position;
    this.vfx.spawnConfettiBurst(p.x, 1.4, p.z, 22);
    this.vfx.spawnFloatingText(p.x, 2.7, p.z, 'RUSH HOUR! 2x SPEED!', '#f97316');
    this.pushNotification('RUSH HOUR!', '2x movement speed & massive customer rush!', 'amber');
    this.emitHUD();
    return true;
  }

  public getCurrentPlayerSpeed(): number {
    const hasTurbo = this.feverActiveSec > 0 || this.activeBooster?.type === 'turbo_speed';
    const isRushHour = this.rushHourActiveSec > 0;
    const petSpeed = getPetBuffs(this.save.equippedPet).speedMult;
    const perkSpeed = getPerkDef(this.save.activeDailyPerk)?.speedMult ?? 1.0;
    return getPlayerSpeed(
      this.save.upgrades.playerSpeed,
      hasTurbo,
      petSpeed * perkSpeed,
      this.ridingScooter,
      this.dashActiveSec > 0,
      isRushHour,
    );
  }

  private updatePlayerMovement(dt: number, hasTurbo: boolean, isRushHour = false): void {
    let vx = 0;
    let vz = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) vz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) vz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) vx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) vx += 1;

    if (this.joystick.active) {
      vx += this.joyDirX;
      vz += this.joyDirZ;
    }

    const len = Math.hypot(vx, vz);
    const petSpeed = getPetBuffs(this.save.equippedPet).speedMult;
    const perkSpeed = getPerkDef(this.save.activeDailyPerk)?.speedMult ?? 1.0;
    const maxSpeed = getPlayerSpeed(
      this.save.upgrades.playerSpeed,
      hasTurbo,
      petSpeed * perkSpeed,
      this.ridingScooter,
      this.dashActiveSec > 0,
      isRushHour,
    );

    let targetVx = 0;
    let targetVz = 0;
    if (len > 0.08) {
      const mag = Math.min(1, len);
      // Smooth non-linear analog feel so gentle tilts walk slowly & full press sprints cleanly
      const smoothMag = mag * (0.65 + 0.35 * mag);
      targetVx = (vx / len) * maxSpeed * smoothMag;
      targetVz = (vz / len) * maxSpeed * smoothMag;
    }

    // Smooth velocity ramping eliminates jerky instant starts/stops
    const rampRate = len > 0.08 ? 22 : 18;
    const velAlpha = 1 - Math.exp(-rampRate * dt);
    this.playerVelX += (targetVx - this.playerVelX) * velAlpha;
    this.playerVelZ += (targetVz - this.playerVelZ) * velAlpha;

    const actualSpeed = Math.hypot(this.playerVelX, this.playerVelZ);
    if (actualSpeed < 0.04) {
      this.playerVelX = 0;
      this.playerVelZ = 0;
    }

    if (actualSpeed > 0.05) {
      const pos = this.playerRig.group.position;
      let nextX = pos.x + this.playerVelX * dt;
      let nextZ = pos.z + this.playerVelZ * dt;

      const b = this.world.storeBounds;
      nextX = Math.max(b.minX, Math.min(b.maxX, nextX));
      nextZ = Math.max(b.minZ, Math.min(b.maxZ, nextZ));

      // Two-pass smooth circle-AABB corner gliding so players slide past shelf edges cleanly
      const colliders = this.world.getActiveColliders();
      for (let pass = 0; pass < 2; pass++) {
        for (const box of colliders) {
          const res = resolveCircleAABB(nextX, nextZ, 0.43, box);
          nextX = res.x;
          nextZ = res.z;
        }
      }

      pos.x = nextX;
      pos.z = nextZ;
      this.playerRig.faceDirection(this.playerVelX, this.playerVelZ, dt);

      // Tactile footstep dust puffs, sharp-turn skid puffs & Dash/Rush wind trails!
      const dirX = this.playerVelX / actualSpeed;
      const dirZ = this.playerVelZ / actualSpeed;
      const turnDot = this.prevMoveDirX * dirX + this.prevMoveDirZ * dirZ;
      if (actualSpeed > 2.4 && (this.prevMoveDirX !== 0 || this.prevMoveDirZ !== 0) && turnDot < 0.25) {
        this.vfx.spawnFootstepDust(pos.x, pos.z, 3, 0xfef9c3);
      }
      this.prevMoveDirX = dirX;
      this.prevMoveDirZ = dirZ;

      this.footstepAccum += actualSpeed * dt;
      const stepStride = this.dashActiveSec > 0 || isRushHour ? 1.35 : 2.15;
      if (this.footstepAccum >= stepStride && actualSpeed > 1.8) {
        this.footstepAccum = 0;
        this.vfx.spawnFootstepDust(pos.x - dirX * 0.25, pos.z - dirZ * 0.25, 1, 0xfef3c7);
      }

      if (this.dashActiveSec > 0 || (isRushHour && actualSpeed > 3.6)) {
        this.windTrailAccum += dt;
        const interval = this.dashActiveSec > 0 ? 0.045 : 0.09;
        if (this.windTrailAccum >= interval) {
          this.windTrailAccum = 0;
          this.vfx.spawnDashWindTrail(
            pos.x,
            pos.y,
            pos.z,
            dirX,
            dirZ,
            this.dashActiveSec > 0 ? 0x38bdf8 : 0xfde68a,
          );
        }
      }
    } else {
      this.footstepAccum = 0;
    }

    this.playerRig.setMoodPose(isRushHour && actualSpeed > 0.5 ? 'rush_lean' : 'normal');
    this.playerRig.updateAnimation(
      dt,
      actualSpeed,
      this.playerCarry.length > 0 || this.playerTrashCarry > 0,
    );
  }

  private updateArtisanStations(dt: number): void {
    this.steamAccum += dt;
    const emitSteam = this.steamAccum >= 0.45;
    if (emitSteam) this.steamAccum = 0;

    const petCraftMult = getPetBuffs(this.save.equippedPet).craftSpeedMult;

    for (const st of this.world.stations.values()) {
      if (!st.unlocked) continue;
      const def = getDepartmentDef(st.deptId);
      const cap = getShelfCapacity(st.deptId, this.save.upgrades.shelfCapacity);
      const curStock = this.save.shelfStock[st.deptId] ?? 0;

      if (st.inputQueue > 0 && curStock < cap) {
        if (emitSteam) {
          this.vfx.spawnSteamPuff(
            st.machineX,
            2.9,
            st.machineZ,
            st.deptId === 'smoothie' ? 0xfbcfe8 : 0xfff7ed,
          );
        }

        const speedBoost = (1 + this.save.upgrades.staffSpeed * 0.16) * petCraftMult;
        st.craftProgress += dt * speedBoost;

        if (st.craftProgress >= st.craftDuration) {
          st.craftProgress = 0;
          st.inputQueue -= 1;
          const outputBatch = Math.min(cap - curStock, 2);
          this.save.shelfStock[st.deptId] = curStock + outputBatch;
          this.save.artisanCrafted += outputBatch;
          this.gainXp(8);
          this.trackQuest('artisanCrafted', outputBatch);

          this.sound.playOvenDing();
          this.vfx.spawnFlyingItemArc(
            st.machineX,
            1.8,
            st.machineZ,
            def.shelfX,
            1.4,
            def.shelfZ,
            def.accentColor,
            0.38,
          );
          this.vfx.spawnFloatingText(
            def.shelfX,
            2.3,
            def.shelfZ,
            `FRESH +${outputBatch}`,
            def.accentHex,
          );
        }
      }
    }
  }

  public spawnRandomOfferNow(forcedKind?: RandomOfferKind): RandomOfferState {
    const p = this.playerRig.group.position;
    const offer = generateRandomOffer(
      this.save,
      this.nextRandomOfferId++,
      p.x,
      p.z,
      Math.random,
      forcedKind,
    );
    this.activeRandomOffer = offer;
    this.world.showRandomOffer(offer);
    this.sound.playPickup();
    this.vfx.spawnBurst(offer.x, 0.9, offer.z, 0xfbbf24, 14);
    this.emitHUD();
    return offer;
  }

  public claimRandomOffer(): boolean {
    if (!this.activeRandomOffer || this.adPaused || this.adBusy || this.tabHidden) return false;
    return this.finalizeRandomOfferClaim(this.activeRandomOffer);
  }

  private finalizeRandomOfferClaim(offer: RandomOfferState): boolean {
    const res = applyRandomOfferClaim(this.save, offer);
    if (!res.claimed) {
      if (res.reason === 'insufficient_cash') {
        this.sound.playError();
        this.pushNotification(res.summaryTitle, res.summaryDetail, 'amber');
        this.emitHUD();
      }
      return false;
    }

    const p = this.playerRig.group.position;
    this.activeRandomOffer = null;
    this.world.hideRandomOffer();
    this.randomOfferCooldownSec = getRandomOfferCooldownSec();

    if (res.boosterGranted === 'turbo_speed') {
      this.activeBooster = {
        type: 'turbo_speed',
        label: 'TURBO SHOES (+55%)',
        remainingSec: 22,
        maxSec: 22,
      };
      this.playerRig.setTurboAura(true);
    } else if (res.boosterGranted === 'mega_carry') {
      this.activeBooster = {
        type: 'mega_carry',
        label: 'SUPER HANDS (+6)',
        remainingSec: 25,
        maxSec: 25,
      };
      this.playerRig.setTurboAura(true);
    } else if (res.boosterGranted === 'cash_magnet') {
      this.activeBooster = {
        type: 'cash_magnet',
        label: 'CASH VACUUM',
        remainingSec: 22,
        maxSec: 22,
      };
    } else if (res.boosterGranted === 'fever_2x') {
      this.activeBooster = {
        type: 'fever_2x',
        label: '2× HAPPY HOUR',
        remainingSec: 16,
        maxSec: 16,
      };
      this.playerRig.setTurboAura(true);
    }

    if (res.restockedDepts.length > 0) {
      this.stockVisualsDirty = true;
    }

    if (res.upgradedKey === 'storeRemodel') {
      this.applyWorldVisuals();
    }

    this.sound.playBoosterPickup();
    this.vfx.spawnConfettiBurst(offer.x, 1.4, offer.z, 24);
    this.vfx.spawnFloatingText(p.x, 2.5, p.z, res.summaryTitle.toUpperCase(), offer.accentHex);
    this.pushNotification(res.summaryTitle, res.summaryDetail, 'amber');
    this.gainXp(18);
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public dismissRandomOffer(): void {
    if (!this.activeRandomOffer) return;
    this.activeRandomOffer = null;
    this.world.hideRandomOffer();
    this.randomOfferCooldownSec = getRandomOfferCooldownSec();
    this.emitHUD();
  }

  private updatePlayerInteractions(dt: number, fever2x: boolean): void {
    const p = this.playerRig.group.position;
    const carryCap = getPlayerCarryCapacity(
      this.save.upgrades.playerCapacity,
      this.ridingScooter,
      this.activeBooster?.type === 'mega_carry',
    );
    const hasMagnet = this.feverActiveSec > 0 || this.activeBooster?.type === 'cash_magnet';
    const petMagnet = getPetBuffs(this.save.equippedPet).magnetBonusM;
    const perkMagnet = getPerkDef(this.save.activeDailyPerk)?.magnetBonusM ?? 0;
    const droneMagnet = this.save.unlockedZones.includes('drone_hub') ? 2.5 : 0;
    const vacuumRadius = (hasMagnet ? 10.5 : 4.2) + petMagnet + perkMagnet + droneMagnet;

    // 1. GIANT 3D CASH TOWER MAGNETIC VACUUM (Checkouts + Drive-Thru + Mega-Arcade!)
    for (const lane of this.world.checkouts) {
      if (!lane.unlocked || lane.cashPileAmount <= 0) continue;
      if (Math.hypot(p.x - lane.cashPilePos.x, p.z - lane.cashPilePos.z) < vacuumRadius) {
        const amount = this.world.collectCheckoutCash(lane.index);
        if (amount > 0) {
          this.collectCashWithJuice(amount, lane.cashPilePos.x, lane.cashPilePos.z);
        }
      }
    }

    if (
      this.world.driveThruCashAmount > 0 &&
      Math.hypot(p.x - this.world.driveThruCashPos.x, p.z - this.world.driveThruCashPos.z) <
        vacuumRadius
    ) {
      const amount = this.world.collectDriveThruCash();
      if (amount > 0) {
        this.collectCashWithJuice(amount, this.world.driveThruCashPos.x, this.world.driveThruCashPos.z);
      }
    }

    // Collect cash towers from Passive Mall Attractions
    for (const gen of this.world.generators.values()) {
      if (!gen.unlocked || gen.cashAmount <= 0) continue;
      if (Math.hypot(p.x - gen.def.cashX, p.z - gen.def.cashZ) < vacuumRadius) {
        const amount = this.world.collectGeneratorCash(gen.def.id);
        if (amount > 0) {
          this.collectCashWithJuice(amount, gen.def.cashX, gen.def.cashZ);
        }
      }
    }

    let ringActive = false;
    let ringProgress = 0;
    let ringColor = 0x10b981;

    // 4. EXPRESS DRIVE-THRU WINDOW SERVICE (only after Drive-Thru built!)
    if (this.save.unlockedZones.includes('drive_thru')) {
      const dtMat = this.world.driveThruServiceMat;
      if (Math.hypot(p.x - dtMat.x, p.z - dtMat.z) < 1.75) {
        const scanMult = getCheckoutSpeedMultiplier(this.save.upgrades.checkoutSpeed);
        const hasTurboLane = this.save.unlockedZones.includes('drivethru_lane2');
        const rev = this.driveThru.processService(dt, scanMult, this.save, fever2x);
        const ratio = this.driveThru.getFrontServeRatio(scanMult, hasTurboLane);
        if (ratio > 0) {
          ringActive = true;
          ringProgress = ratio;
          ringColor = 0x10b981;
        }
        if (rev > 0) {
          this.recordDriveThruSale(rev);
        }
      }
    }

    // 5. MANUAL CHECKOUT SCANNING
    for (const lane of this.world.checkouts) {
      if (!lane.unlocked) continue;
      if (Math.hypot(p.x - lane.cashierStand.x, p.z - lane.cashierStand.z) < 1.5) {
        const scanMult = getCheckoutSpeedMultiplier(this.save.upgrades.checkoutSpeed);
        this.customers.processCheckoutScan(
          lane.index,
          dt,
          scanMult,
          this.save,
          fever2x,
          this.getCheckoutCallbacks(),
        );
        const scanRatio = this.customers.getCheckoutScanRatio(lane.index, scanMult);
        if (scanRatio > 0) {
          ringActive = true;
          ringProgress = scanRatio;
          ringColor = 0x22c55e;
        }
      }
    }

    // 6. WAREHOUSE PICKUP (only when not carrying trash bags)
    if (this.playerTrashCarry === 0) {
      for (const [deptId, bay] of this.world.warehouseBays) {
        if (!bay.group.visible) continue;
        if ((this.save.warehouseStock[deptId] ?? 0) <= 0) continue;
        if (Math.hypot(p.x - bay.dept.warehouseX, p.z - bay.dept.warehouseZ) < 1.85) {
          if (this.playerCarry.length < carryCap) {
            ringActive = true;
            ringProgress = Math.max(0.14, this.playerCarry.length / Math.max(1, carryCap));
            ringColor = bay.dept.accentColor;
          }
          if (this.pickupCooldown <= 0 && this.playerCarry.length < carryCap) {
            this.save.warehouseStock[deptId] -= 1;
            this.playerCarry.push(deptId);
            this.syncPlayerCarryVisuals();
            this.playerRig.playEmote('catch_pop', 0.16);
            this.sound.playPickup();
            this.vfx.spawnFlyingItemArc(
              bay.dept.warehouseX,
              0.9,
              bay.dept.warehouseZ,
              p.x,
              1.15,
              p.z,
              bay.dept.accentColor,
              0.22,
            );
            if (this.popupTextCooldown <= 0) {
              this.vfx.spawnFloatingText(
                p.x,
                3.25,
                p.z,
                `+1 ${bay.dept.shortLabel}`,
                bay.dept.accentHex,
              );
              this.popupTextCooldown = 0.42;
            }
            this.advanceTutorialIf(2);
            this.pickupCooldown = 0.14;
          }
          break;
        }
      }
    }

    // 7. LOAD LIVE ARTISAN MACHINES
    if (this.playerCarry.length > 0) {
      for (const st of this.world.stations.values()) {
        if (!st.unlocked) continue;
        const dist = Math.hypot(p.x - st.machineX, p.z - st.machineZ);
        if (dist < 2.6) {
          const carryIdx = this.playerCarry.lastIndexOf(st.inputDept);
          if (carryIdx !== -1 && st.inputQueue < 8) {
            ringActive = true;
            ringProgress = Math.max(0.18, st.inputQueue / 8);
            ringColor = 0xf97316;
            if (this.restockCooldown <= 0) {
              this.playerCarry.splice(carryIdx, 1);
              this.syncPlayerCarryVisuals();
              st.inputQueue += 1;
              this.sound.playRestock();
              this.vfx.spawnFlyingItemArc(
                p.x,
                1.1,
                p.z,
                st.machineX,
                1.5,
                st.machineZ,
                0xf97316,
                0.26,
              );
              this.vfx.spawnFloatingText(st.machineX, 2.6, st.machineZ, 'COOKING!', '#f97316');
              this.restockCooldown = 0.15;
            }
            break;
          }
        }
      }
    }

    // 8. SHELF RESTOCKING
    if (this.playerCarry.length > 0) {
      for (const [deptId, shelf] of this.world.shelves) {
        if (!shelf.unlocked || shelf.dept.isArtisan) continue;
        const cap = getShelfCapacity(deptId, this.save.upgrades.shelfCapacity);
        if ((this.save.shelfStock[deptId] ?? 0) >= cap) continue;
        const carryIdx = this.playerCarry.lastIndexOf(deptId);
        if (carryIdx === -1) continue;

        if (Math.hypot(p.x - shelf.dept.shelfX, p.z - shelf.dept.shelfZ) < 2.45) {
          ringActive = true;
          ringProgress = Math.max(0.16, (this.save.shelfStock[deptId] ?? 0) / Math.max(1, cap));
          ringColor = shelf.dept.accentColor;
          if (this.restockCooldown <= 0) {
            this.playerCarry.splice(carryIdx, 1);
            this.save.shelfStock[deptId] += 1;
            this.save.shelvesRestocked += 1;
            this.syncPlayerCarryVisuals();
            this.sound.playRestock();
            this.vfx.spawnFlyingItemArc(
              p.x,
              1.1,
              p.z,
              shelf.dept.shelfX,
              1.35,
              shelf.dept.shelfZ,
              shelf.dept.accentColor,
              0.24,
            );
            if (this.popupTextCooldown <= 0) {
              this.vfx.spawnFloatingText(
                shelf.dept.shelfX,
                2.55,
                shelf.dept.shelfZ,
                'RESTOCKED!',
                shelf.dept.accentHex,
              );
              this.popupTextCooldown = 0.45;
            }
            this.gainXp(3);
            this.advanceTutorialIf(3);
            this.restockCooldown = 0.11;
          }
          break;
        }
      }
    }

    // 9. FLOOR SPILL CLEANUP FOR INSTANT CASH TIPS (Funny cartoon slip-spin mop dance!)
    for (const spill of [...this.world.spills]) {
      if (Math.hypot(p.x - spill.x, p.z - spill.z) < 1.45) {
        this.world.removeSpill(spill.id);
        this.save.spillsCleaned += 1;
        this.save.cleanliness = Math.min(100, this.save.cleanliness + 14);
        const tip = getSpillCleanupTip(this.save);
        this.save.cash += tip;
        this.save.totalRevenue += tip;
        this.playerRig.playEmote('mop_spin', 0.56);
        this.sound.playClean();
        this.sound.playCash();
        this.vfx.spawnBurst(spill.x, 0.35, spill.z, 0x38bdf8, 16);
        this.vfx.spawnCashSparkle(spill.x, 0.85, spill.z);
        for (let b = 0; b < 3; b++) {
          this.vfx.spawnFlyingCashArc(spill.x, 0.4, spill.z, p.x, 1.25, p.z);
        }
        this.vfx.spawnFloatingText(spill.x, 1.85, spill.z, `WHOA! +$${tip} TIP!`, '#22c55e');
        this.gainXp(14);
        this.emitHUD();
      }
    }

    // 9B. SHOPPER FLOOR LITTER SCOOP -> WOBBLY TIED TRASH BAG STACK!
    if (this.playerCarry.length === 0 && this.playerTrashCarry < carryCap) {
      for (const litter of [...this.world.litterItems]) {
        if (Math.hypot(p.x - litter.x, p.z - litter.z) < 1.35) {
          this.world.removeLitter(litter.id);
          this.playerTrashCarry += 1;
          this.syncPlayerCarryVisuals();
          this.playerRig.playEmote('catch_pop', 0.16);
          this.sound.playLitterScoop();
          this.vfx.spawnFlyingItemArc(litter.x, 0.25, litter.z, p.x, 1.15, p.z, 0x334155, 0.2);
          this.vfx.spawnBurst(litter.x, 0.25, litter.z, 0x84cc16, 6);
          if (this.popupTextCooldown <= 0) {
            this.vfx.spawnFloatingText(p.x, 3.1, p.z, 'TRASH +1', '#10b981');
            this.popupTextCooldown = 0.35;
          }
          this.emitHUD();
          break;
        }
      }
    }

    // 9C. DUAL-PURPOSE 3D TRASH BINS (Main Hall, Warehouse, Food Court):
    // Dump unwanted crates OR toss scooped trash bags for instant cash tips!
    this.trashDumpCooldown = Math.max(0, this.trashDumpCooldown - dt);
    if (this.playerTrashCarry > 0 || this.playerCarry.length > 0) {
      for (const bin of this.world.trashBins) {
        if (!bin.unlocked) continue;
        if (Math.hypot(p.x - bin.x, p.z - bin.z) < 1.75) {
          ringActive = true;
          ringProgress = this.playerTrashCarry > 0 ? 0.92 : 0.72;
          ringColor = this.playerTrashCarry > 0 ? 0x10b981 : 0xf59e0b;

          if (this.trashDumpCooldown <= 0) {
            if (this.playerTrashCarry > 0) {
              this.playerTrashCarry -= 1;
              this.syncPlayerCarryVisuals();
              this.world.pulseTrashBin(bin.id);
              const tip = getLitterCleanupTip(this.save);
              this.save.cash += tip;
              this.save.totalRevenue += tip;
              this.save.trashCleaned += 1;
              this.save.cleanliness = Math.min(100, this.save.cleanliness + 4.5);
              this.sound.playTrashDump(true);
              this.vfx.spawnFlyingItemArc(p.x, 1.25, p.z, bin.x, 1.2, bin.z, 0x1e293b, 0.2);
              this.vfx.spawnCashSparkle(bin.x, 1.35, bin.z);
              this.vfx.spawnFlyingCashArc(bin.x, 1.2, bin.z, p.x, 1.3, p.z);
              this.vfx.spawnFloatingText(bin.x, 2.35, bin.z, `CLEAN +$${tip}!`, '#22c55e');
              this.gainXp(6);
              if (this.playerTrashCarry === 0) {
                this.playerRig.playEmote('happy_hop', 0.36);
              }
              this.trashDumpCooldown = 0.11;
              this.emitHUD();
            } else if (this.playerCarry.length > 0) {
              const dumpedDept = this.playerCarry.pop()!;
              const def = getDepartmentDef(dumpedDept);
              this.syncPlayerCarryVisuals();
              this.world.pulseTrashBin(bin.id);
              this.sound.playTrashDump(false);
              this.vfx.spawnFlyingItemArc(p.x, 1.25, p.z, bin.x, 1.2, bin.z, def.accentColor, 0.2);
              this.vfx.spawnBurst(bin.x, 1.25, bin.z, 0x94a3b8, 6);
              if (this.popupTextCooldown <= 0) {
                this.vfx.spawnFloatingText(bin.x, 2.35, bin.z, 'DUMPED!', '#f59e0b');
                this.popupTextCooldown = 0.35;
              }
              this.trashDumpCooldown = 0.13;
              this.emitHUD();
            }
          }
          break;
        }
      }
    }

    // 10. DYNAMIC RANDOM UPGRADE / BOOST PEDESTAL PICKUP (My Perfect Hotel / Pizza Ready style!)
    if (
      this.activeRandomOffer &&
      this.randomOfferWalkCooldown <= 0 &&
      Math.hypot(p.x - this.activeRandomOffer.x, p.z - this.activeRandomOffer.z) < 1.65
    ) {
      this.randomOfferWalkCooldown = 1.8;
      if (this.claimRandomOffer()) {
        this.playerRig.playEmote('happy_hop', 0.44);
      }
    }

    // 11. WALK-ON EXPANSION & STAFF HIRE PADS (My Perfect Hotel / Pizza Ready cash-stream drain!)
    let standingPadId: MarketZoneId | null = null;
    for (const pad of this.world.unlockPads.values()) {
      if (!pad.visible) continue;
      if (Math.hypot(p.x - pad.def.x, p.z - pad.def.z) < 1.72) {
        standingPadId = pad.def.id;
        const paidSoFar = this.save.padProgress[pad.def.id] ?? 0;
        const drainRate = Math.max(45, pad.def.cost * 1.15);
        const res = computeUnlockDrain(this.save.cash, paidSoFar, pad.def.cost, drainRate, dt);
        ringActive = true;
        ringProgress = Math.max(0.08, res.newPaid / Math.max(1, pad.def.cost));
        ringColor = pad.def.accentColor;
        if (res.deducted > 0) {
          this.save.cash = res.newCash;
          this.save.totalExpenses += res.deducted;
          this.save.dailyExpenses += res.deducted;
          this.save.padProgress[pad.def.id] = res.newPaid;
          if (this.padDrainJuiceCooldown <= 0) {
            this.padDrainJuiceCooldown = 0.1;
            this.vfx.spawnFlyingCashArc(p.x, 1.05, p.z, pad.def.x, 0.25, pad.def.z);
            this.sound.playPickup();
          }
        }
        if (res.completed) {
          this.completeZoneUnlock(pad.def.id);
        } else {
          this.world.syncUnlockedZones(this.save.unlockedZones, this.save.padProgress);
        }
        break;
      }
    }
    this.world.setActivePadId(standingPadId);

    // Update 3D radial action ring cleanly at the player's feet
    this.actionRing.update(p.x, p.z, ringActive, ringProgress, ringColor, dt);
  }

  private collectCashWithJuice(amount: number, fromX: number, fromZ: number): void {
    const p = this.playerRig.group.position;
    this.comboCount += 1;
    this.comboDecayTimer = 5.0;
    const bonus = this.comboCount >= 3 ? Math.round(amount * 0.1) : 0;
    const total = amount + bonus;
    this.save.cash += total;

    this.playerRig.playEmote('catch_pop', 0.18);
    this.sound.playCash();
    const billCount = Math.min(7, Math.max(3, Math.ceil(total / 25)));
    for (let i = 0; i < billCount; i++) {
      this.vfx.spawnFlyingCashArc(
        fromX + (Math.random() - 0.5) * 0.7,
        0.45 + i * 0.11,
        fromZ + (Math.random() - 0.5) * 0.5,
        p.x,
        1.15,
        p.z,
      );
    }
    this.vfx.spawnCashSparkle(p.x, 1.1, p.z);
    this.vfx.spawnFloatingText(
      p.x,
      2.3,
      p.z,
      bonus > 0 ? `+$${total} (x${this.comboCount}!)` : `+$${total}`,
      '#22c55e',
    );
  }

  private spawnMysteryCrateNow(): void {
    const spots = [
      { x: 0.2, z: 6.4 },
      { x: -4.2, z: 0.2 },
      { x: 3.4, z: -2.2 },
      { x: -12.4, z: 5.0 },
      { x: -2.2, z: 13.4 },
    ];
    const spot = spots[Math.floor(Math.random() * spots.length)];
    this.world.spawnMysteryCrate(spot.x, spot.z);
    this.vfx.spawnBurst(spot.x, 0.8, spot.z, 0xfbbf24, 14);
    this.vfx.spawnFloatingText(spot.x, 2.2, spot.z, 'MYSTERY CRATE!', '#fbbf24');
  }

  private collectMysteryCrate(): void {
    const pos = this.playerRig.group.position;
    this.world.hideMysteryCrate();
    this.sound.playBoosterPickup();
    this.vfx.spawnUnlockCelebration(pos.x, 0.8, pos.z, 0xa855f7);

    const roll: BoosterType[] = ['turbo_speed', 'cash_magnet', 'fever_2x', 'mega_restock'];
    const picked = roll[Math.floor(Math.random() * roll.length)];

    if (picked === 'mega_restock') {
      for (const def of DEPARTMENT_DEFS) {
        if (this.save.unlockedZones.includes(def.zoneId)) {
          this.save.shelfStock[def.id] = getShelfCapacity(def.id, this.save.upgrades.shelfCapacity);
        }
      }
      this.pushNotification('MEGA RESTOCK CRATE!', 'Every unlocked shelf instantly filled 100%!', 'green');
    } else if (picked === 'turbo_speed') {
      this.activeBooster = {
        type: 'turbo_speed',
        label: 'TURBO SKATES 1.65x',
        remainingSec: 20,
        maxSec: 20,
      };
      this.playerRig.setTurboAura(true);
      this.pushNotification('TURBO SKATES!', '1.65x sprint speed across all 5 wings for 20s!', 'teal');
    } else if (picked === 'cash_magnet') {
      this.activeBooster = {
        type: 'cash_magnet',
        label: 'MEGA CASH MAGNET',
        remainingSec: 20,
        maxSec: 20,
      };
      this.pushNotification('MEGA CASH MAGNET!', 'Vacuum cash stacks from across the hall for 20s!', 'green');
    } else {
      this.activeBooster = {
        type: 'fever_2x',
        label: '2x FEVER PAYOUTS',
        remainingSec: 20,
        maxSec: 20,
      };
      this.pushNotification('2x FEVER TIME!', 'Double checkout & Drive-Thru payouts for 20s!', 'amber');
    }
    this.emitHUD();
  }

  private completeZoneUnlock(zoneId: MarketZoneId): void {
    if (!this.save.unlockedZones.includes(zoneId)) {
      this.save.unlockedZones.push(zoneId);
    }
    delete this.save.padProgress[zoneId];

    const padDef = UNLOCK_PADS.find((p) => p.id === zoneId);
    const dept = getDepartmentByZoneId(zoneId);
    if (dept) {
      const cap = getShelfCapacity(dept.id, this.save.upgrades.shelfCapacity);
      // Keep starter Produce Stand at 2/10 apples so the player immediately practices restocking from Warehouse!
      this.save.shelfStock[dept.id] = dept.id === 'grocery' ? Math.min(cap, 2) : cap;
      if (!dept.isArtisan) {
        this.save.warehouseStock[dept.id] = Math.max(this.save.warehouseStock[dept.id] ?? 0, 18);
      }
    }

    const isWingExpansion = WING_EXPANSION_IDS.includes(zoneId);
    this.playerRig.playEmote('victory_flip', 0.62);
    this.buildZoomTimer = isWingExpansion ? 1.0 : 0.62;
    if (isWingExpansion || zoneId === 'checkout_1' || zoneId === 'drive_thru') {
      this.sound.playLevelUp();
      this.shakeIntensity = 0.55;
    } else {
      this.sound.playUnlock();
      this.shakeIntensity = 0.42;
    }
    portalSDK.happytime();
    if (padDef) {
      this.vfx.spawnUnlockCelebration(padDef.x, 0.5, padDef.z, padDef.accentColor);
      if (isWingExpansion || zoneId === 'checkout_1' || zoneId === 'drive_thru') {
        this.vfx.spawnConfettiBurst(padDef.x, 1.8, padDef.z, 30);
      }
      this.vfx.spawnFloatingText(
        padDef.x,
        2.3,
        padDef.z,
        isWingExpansion
          ? `NEW WING OPEN!`
          : zoneId === 'checkout_1'
            ? `STORE OPEN!`
            : `${padDef.label.replace(/^BUILD:\s*/i, '')} OPEN!`,
        padDef.accentHex,
      );
      this.gainXp(padDef.xpReward);
      const cleanLabel = padDef.label.replace(/^(EXPAND|BUILD):\s*/i, '');
      this.pushNotification(
        isWingExpansion
          ? `NEW WING OPEN: ${cleanLabel}!`
          : zoneId === 'checkout_1'
            ? `STORE OPEN! SHOPPERS ARRIVING!`
            : `${cleanLabel} Built!`,
        padDef.sublabel,
        isWingExpansion || zoneId === 'checkout_1' ? 'amber' : 'green',
      );
    }

    if (zoneId === 'vehicle_scooter') {
      this.ridingScooter = true;
      this.playerRig.setRidingScooter(true);
    }

    // Sync world FIRST so newly built Checkout #1 / Produce / Drive-Thru are unlocked before spawning traffic!
    this.syncWorldFromSave();

    if (zoneId === 'dept_grocery') {
      this.advanceTutorialIf(0);
    } else if (zoneId === 'checkout_1') {
      this.customers.spawnInstantCheckoutShopper(this.save);
      this.customers.spawnInitialShoppers(this.save, 2);
      this.advanceTutorialIf(1);
    } else if (zoneId === 'dept_beverages') {
      this.advanceTutorialIf(5);
    } else if (zoneId === 'drive_thru') {
      this.driveThru.spawnInitialCars();
    }

    this.checkAndAwardMilestones();
    this.persistSave();
    this.emitHUD();
  }

  private syncPlayerCarryVisuals(): void {
    const meshes: THREE.Object3D[] = [];
    if (this.playerTrashCarry > 0) {
      const count = Math.min(7, this.playerTrashCarry);
      for (let i = 0; i < count; i++) {
        meshes.push(createCarriedTrashBagMesh());
      }
    } else {
      const vis = this.playerCarry.slice(0, 7);
      for (const deptId of vis) {
        meshes.push(createProductMesh(deptId));
      }
    }
    this.playerRig.setCarriedVisuals(meshes);
  }

  private gainXp(amount: number): void {
    const res = addExperience(this.save.level, this.save.xp, amount);
    this.save.level = res.level;
    this.save.xp = res.xp;
    if (res.leveledUp) {
      this.sound.playLevelUp();
      this.playerRig.playEmote('happy_hop', 0.46);
      portalSDK.happytime();
      const p = this.playerRig.group.position;
      this.vfx.spawnUnlockCelebration(p.x, 1.0, p.z, 0xfbbf24);
      this.pushNotification(
        `Store Level ${this.save.level}!`,
        '+5% retail & Drive-Thru earnings boost!',
        'amber',
      );
      this.checkAndAwardMilestones();
    }
  }

  private pushNotification(
    title: string,
    detail: string,
    accent: RewardNotification['accent'],
  ): void {
    this.notification = { id: this.notifCounter++, title, detail, accent };
    this.notifTimer = 4.2;
  }

  // ---------------- HUD SNAPSHOT ----------------

  private emitHUD(): void {
    const remodelLevel = this.save.upgrades.storeRemodel ?? 0;
    const extraMult = getEffectivePriceMultiplier(this.save);
    const worldDef = getWorldDef(this.save.activeWorldId);

    const departments: DepartmentHUDSnapshot[] = DEPARTMENT_DEFS.map((def) => {
      const unlocked = this.save.unlockedZones.includes(def.zoneId);
      const tier = this.save.priceTiers[def.id];
      const plotMult = getDepartmentPlotMultiplier(this.save, def.id);
      const { retailPrice, profitPerUnit, marginPct } = getUnitProfitMargin(
        def.id,
        tier,
        this.save.level,
        remodelLevel,
        this.save.activeWorldId,
        extraMult * plotMult,
      );
      const crateTarget = def.isArtisan && def.inputDept ? def.inputDept : def.id;
      const effectiveWholesale = getEffectiveWholesaleCrateCost(crateTarget, this.activeMarketTrend);
      const isTrending = Boolean(
        this.activeMarketTrend && this.activeMarketTrend.featuredDepts.includes(def.id),
      );
      return {
        id: def.id,
        zoneId: def.zoneId,
        name: def.name,
        productName: def.productName,
        aisleLabel: def.aisleLabel,
        accentHex: def.accentHex,
        isArtisan: Boolean(def.isArtisan),
        unlocked,
        shelfStock: this.save.shelfStock[def.id] ?? 0,
        shelfCapacity: getShelfCapacity(def.id, this.save.upgrades.shelfCapacity),
        warehouseStock: this.save.warehouseStock[crateTarget] ?? 0,
        wholesaleUnitCost: def.wholesaleUnitCost,
        crateBatchSize: getDepartmentDef(crateTarget).crateBatchSize,
        crateCost: getWholesaleCrateCost(crateTarget),
        effectiveCrateCost: effectiveWholesale.cost,
        wholesaleDiscountPct: effectiveWholesale.discountPct,
        isTrending,
        isSpotlight: this.save.spotlightDept === def.id,
        priceTier: tier,
        retailPrice,
        profitPerUnit,
        marginPct,
        demandMult: PRICE_TIER_CONFIG[tier].demandMult,
        unitsSold: this.save.deptUnitsSold[def.id] ?? 0,
      };
    });

    const employees = EMPLOYEE_CATALOG.map((e) => ({
      role: e.role,
      zoneId: e.zoneId,
      name: e.name,
      description: e.description,
      hired: this.save.unlockedZones.includes(e.zoneId),
      hireCost: e.cost,
      dailyWage: e.dailyWage,
      state: this.employees.getRoleStateLabel(e.role),
    }));

    const achievements = evaluateAchievements(this.save);
    const unclaimedAchievements = achievements.filter((a) => a.unlocked && !a.claimed).length;
    const unclaimedQuests = this.save.dailyQuests.filter((q) => !q.claimed && q.current >= q.target).length;
    const tutDef =
      this.save.tutorialStep < TUTORIAL_COMPLETE_STEP
        ? TUTORIAL_STEPS[this.save.tutorialStep]
        : null;

    const pPos = this.playerRig.group.position;
    const miniMap: MiniMapSnapshot = {
      playerX: pPos.x,
      playerZ: pPos.z,
      playerRotY: this.playerRig.group.rotation.y,
      shelves: DEPARTMENT_DEFS.filter((def) => this.save.unlockedZones.includes(def.zoneId)).map(
        (def) => {
          const cap = getShelfCapacity(def.id, this.save.upgrades.shelfCapacity);
          const stock = this.save.shelfStock[def.id] ?? 0;
          return {
            id: def.id,
            label: def.shortLabel,
            x: def.shelfX,
            z: def.shelfZ,
            status: getShelfStockStatus(stock, cap),
            accentHex: def.accentHex,
            isArtisan: Boolean(def.isArtisan),
          };
        },
      ),
      warehouseBays: DEPARTMENT_DEFS.filter(
        (def) => !def.isArtisan && this.save.unlockedZones.includes(def.zoneId),
      ).map((def) => ({
        id: def.id,
        x: def.warehouseX,
        z: def.warehouseZ,
        stock: this.save.warehouseStock[def.id] ?? 0,
        accentHex: def.accentHex,
      })),
      checkouts: this.world.checkouts
        .filter((l) => l.unlocked)
        .map((l) => ({
          x: l.counterX,
          z: l.counterZ,
          hasCash: l.cashPileAmount > 0,
          hasCustomer: this.customers.hasPayingCustomer(l.index),
        })),
      driveThruWaiting: this.driveThru.hasCarWaitingAtWindow(),
      mysteryCrate: this.world.mysteryCrate.active
        ? { x: this.world.mysteryCrate.x, z: this.world.mysteryCrate.z }
        : null,
      deliveryPallets: this.world.deliveryPallets.map((pal) => ({ x: pal.x, z: pal.z })),
      thiefPos: this.events.activeThief
        ? {
            x: this.events.activeThief.rig.group.position.x,
            z: this.events.activeThief.rig.group.position.z,
          }
        : null,
      arcadePos: (() => {
        const arc = this.world.generators.get('arcade_zone');
        return arc && arc.unlocked
          ? { x: arc.def.cashX, z: arc.def.cashZ, hasCash: arc.cashAmount > 0 }
          : null;
      })(),
      generatorDots: Array.from(this.world.generators.values())
        .filter((g) => g.unlocked)
        .map((g) => ({
          id: g.def.id,
          x: g.def.cashX,
          z: g.def.cashZ,
          hasCash: g.cashAmount > 0,
        })),
      expandedWings: {
        bakery: this.save.unlockedZones.includes('expand_bakery'),
        cafe: this.save.unlockedZones.includes('expand_cafe'),
        coldstorage: this.save.unlockedZones.includes('expand_coldstorage'),
        foodcourt: this.save.unlockedZones.includes('expand_foodcourt'),
        garden: this.save.unlockedZones.includes('expand_garden'),
        galleria: this.save.unlockedZones.includes('expand_galleria'),
        electronics: this.save.unlockedZones.includes('expand_electronics'),
      },
    };

    const hud: HUDState = {
      phase: this.phase,
      cash: Math.floor(this.save.cash),
      level: this.save.level,
      xp: Math.floor(this.save.xp),
      xpToNext: getXpForNextLevel(this.save.level),
      dayNumber: this.save.dayNumber,
      dayProgressPct: Math.min(100, Math.round((this.save.dayTimeSec / DAY_LENGTH_SECONDS) * 100)),
      starRating: calculateStoreRating(this.save),
      satisfaction: Math.round(this.save.satisfaction),
      cleanliness: Math.round(this.save.cleanliness),
      reputation: Math.round(this.save.reputation),
      activeCustomers: this.customers.customers.length,
      maxCustomerCapacity: this.customers.getMaxCapacity(this.save, this.rushHourActiveSec > 0),
      driveThruQueueCount: this.driveThru.getWaitingQueueCount(),
      driveThruServed: this.save.driveThruServed,
      artisanCrafted: this.save.artisanCrafted,
      thievesCaught: this.save.thievesCaught,
      deliveryPalletsCollected: this.save.deliveryPalletsCollected,
      activeThiefAlert: Boolean(this.events.activeThief),
      deliveryRushActive: this.world.deliveryPallets.length > 0,
      comboCount: this.comboCount,
      feverPct: 0,
      feverActiveSec: 0,
      dashStaminaPct: Math.round(this.dashStamina),
      isDashing: this.dashActiveSec > 0,
      scooterUnlocked: this.save.unlockedZones.includes('vehicle_scooter'),
      ridingScooter: this.ridingScooter,
      prizeWheelReady: false,
      prizeWheelCooldownSec: 999,
      activeChallenge: null,
      arcadeCashPending: this.getTotalGeneratorCash(),
      nextExpansion: getNextExpansionHint(this.save),
      expandedWingCount: WING_EXPANSION_IDS.filter((z) => this.save.unlockedZones.includes(z)).length,
      totalExpandableWings: EXPANSION_PLOT_DEFS.length,
      storeStage: getStoreStageInfo(this.save.unlockedZones),
      isOnboardingMode:
        this.save.tutorialStep < TUTORIAL_COMPLETE_STEP &&
        !this.save.unlockedZones.includes('dept_beverages'),
      activeRandomOffer: this.activeRandomOffer ? { ...this.activeRandomOffer } : null,
      rushHourActiveSec: Number(this.rushHourActiveSec.toFixed(1)),
      rushHourMaxSec: this.rushHourMaxSec,
      rushHourCooldownSec: Math.max(0, Math.ceil(this.rushHourCooldownSec)),
      warehouseRefillProgressPct: Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((getWarehouseAutoRefillInterval(this.save) - this.warehouseRefillTimer) /
              Math.max(0.5, getWarehouseAutoRefillInterval(this.save))) *
              100,
          ),
        ),
      ),
      dailyRevenue: Math.round(this.save.dailyRevenue),
      dailyExpenses: Math.round(this.save.dailyExpenses),
      dailyNetProfit: Math.round(this.save.dailyRevenue - this.save.dailyExpenses),
      totalRevenue: Math.round(this.save.totalRevenue),
      totalExpenses: Math.round(this.save.totalExpenses),
      customersServed: this.save.customersServed,
      itemsSold: this.save.itemsSold,
      shelvesRestocked: this.save.shelvesRestocked,
      spillsCleaned: this.save.spillsCleaned,
      trashCleaned: this.save.trashCleaned,
      carryingCount: this.playerCarry.length,
      carryingTrashCount: this.playerTrashCarry,
      carryingCapacity: getPlayerCarryCapacity(
        this.save.upgrades.playerCapacity,
        this.ridingScooter,
        this.activeBooster?.type === 'mega_carry',
      ),
      carryingTypes: [...this.playerCarry],
      unlockedZones: [...this.save.unlockedZones],
      unlockedCount: this.save.unlockedZones.length,
      totalUnlockableCount: UNLOCK_PADS.length,
      departments,
      employees,
      upgrades: { ...this.save.upgrades },
      achievements,
      unclaimedAchievements,
      dailyObjectives: computeDailyObjectives(this.save),
      inventoryAlerts: computeInventoryAlerts(this.save),
      currentObjective: getCurrentObjective(this.save, false),
      activeWorldId: this.save.activeWorldId,
      activeWorldName: worldDef.name,
      activeWorldMultiplier: worldDef.incomeMultiplier,
      unlockedWorlds: [...this.save.unlockedWorlds],
      equippedSkin: this.save.equippedSkin,
      ownedSkins: [...this.save.ownedSkins],
      equippedPet: this.save.equippedPet,
      ownedPets: [...this.save.ownedPets],
      equippedTheme: this.save.equippedTheme,
      ownedThemes: [...this.save.ownedThemes],
      tutorialStep: this.save.tutorialStep,
      tutorialTitle: tutDef?.title ?? null,
      dailyQuests: this.save.dailyQuests.map((q) => ({ ...q })),
      unclaimedQuests,
      activeDailyPerk: null,
      daySummary: null,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      activeBooster: this.activeBooster ? { ...this.activeBooster } : null,
      notification: this.notification ? { ...this.notification } : null,
      spotlightDept: this.save.spotlightDept,
      activeMarketTrend: this.activeMarketTrend ? { ...this.activeMarketTrend } : null,
      nextInspectionSec: Math.max(0, Math.ceil(this.inspectionTimer)),
      lastInspection: this.lastInspection ? { ...this.lastInspection } : null,
      comboBundlesSold: this.save.comboBundlesSold,
      inspectionsPassed: this.save.inspectionsPassed,
      launchMode: portalSDK.getLaunchMode(),
      adsAvailability: portalSDK.getAdsAvailability() as AdAvailability,
      adBusy: this.adBusy || portalSDK.isAdBusy(),
      muted: computeEffectiveMute(this.save.muted, portalSDK.isPlatformMuted()),
      musicEnabled: this.save.musicEnabled,
      joystick: { ...this.joystick },
      miniMap,
    };

    this.callbacks.onHUDUpdate(hud);
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubscribeMute?.();
    this.unsubscribeMute = null;
    this.unsubscribeAdsState?.();
    this.unsubscribeAdsState = null;
    this.unsubscribeReady?.();
    this.unsubscribeReady = null;
    portalSDK.gameplayStop();
    portalSDK.disposeTimers();
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.customers.clearAll();
    this.vfx.dispose();
    this.playerRig.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
