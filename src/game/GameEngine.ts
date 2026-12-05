import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ActiveBooster,
  ActiveEventBanner,
  BoosterType,
  DailyPerkId,
  DaySummaryReport,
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
  PrizeWheelSlice,
  QuestMetric,
  RewardNotification,
  RushChallengeState,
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
import { createProductMesh } from '../graphics/MarketPropsFactory';
import { CustomerCheckoutCallback, CustomerManager } from '../ai/CustomerAI';
import { DriveThruManager } from '../ai/DriveThruAI';
import { WorldEventsCallbacks, WorldEventsManager } from '../ai/WorldEventsAI';
import { EmployeeManager } from '../ai/EmployeeAI';
import { VFXManager } from '../vfx/VFXManager';
import { SoundEngine } from '../audio/SoundEngine';
import { portalSDK } from '../systems/portalSDK';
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
  rollDailyPerkChoices,
} from '../systems/commercialContent';
import {
  DAY_LENGTH_SECONDS,
  DEPARTMENT_DEFS,
  EMPLOYEE_CATALOG,
  EXPANSION_PLOT_DEFS,
  PRICE_TIER_CONFIG,
  PRIZE_WHEEL_SLICES,
  SAVE_STORAGE_KEY,
  UNLOCK_PADS,
  UPGRADE_CONFIGS,
  WING_EXPANSION_IDS,
  addExperience,
  calculateStoreRating,
  computeDailyObjectives,
  computeFeverGain,
  computeInventoryAlerts,
  computeUnlockDrain,
  createInitialSaveState,
  getCheckoutSpeedMultiplier,
  getDailyStaffWages,
  getDepartmentByZoneId,
  getDepartmentDef,
  getDepartmentPlotMultiplier,
  getEffectivePriceMultiplier,
  getNextExpansionHint,
  getPlayerCarryCapacity,
  getPlayerSpeed,
  getRetailPrice,
  getShelfCapacity,
  getShelfStockStatus,
  getUnitProfitMargin,
  getUpgradeCost,
  getWholesaleCrateCost,
  getXpForNextLevel,
  orderWholesaleCrate,
  purchaseExpansionPlot,
  sanitizeSaveState,
  switchActiveWorld,
  unlockWorldLocation,
} from '../systems/marketEconomy';
import {
  claimAchievement,
  evaluateAchievements,
  getCurrentObjective,
} from '../systems/progression';
import { resolveCircleAABB } from '../systems/navigation';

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
  private daySummary: DaySummaryReport | null = null;
  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private saveAccum = 0;
  private spillTimer = 22;
  private eventTimer = 28;
  private deliveryRushTimer = 38;
  private crateSpawnTimer = 14;
  private steamAccum = 0;
  private pickupCooldown = 0;
  private restockCooldown = 0;
  private popupTextCooldown = 0;
  private boothCooldown = 0;
  private comboCount = 0;
  private comboDecayTimer = 0;
  private shakeIntensity = 0;

  // High-retention active arcade loop state
  private feverPct = 18;
  private feverActiveSec = 0;
  private dashStamina = 100;
  private dashActiveSec = 0;
  private ridingScooter = false;
  private prizeWheelCooldownSec = 0;
  private prizeWheelWalkCooldown = 0;
  private generatorTimers = new Map<PassiveGeneratorId, number>();
  private autoLoaderTimer = 6.0;
  private stockSyncAccum = 0;
  private stockVisualsDirty = true;
  private challengeCooldownSec = 24;
  private activeChallenge: RushChallengeState | null = null;
  private nextChallengeId = 1;

  private playerCarry: DepartmentId[] = [];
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

  private titleAngle = 0;
  private readonly cameraTarget = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();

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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    this.sunLight = new THREE.DirectionalLight(0xfff8dc, 1.25);
    this.sunLight.position.set(22, 34, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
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
    this.sound.setMuted(this.save.muted);
    this.sound.setMusicEnabled(this.save.musicEnabled);

    this.vfx = new VFXManager(this.scene);
    this.world = new MarketWorld(this.scene);
    this.customers = new CustomerManager(this.scene, this.world, this.vfx, this.sound);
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
    this.playerRig.group.position.set(2.2, 0, 5.2);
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
    this.petRig.group.position.set(3.2, 0, 6.2);
    this.scene.add(this.petRig.group);

    // Live 3D Guided Onboarding Tutorial Arrow & Floor Chevrons
    this.tutorialGuide = new TutorialGuide3D(this.scene);
    this.tutorialGuide.setVisible(false);

    // Snappy 3D radial progress ring around the player's feet during interactions
    this.actionRing = new ActionRing3D();
    this.scene.add(this.actionRing.group);

    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.customers.spawnInitialShoppers(this.save, 4);
    this.customers.spawnInstantCheckoutShopper(this.save);
    this.driveThru.spawnInitialCars();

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
      claimQuestById: (id: string) => this.claimQuestById(id),
      triggerShoplifter: () =>
        this.events.triggerShoplifterNow(this.save, this.getEventCallbacks()),
      triggerVipLimo: () => this.events.triggerVipLimoNow(),
      triggerDeliveryRush: () => this.triggerDeliveryRushNow(),
      triggerDaySummary: () => this.openDaySummaryNow(),
      selectDailyPerk: (perkId: DailyPerkId) => this.selectDailyPerk(perkId),
      spawnMysteryCrate: () => this.spawnMysteryCrateNow(),
      toggleScooter: () => this.toggleScooter(),
      triggerDash: () => this.triggerDash(),
      triggerFever: () => this.activateHyperFever(15),
      spinPrizeWheel: (sliceId?: string) => this.spinPrizeWheel(sliceId),
      triggerChallenge: () => this.startRushChallenge(),
      getState: () => ({
        phase: this.phase,
        cash: Math.floor(this.save.cash),
        level: this.save.level,
        dayNumber: this.save.dayNumber,
        activeWorldId: this.save.activeWorldId,
        unlockedWorlds: [...this.save.unlockedWorlds],
        equippedSkin: this.save.equippedSkin,
        equippedPet: this.save.equippedPet,
        equippedTheme: this.save.equippedTheme,
        tutorialStep: this.save.tutorialStep,
        activeDailyPerk: this.save.activeDailyPerk,
        deliveryPalletsActive: this.world.deliveryPallets.length,
        deliveryPalletsCollected: this.save.deliveryPalletsCollected,
        unlockedZones: [...this.save.unlockedZones],
        activeCustomers: this.customers.customers.length,
        driveThruQueue: this.driveThru.getWaitingQueueCount(),
        driveThruServed: this.save.driveThruServed,
        artisanCrafted: this.save.artisanCrafted,
        thievesCaught: this.save.thievesCaught,
        activeThief: Boolean(this.events.activeThief),
        limoActive: this.events.isLimoActive(),
        remodelLevel: this.save.upgrades.storeRemodel,
        booster: this.activeBooster?.type ?? null,
        feverPct: Math.round(this.feverPct),
        feverActiveSec: Number(this.feverActiveSec.toFixed(1)),
        ridingScooter: this.ridingScooter,
        prizeWheelReady: this.prizeWheelCooldownSec <= 0,
        arcadeCashPending: this.getTotalGeneratorCash(),
        expandedWingCount: WING_EXPANSION_IDS.filter((z) => this.save.unlockedZones.includes(z)).length,
        activeChallenge: this.activeChallenge ? { ...this.activeChallenge } : null,
        playerPos: {
          x: Number(this.playerRig.group.position.x.toFixed(2)),
          z: Number(this.playerRig.group.position.z.toFixed(2)),
        },
      }),
    };
  }

  private loadSave(): SaveState {
    try {
      const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return createInitialSaveState();
      return sanitizeSaveState(JSON.parse(raw));
    } catch {
      return createInitialSaveState();
    }
  }

  private persistSave(): void {
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      // Incognito / storage quota safe
    }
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

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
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
    if (this.phase !== 'playing') return;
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
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearMovementInput();
      portalSDK.gameplayStop();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      portalSDK.gameplayStart();
    }
    this.emitHUD();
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
    this.persistSave();
    this.emitHUD();
    return true;
  }

  /**
   * 1-Tap / Spacebar Turbo Dash with rechargeable stamina bar from Second 1!
   */
  public triggerDash(): boolean {
    if (this.phase !== 'playing') return false;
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

  /**
   * Resolves a spin of the Interactive Lobby Lucky Prize Wheel!
   */
  public spinPrizeWheel(forcedSliceId?: string): PrizeWheelSlice | null {
    if (this.prizeWheelCooldownSec > 0 && !forcedSliceId) return null;
    const slice =
      (forcedSliceId ? PRIZE_WHEEL_SLICES.find((s) => s.id === forcedSliceId) : undefined) ??
      PRIZE_WHEEL_SLICES[Math.floor(Math.random() * PRIZE_WHEEL_SLICES.length)];

    this.prizeWheelCooldownSec = 45;
    const p = this.playerRig.group.position;
    const worldMult = getWorldMultiplier(this.save.activeWorldId);

    if (slice.kind === 'cash') {
      const reward = Math.round(slice.amount * worldMult);
      this.save.cash += reward;
      this.save.totalRevenue += reward;
      this.save.dailyRevenue += reward;
      this.sound.playCash();
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 26);
      this.vfx.spawnFloatingText(p.x, 2.6, p.z, `+$${reward} WHEEL!`, '#22c55e');
      this.pushNotification('Lucky Wheel Win!', `Won +$${reward} Cash Jackpot!`, 'amber');
    } else if (slice.kind === 'fever') {
      this.activateHyperFever(slice.amount);
    } else if (slice.kind === 'restock') {
      for (const def of DEPARTMENT_DEFS) {
        if (this.save.unlockedZones.includes(def.zoneId)) {
          this.save.shelfStock[def.id] = getShelfCapacity(def.id, this.save.upgrades.shelfCapacity);
          if (!def.isArtisan) {
            this.save.warehouseStock[def.id] = (this.save.warehouseStock[def.id] ?? 0) + 15;
          }
        }
      }
      this.sound.playUpgrade();
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 22);
      this.pushNotification('MEGA RESTOCK WIN!', 'Every shelf filled 100% + Bonus Warehouse crates!', 'teal');
    } else if (slice.kind === 'vip_wave') {
      this.events.triggerVipLimoNow();
      this.customers.spawnVipAtRedCarpet(this.save);
      this.customers.spawnVipAtRedCarpet(this.save);
      this.sound.playLevelUp();
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 28);
      this.pushNotification('VIP LIMO WAVE!', '3x-Spend VIP Celebrity Shoppers flooding your mall!', 'amber');
    }

    portalSDK.happytime();
    this.persistSave();
    this.emitHUD();
    return slice;
  }

  private addFever(amount: number): void {
    if (this.feverActiveSec > 0) return;
    const res = computeFeverGain(this.feverPct, amount);
    this.feverPct = res.nextPct;
    if (res.triggered) {
      this.activateHyperFever(15);
    }
  }

  private activateHyperFever(durationSec: number): void {
    this.feverActiveSec = Math.max(this.feverActiveSec, durationSec);
    this.feverPct = 100;
    this.playerRig.setTurboAura(true);
    this.shakeIntensity = 0.45;
    this.sound.playLevelUp();
    portalSDK.happytime();
    const p = this.playerRig.group.position;
    this.vfx.spawnConfettiBurst(p.x, 1.6, p.z, 32);
    this.vfx.spawnFloatingText(p.x, 2.7, p.z, 'HYPER-FEVER 2x!', '#f59e0b');
    this.pushNotification(
      'HYPER-FEVER ACTIVATED!',
      '2x Cash Payouts, 1.55x Speed & Mega Cash Magnet for 15s!',
      'amber',
    );
    this.emitHUD();
  }

  private startRushChallenge(): void {
    const worldMult = getWorldMultiplier(this.save.activeWorldId);
    const rollServe = this.nextChallengeId % 2 === 1;
    const rewardCash = Math.round((rollServe ? 220 : 185) * worldMult);
    const challenge: RushChallengeState = {
      id: this.nextChallengeId++,
      title: rollServe ? 'RUSH CRITIC CHALLENGE' : 'SPEED RESTOCK BLITZ',
      subtitle: rollServe ? 'Serve 3 shoppers or Drive-Thru cars!' : 'Restock 6 shelf items quickly!',
      kind: rollServe ? 'serve' : 'restock',
      current: 0,
      target: rollServe ? 3 : 6,
      rewardCash,
      remainingSec: 28,
      maxSec: 28,
    };
    this.activeChallenge = challenge;
    this.sound.playUnlock();
    this.pushNotification(challenge.title, `${challenge.subtitle} (+$${rewardCash})`, 'amber');
    this.emitHUD();
  }

  private progressChallenge(kind: 'serve' | 'restock', delta: number): void {
    if (!this.activeChallenge || this.activeChallenge.kind !== kind) return;
    this.activeChallenge.current = Math.min(
      this.activeChallenge.target,
      this.activeChallenge.current + delta,
    );
    if (this.activeChallenge.current >= this.activeChallenge.target) {
      const reward = this.activeChallenge.rewardCash;
      const title = this.activeChallenge.title;
      this.activeChallenge = null;
      this.challengeCooldownSec = 36;
      this.save.cash += reward;
      this.save.totalRevenue += reward;
      this.save.dailyRevenue += reward;
      this.gainXp(35);
      this.addFever(30);
      this.sound.playLevelUp();
      portalSDK.happytime();
      const p = this.playerRig.group.position;
      this.vfx.spawnConfettiBurst(p.x, 1.5, p.z, 26);
      this.vfx.spawnFloatingText(p.x, 2.6, p.z, `CHALLENGE +$${reward}!`, '#fbbf24');
      this.pushNotification(`${title} COMPLETE!`, `Earned +$${reward} Bonus & +30% Fever!`, 'green');
    }
  }

  public setMuted(muted: boolean): void {
    this.save.muted = muted;
    this.sound.setMuted(muted);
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

    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.customers.spawnInitialShoppers(this.save, 4);
    this.driveThru.spawnInitialCars();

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

  /**
   * Claim a completed Daily Quest Chest (auto-rolls a brand-new replacement quest)!
   */
  public claimQuestById(questId: string): boolean {
    const res = claimDailyQuestChest(this.save, questId);
    if (!res.claimed) return false;
    this.sound.playLevelUp();
    this.gainXp(res.xp);
    portalSDK.happytime();
    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 0.9, p.z, 0xfbbf24);
    this.pushNotification('Quest Chest Opened!', `+$${res.cash} and +${res.xp} XP!`, 'amber');
    this.persistSave();
    this.emitHUD();
    return true;
  }

  /**
   * Select 1 of 3 Daily Bonus Perks from the End-of-Day Profit Summary Modal to begin Day N+1!
   */
  public selectDailyPerk(perkId: DailyPerkId): void {
    const perk = getPerkDef(perkId);
    if (!perk) return;
    this.save.activeDailyPerk = perkId;

    if (perk.instantCash > 0) {
      const bonus = Math.round(perk.instantCash * getWorldMultiplier(this.save.activeWorldId));
      this.save.cash += bonus;
    }

    this.save.dayNumber += 1;
    this.save.dayTimeSec = 0;
    this.save.dailyRevenue = 0;
    this.save.dailyExpenses = 0;
    this.save.dailyItemsSold = 0;
    this.save.dailyCustomersServed = 0;
    this.daySummary = null;
    this.phase = 'playing';

    this.sound.playUpgrade();
    portalSDK.gameplayStart();
    const p = this.playerRig.group.position;
    this.vfx.spawnUnlockCelebration(p.x, 0.9, p.z, 0x10b981);
    this.pushNotification(`Day ${this.save.dayNumber} Started!`, `Perk: ${perk.title}`, 'green');
    this.persistSave();
    this.emitHUD();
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
    this.persistSave();
    this.emitHUD();
    return true;
  }

  public buyWholesaleCrate(deptId: DepartmentId): boolean {
    const res = orderWholesaleCrate(this.save, deptId);
    if (!res.purchased) {
      this.sound.playError();
      return false;
    }
    this.sound.playPickup();
    const def = getDepartmentDef(deptId);
    const targetDef = def.isArtisan && def.inputDept ? getDepartmentDef(def.inputDept) : def;
    this.vfx.spawnBurst(targetDef.warehouseX, 1.0, targetDef.warehouseZ, targetDef.accentColor, 10);
    this.vfx.spawnFloatingText(
      targetDef.warehouseX,
      2.3,
      targetDef.warehouseZ,
      `+${res.unitsAdded} CRATE`,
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
    this.autoLoaderTimer = 6.0;
    for (const s of [...this.world.spills]) {
      this.world.removeSpill(s.id);
    }
    this.world.hideMysteryCrate();
    this.activeEvent = null;
    this.activeBooster = null;
    this.activeChallenge = null;
    this.daySummary = null;
    this.comboCount = 0;
    this.feverPct = 18;
    this.feverActiveSec = 0;
    this.dashStamina = 100;
    this.dashActiveSec = 0;
    this.ridingScooter = false;
    this.playerRig.setRidingScooter(false);
    this.prizeWheelCooldownSec = 0;
    this.challengeCooldownSec = 24;

    this.crateSpawnTimer = 14;
    this.applyWorldVisuals();
    this.syncWorldFromSave();
    this.customers.spawnInitialShoppers(this.save, 4);
    this.customers.spawnInstantCheckoutShopper(this.save);
    this.driveThru.spawnInitialCars();
    this.persistSave();
    this.phase = 'playing';
    portalSDK.gameplayStart();
    this.emitHUD();
  }

  // ---------------- MAIN LOOP ----------------

  private loop(now: number): void {
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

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
    this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
    this.restockCooldown = Math.max(0, this.restockCooldown - dt);
    this.popupTextCooldown = Math.max(0, this.popupTextCooldown - dt);
    this.boothCooldown = Math.max(0, this.boothCooldown - dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    this.prizeWheelCooldownSec = Math.max(0, this.prizeWheelCooldownSec - dt);
    this.prizeWheelWalkCooldown = Math.max(0, this.prizeWheelWalkCooldown - dt);

    // Rechargeable Turbo Dash stamina
    if (this.dashActiveSec > 0) {
      this.dashActiveSec = Math.max(0, this.dashActiveSec - dt);
    } else {
      this.dashStamina = Math.min(100, this.dashStamina + dt * 24);
    }

    // Hyper-Fever countdown
    if (this.feverActiveSec > 0) {
      this.feverActiveSec = Math.max(0, this.feverActiveSec - dt);
      if (this.feverActiveSec <= 0) {
        this.feverPct = 0;
        if (this.activeBooster?.type !== 'turbo_speed') {
          this.playerRig.setTurboAura(false);
        }
      }
    }

    // 7 Passive Cash Tower Generators (Claw Corner, Arcade, VR Arena, EV Chargers, Pet Spa, Valet, VIP Cinema)!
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

    // Warehouse Robotic Forklift Auto-Loader (+4 crates every 6s to all unlocked raw bays!)
    if (this.save.unlockedZones.includes('warehouse_autoloader')) {
      this.autoLoaderTimer -= dt;
      if (this.autoLoaderTimer <= 0) {
        this.autoLoaderTimer = 6.0;
        let loadedAny = false;
        for (const def of DEPARTMENT_DEFS) {
          if (def.isArtisan || !this.save.unlockedZones.includes(def.zoneId)) continue;
          const cur = this.save.warehouseStock[def.id] ?? 0;
          if (cur < 60) {
            this.save.warehouseStock[def.id] = Math.min(60, cur + 4);
            loadedAny = true;
          }
        }
        if (loadedAny) {
          this.stockVisualsDirty = true;
          this.vfx.spawnBurst(-11.0, 1.2, -12.6, 0x0ea5e9, 8);
          this.vfx.spawnFloatingText(-11.0, 2.5, -12.6, '+AUTO CRATES', '#0ea5e9');
        }
      }
    }

    // Timed Rush Critic Micro-Challenge ticker
    if (this.activeChallenge) {
      this.activeChallenge.remainingSec -= dt;
      if (this.activeChallenge.remainingSec <= 0) {
        this.activeChallenge = null;
        this.challengeCooldownSec = 32;
      }
    } else {
      this.challengeCooldownSec -= dt;
      if (this.challengeCooldownSec <= 0) {
        this.startRushChallenge();
      }
    }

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
        if (this.activeEvent.type === 'delivery_rush') {
          this.world.clearDeliveryPallets();
        }
        this.activeEvent = null;
      }
    }

    if (this.activeBooster) {
      this.activeBooster.remainingSec -= dt;
      if (this.activeBooster.remainingSec <= 0) {
        this.activeBooster = null;
        if (this.feverActiveSec <= 0) {
          this.playerRig.setTurboAura(false);
        }
      }
    }

    // End-of-Day Profit Breakdown & Daily Perk Draft trigger
    this.save.dayTimeSec += dt;
    if (this.save.dayTimeSec >= DAY_LENGTH_SECONDS) {
      this.openDaySummaryNow();
      return;
    }

    // Delivery Truck Express Rush Mini-Event!
    this.deliveryRushTimer -= dt;
    if (this.deliveryRushTimer <= 0 && this.world.deliveryPallets.length === 0) {
      this.triggerDeliveryRushNow();
      this.deliveryRushTimer = 50;
    }

    // Rush Hour event timer
    this.eventTimer -= dt;
    if (this.eventTimer <= 0 && !this.activeEvent) {
      this.activeEvent = {
        type: 'rush_hour',
        title: 'HYPERMARKET RUSH!',
        subtitle: 'Double shopper wave & fast Drive-Thru cars!',
        remainingSec: 22,
        maxSec: 22,
      };
      this.sound.playUnlock();
      this.eventTimer = 58;
    }

    // Mystery Booster Crate spawn timer
    if (!this.world.mysteryCrate.active) {
      this.crateSpawnTimer -= dt;
      if (this.crateSpawnTimer <= 0) {
        this.spawnMysteryCrateNow();
        this.crateSpawnTimer = 34;
      }
    }

    // Floor spills
    this.spillTimer -= dt;
    if (this.spillTimer <= 0 && this.world.spills.length < 2) {
      const spots = [
        { x: -2.6, z: 3.4 },
        { x: 2.8, z: -0.6 },
        { x: -3.2, z: -4.2 },
        { x: -12.4, z: 4.5 },
      ];
      const spot = spots[Math.floor(Math.random() * spots.length)];
      this.world.spawnSpill(spot.x, spot.z);
      this.spillTimer = 32;
    }
    if (this.world.spills.length > 0) {
      this.save.cleanliness = Math.max(52, this.save.cleanliness - dt * 0.28 * this.world.spills.length);
    } else {
      this.save.cleanliness = Math.min(100, this.save.cleanliness + dt * 0.65);
    }

    const fever2x = this.feverActiveSec > 0 || this.activeBooster?.type === 'fever_2x';
    const hasTurbo = this.feverActiveSec > 0 || this.activeBooster?.type === 'turbo_speed';

    this.updatePlayerMovement(dt, hasTurbo);
    this.petRig.update(dt, this.playerRig.group.position, this.playerRig.group.rotation.y);
    this.updateTutorialArrow(dt);
    this.updateArtisanStations(dt);
    this.updatePlayerInteractions(dt, fever2x);

    const checkoutCallbacks = this.getCheckoutCallbacks();
    const eventCallbacks = this.getEventCallbacks();

    this.customers.update(dt, this.save, this.activeEvent?.type === 'rush_hour', fever2x, checkoutCallbacks);
    this.driveThru.update(dt, this.save);
    this.events.update(dt, this.save, this.playerRig.group.position, eventCallbacks);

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
    );

    const p = this.playerRig.group.position;
    const playerNearDoor = Math.hypot(p.x - -1.8, p.z - 9.2) < 2.8;
    this.world.update(dt, playerNearDoor || this.customers.isAnyoneNearDoor());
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

    // Dynamic arcade follow camera + subtle FOV speed zoom + tactile hit-punch shake!
    const targetFov =
      hasTurbo || this.dashActiveSec > 0 || this.ridingScooter || this.events.activeThief ? 48 : 44;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    this.desiredCamPos.set(p.x + 1.8, 15.2, p.z + 15.8);
    this.camera.position.lerp(this.desiredCamPos, Math.min(1, dt * 5.8));

    const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 0.7 : 0;
    this.cameraTarget.set(p.x + shakeX, 0.9 + shakeY, p.z - 1.0);
    this.camera.lookAt(this.cameraTarget);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.14) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }

    this.saveAccum += dt;
    if (this.saveAccum >= 3.0) {
      this.saveAccum = 0;
      this.persistSave();
    }
  }

  private openDaySummaryNow(): void {
    const wages = getDailyStaffWages(this.save.unlockedZones);
    const paidWages = Math.min(this.save.cash, wages);
    this.save.cash -= paidWages;
    this.save.totalExpenses += paidWages;
    const netProfit = Math.round(this.save.dailyRevenue - this.save.dailyExpenses - paidWages);

    this.daySummary = {
      completedDay: this.save.dayNumber,
      worldName: getWorldDef(this.save.activeWorldId).name,
      revenue: Math.round(this.save.dailyRevenue),
      expenses: Math.round(this.save.dailyExpenses),
      staffWages: Math.round(paidWages),
      netProfit,
      customersServed: this.save.dailyCustomersServed,
      itemsSold: this.save.dailyItemsSold,
      perkChoices: rollDailyPerkChoices(this.save.dayNumber),
    };

    this.phase = 'day_summary';
    this.clearMovementInput();
    portalSDK.gameplayStop();
    this.sound.playLevelUp();
    this.persistSave();
    this.emitHUD();
  }

  private triggerDeliveryRushNow(): void {
    this.world.spawnDeliveryPallets();
    this.sound.playCarHorn();
    this.activeEvent = {
      type: 'delivery_rush',
      title: 'DELIVERY TRUCK RUSH!',
      subtitle: 'Grab 3 Golden Express Pallets in the North Warehouse for +Crates & Bonus Tips!',
      remainingSec: 25,
      maxSec: 25,
    };
    this.vfx.spawnBurst(-7.4, 1.4, -14.4, 0xfbbf24, 16);
    this.vfx.spawnFloatingText(-7.4, 2.8, -14.4, 'DELIVERY RUSH!', '#fbbf24');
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
    const p = this.playerRig.group.position;
    this.tutorialGuide.update(dt, p.x, p.z, def.targetX, def.targetZ);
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
      this.pushNotification(
        'Starter Guide Complete!',
        `Opened Starter Chest: +$${TUTORIAL_REWARD_CASH} & +${TUTORIAL_REWARD_XP} XP!`,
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
      onSaleCompleted: (_lane, revenue, items, isVip, satDelta) => {
        this.save.totalRevenue += revenue;
        this.save.dailyRevenue += revenue;
        this.save.customersServed += 1;
        this.save.dailyCustomersServed += 1;
        this.save.itemsSold += items.length;
        this.save.dailyItemsSold += items.length;
        if (isVip) {
          this.save.vipServed += 1;
          const lane = this.world.checkouts[_lane];
          if (lane) this.vfx.spawnConfettiBurst(lane.counterX, 1.5, lane.counterZ, 18);
        }
        for (const deptId of items) {
          this.save.deptUnitsSold[deptId] = (this.save.deptUnitsSold[deptId] ?? 0) + 1;
        }
        this.save.satisfaction = Math.min(100, Math.max(40, this.save.satisfaction + satDelta));
        this.save.reputation = Math.min(1000, this.save.reputation + (isVip ? 16 : 5));
        this.gainXp(isVip ? 28 : 10 + items.length * 2);
        this.addFever(isVip ? 24 : 14);
        this.progressChallenge('serve', 1);
        this.trackQuest('itemsSold', items.length);
        this.advanceTutorialIf(2);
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
        this.addFever(28);
        this.trackQuest('thievesCaught', 1);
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
    this.addFever(16);
    this.progressChallenge('serve', 1);
    this.trackQuest('driveThruServed', 1);
    this.trackQuest('itemsSold', 2);
    this.advanceTutorialIf(2);
  }

  private updatePlayerMovement(dt: number, hasTurbo: boolean): void {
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
    const speed = getPlayerSpeed(
      this.save.upgrades.playerSpeed,
      hasTurbo,
      petSpeed * perkSpeed,
      this.ridingScooter,
      this.dashActiveSec > 0,
    );
    let actualSpeed = 0;

    if (len > 0.05) {
      const mag = Math.min(1, len);
      const nx = vx / len;
      const nz = vz / len;
      actualSpeed = speed * mag;

      const pos = this.playerRig.group.position;
      let nextX = pos.x + nx * actualSpeed * dt;
      let nextZ = pos.z + nz * actualSpeed * dt;

      const b = this.world.storeBounds;
      nextX = Math.max(b.minX, Math.min(b.maxX, nextX));
      nextZ = Math.max(b.minZ, Math.min(b.maxZ, nextZ));

      const colliders = this.world.getActiveColliders();
      for (const box of colliders) {
        const res = resolveCircleAABB(nextX, nextZ, 0.45, box);
        nextX = res.x;
        nextZ = res.z;
      }

      pos.x = nextX;
      pos.z = nextZ;
      this.playerRig.faceDirection(nx, nz, dt);
    }

    this.playerRig.updateAnimation(dt, actualSpeed, this.playerCarry.length > 0);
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

  private updatePlayerInteractions(dt: number, fever2x: boolean): void {
    const p = this.playerRig.group.position;
    const carryCap = getPlayerCarryCapacity(this.save.upgrades.playerCapacity, this.ridingScooter);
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

    // Collect cash towers from all 7 Passive Mall Attractions!
    for (const gen of this.world.generators.values()) {
      if (!gen.unlocked || gen.cashAmount <= 0) continue;
      if (Math.hypot(p.x - gen.def.cashX, p.z - gen.def.cashZ) < vacuumRadius) {
        const amount = this.world.collectGeneratorCash(gen.def.id);
        if (amount > 0) {
          this.collectCashWithJuice(amount, gen.def.cashX, gen.def.cashZ);
        }
      }
    }

    // 1B. LOBBY 3D LUCKY PRIZE WHEEL WALK-UP TRIGGER!
    if (
      this.prizeWheelCooldownSec <= 0 &&
      this.prizeWheelWalkCooldown <= 0 &&
      Math.hypot(p.x - this.world.prizeWheelPos.x, p.z - this.world.prizeWheelPos.z) < 1.85
    ) {
      this.prizeWheelWalkCooldown = 5.0;
      this.callbacks.onPrizeWheelTriggered?.();
    }

    // 2. EXPRESS DELIVERY RUSH GOLDEN PALLETS PICKUP!
    for (const pallet of [...this.world.deliveryPallets]) {
      if (Math.hypot(p.x - pallet.x, p.z - pallet.z) < 1.7) {
        this.world.collectDeliveryPallet(pallet.id);
        const worldMult = getWorldMultiplier(this.save.activeWorldId);
        const expressTip = Math.round(50 * worldMult);
        this.save.cash += expressTip;
        this.save.totalRevenue += expressTip;
        this.save.dailyRevenue += expressTip;
        this.save.warehouseStock.grocery = (this.save.warehouseStock.grocery ?? 0) + 5;
        this.save.warehouseStock.beverages = (this.save.warehouseStock.beverages ?? 0) + 3;
        this.save.deliveryPalletsCollected += 1;
        this.shakeIntensity = 0.35;

        this.sound.playBoosterPickup();
        this.vfx.spawnUnlockCelebration(pallet.x, 0.7, pallet.z, 0xfbbf24);
        this.vfx.spawnFloatingText(pallet.x, 2.3, pallet.z, `+8 CRATES · +$${expressTip}`, '#fbbf24');
        this.gainXp(18);
        this.trackQuest('deliveryPallets', 1);

        if (this.world.deliveryPallets.length === 0 && this.activeEvent?.type === 'delivery_rush') {
          this.activeEvent = null;
          portalSDK.happytime();
          this.pushNotification('Delivery Truck Unloaded!', 'All 3 Express Pallets collected!', 'green');
        }
      }
    }

    // 3. MYSTERY BOOSTER CRATE PICKUP
    if (
      this.world.mysteryCrate.active &&
      Math.hypot(p.x - this.world.mysteryCrate.x, p.z - this.world.mysteryCrate.z) < 1.55
    ) {
      this.collectMysteryCrate();
    }

    let ringActive = false;
    let ringProgress = 0;
    let ringColor = 0x10b981;

    // 4. EXPRESS DRIVE-THRU WINDOW SERVICE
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

    // 6. WAREHOUSE PICKUP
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
          this.addFever(4);
          this.advanceTutorialIf(0);
          this.pickupCooldown = 0.14;
        }
        break;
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
              this.addFever(8);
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
            this.addFever(6);
            this.progressChallenge('restock', 1);
            this.trackQuest('shelvesRestocked', 1);
            this.advanceTutorialIf(1);
            this.restockCooldown = 0.11;
          }
          break;
        }
      }
    }

    // 9. FLOOR SPILL CLEANING
    for (const spill of [...this.world.spills]) {
      if (Math.hypot(p.x - spill.x, p.z - spill.z) < 1.35) {
        this.world.removeSpill(spill.id);
        this.save.spillsCleaned += 1;
        this.save.cleanliness = Math.min(100, this.save.cleanliness + 14);
        this.sound.playClean();
        this.vfx.spawnBurst(spill.x, 0.35, spill.z, 0x38bdf8, 12);
        this.vfx.spawnFloatingText(spill.x, 1.5, spill.z, 'SPARKLING!', '#0ea5e9');
        this.gainXp(12);
      }
    }

    // 10. PHYSICAL WALK-UP BOOTH MATS
    if (this.boothCooldown <= 0) {
      if (Math.hypot(p.x - this.world.upgradeBoothMat.x, p.z - this.world.upgradeBoothMat.z) < 1.1) {
        this.boothCooldown = 6.0;
        this.callbacks.onBoothTriggered?.('upgrades');
      } else if (Math.hypot(p.x - this.world.hrBoothMat.x, p.z - this.world.hrBoothMat.z) < 1.1) {
        this.boothCooldown = 6.0;
        this.callbacks.onBoothTriggered?.('staff');
      }
    }

    // 11. WALK-ON EXPANSION & STAFF HIRE PADS
    for (const pad of this.world.unlockPads.values()) {
      if (!pad.visible) continue;
      if (Math.hypot(p.x - pad.def.x, p.z - pad.def.z) < 1.55) {
        const paidSoFar = this.save.padProgress[pad.def.id] ?? 0;
        const drainRate = Math.max(85, pad.def.cost * 0.95);
        const res = computeUnlockDrain(this.save.cash, paidSoFar, pad.def.cost, drainRate, dt);
        ringActive = true;
        ringProgress = Math.max(0.08, res.newPaid / Math.max(1, pad.def.cost));
        ringColor = pad.def.accentColor;
        if (res.deducted > 0) {
          this.save.cash = res.newCash;
          this.save.totalExpenses += res.deducted;
          this.save.dailyExpenses += res.deducted;
          this.save.padProgress[pad.def.id] = res.newPaid;
          if (Math.random() < 0.25) {
            this.vfx.spawnFlyingCashArc(p.x, 1.0, p.z, pad.def.x, 0.2, pad.def.z);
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

    this.sound.playCash();
    for (let i = 0; i < Math.min(5, Math.max(2, Math.ceil(total / 30))); i++) {
      this.vfx.spawnFlyingCashArc(
        fromX + (Math.random() - 0.5) * 0.6,
        0.5 + i * 0.12,
        fromZ + (Math.random() - 0.5) * 0.4,
        p.x,
        1.1,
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
    this.advanceTutorialIf(3);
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
      this.save.shelfStock[dept.id] = cap;
      if (!dept.isArtisan) {
        this.save.warehouseStock[dept.id] = Math.max(this.save.warehouseStock[dept.id] ?? 0, 14);
      }
    }

    const isWingExpansion = WING_EXPANSION_IDS.includes(zoneId);
    if (isWingExpansion) {
      this.sound.playLevelUp();
      this.shakeIntensity = 0.6;
    } else {
      this.sound.playUnlock();
      this.shakeIntensity = 0.42;
    }
    portalSDK.happytime();
    if (padDef) {
      this.vfx.spawnUnlockCelebration(padDef.x, 0.5, padDef.z, padDef.accentColor);
      if (isWingExpansion) {
        this.vfx.spawnConfettiBurst(padDef.x, 1.8, padDef.z, 34);
      }
      this.vfx.spawnFloatingText(
        padDef.x,
        2.3,
        padDef.z,
        isWingExpansion ? `NEW WING OPEN!` : `${padDef.label} OPEN!`,
        padDef.accentHex,
      );
      this.gainXp(padDef.xpReward);
      const cleanLabel = padDef.label.replace(/^EXPAND:\s*/i, '');
      this.pushNotification(
        isWingExpansion ? `NEW WING OPEN: ${cleanLabel}!` : `${cleanLabel} Unlocked!`,
        padDef.sublabel,
        isWingExpansion ? 'amber' : 'green',
      );
    }

    if (zoneId === 'vehicle_scooter') {
      this.ridingScooter = true;
      this.playerRig.setRidingScooter(true);
    }

    this.advanceTutorialIf(4);
    this.syncWorldFromSave();
    this.persistSave();
    this.emitHUD();
  }

  private syncPlayerCarryVisuals(): void {
    const meshes: THREE.Object3D[] = [];
    const vis = this.playerCarry.slice(0, 7);
    for (const deptId of vis) {
      meshes.push(createProductMesh(deptId));
    }
    this.playerRig.setCarriedVisuals(meshes);
  }

  private gainXp(amount: number): void {
    const res = addExperience(this.save.level, this.save.xp, amount);
    this.save.level = res.level;
    this.save.xp = res.xp;
    if (res.leveledUp) {
      this.sound.playLevelUp();
      portalSDK.happytime();
      const p = this.playerRig.group.position;
      this.vfx.spawnUnlockCelebration(p.x, 1.0, p.z, 0xfbbf24);
      this.pushNotification(
        `Store Level ${this.save.level}!`,
        '+5% retail & Drive-Thru revenue bonus across all wings!',
        'amber',
      );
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
      maxCustomerCapacity: this.customers.getMaxCapacity(this.save),
      driveThruQueueCount: this.driveThru.getWaitingQueueCount(),
      driveThruServed: this.save.driveThruServed,
      artisanCrafted: this.save.artisanCrafted,
      thievesCaught: this.save.thievesCaught,
      deliveryPalletsCollected: this.save.deliveryPalletsCollected,
      activeThiefAlert: Boolean(this.events.activeThief),
      deliveryRushActive: this.world.deliveryPallets.length > 0,
      comboCount: this.comboCount,
      feverPct: Math.round(this.feverPct),
      feverActiveSec: Number(this.feverActiveSec.toFixed(1)),
      dashStaminaPct: Math.round(this.dashStamina),
      isDashing: this.dashActiveSec > 0,
      scooterUnlocked: this.save.unlockedZones.includes('vehicle_scooter'),
      ridingScooter: this.ridingScooter,
      prizeWheelReady: this.prizeWheelCooldownSec <= 0,
      prizeWheelCooldownSec: Math.ceil(this.prizeWheelCooldownSec),
      activeChallenge: this.activeChallenge ? { ...this.activeChallenge } : null,
      arcadeCashPending: this.getTotalGeneratorCash(),
      nextExpansion: getNextExpansionHint(this.save),
      expandedWingCount: WING_EXPANSION_IDS.filter((z) => this.save.unlockedZones.includes(z)).length,
      totalExpandableWings: EXPANSION_PLOT_DEFS.length,
      dailyRevenue: Math.round(this.save.dailyRevenue),
      dailyExpenses: Math.round(this.save.dailyExpenses),
      dailyNetProfit: Math.round(this.save.dailyRevenue - this.save.dailyExpenses),
      totalRevenue: Math.round(this.save.totalRevenue),
      totalExpenses: Math.round(this.save.totalExpenses),
      customersServed: this.save.customersServed,
      itemsSold: this.save.itemsSold,
      shelvesRestocked: this.save.shelvesRestocked,
      spillsCleaned: this.save.spillsCleaned,
      carryingCount: this.playerCarry.length,
      carryingCapacity: getPlayerCarryCapacity(this.save.upgrades.playerCapacity, this.ridingScooter),
      carryingTypes: [...this.playerCarry],
      unlockedZones: [...this.save.unlockedZones],
      unlockedCount: Math.max(0, this.save.unlockedZones.length - 4),
      totalUnlockableCount: UNLOCK_PADS.length,
      departments,
      employees,
      upgrades: { ...this.save.upgrades },
      achievements,
      unclaimedAchievements,
      dailyObjectives: computeDailyObjectives(this.save),
      inventoryAlerts: computeInventoryAlerts(this.save),
      currentObjective: getCurrentObjective(this.save, Boolean(this.events.activeThief)),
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
      activeDailyPerk: this.save.activeDailyPerk,
      daySummary: this.daySummary ? { ...this.daySummary } : null,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      activeBooster: this.activeBooster ? { ...this.activeBooster } : null,
      notification: this.notification ? { ...this.notification } : null,
      muted: this.save.muted,
      musicEnabled: this.save.musicEnabled,
      joystick: { ...this.joystick },
      miniMap,
    };

    this.callbacks.onHUDUpdate(hud);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
