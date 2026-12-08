/**
 * Official CrazyGames HTML5 SDK v3 Bridge (with Poki & standalone safe fallback).
 *
 * Key Guarantees:
 * 1. SDK Initialization Recovery:
 *    - Single-flight `SDK.init()` — never calls `SDK.init()` twice while an attempt is in-flight
 *      or after `SDK.init()` has succeeded.
 *    - Never reads any SDK property (`environment`, `game`, `ad`, `data`) before `SDK.init()` resolves.
 *    - Failed attempts (late script arrival, timeout, or rejected `SDK.init()`) are NEVER cached
 *      as initialized (`isInitialized() === false`), allowing safe manual (`retryInit()`) or bounded
 *      automatic retry without leaking duplicate initializations.
 * 2. Basic Launch & Full Launch Monetization:
 *    - Build-time `VITE_CRAZYGAMES_LAUNCH_MODE` defaults to `'basic'`, hiding rewarded-ad CTAs from
 *      Frame 0 without relying on query parameters.
 *    - Transient ad errors (`unfilled`, `adCooldown`, `other`) never permanently disable ads.
 *    - Single-flight ad lock prevents duplicate requests and duplicate reward grants; never grants
 *      rewards without explicit `adFinished`.
 * 3. Lifecycle & Throttle Safety:
 *    - Deduplicated `loadingStart`/`loadingStop` and 1050ms-coalesced `gameplayStart`/`gameplayStop`
 *      matching CrazyGames SDK v3's 1000ms throttle rule.
 * 4. Authoritative Data Module & Deterministic Timestamp-First Conflict Policy:
 *    - Inside CrazyGames, `SDK.data` is authoritative; outside CrazyGames, `localStorage` is used.
 *    - See `resolveSaveConflict()` for the documented timestamp-first conflict policy.
 */

export const MIDGAME_AD_COOLDOWN_MS = 180_000; // 3 minutes minimum between ad breaks

export type CrazyGamesLaunchMode = 'basic' | 'full';

export type SDKInitStatus = 'idle' | 'initializing' | 'ready' | 'standalone' | 'failed';

export type CrazyGamesAdErrorCode =
  | 'adsDisabled'
  | 'unfilled'
  | 'adblock'
  | 'adCooldown'
  | 'other';

export type AdAvailability =
  | 'available'
  | 'disabled_basic_launch'
  | 'adblock'
  | 'unavailable_external';

export interface RewardedAdResult {
  outcome: 'rewarded' | 'disabled' | 'error';
  errorCode?: CrazyGamesAdErrorCode;
  grantId?: number;
}

export interface LifecycleCounts {
  loadingStart: number;
  loadingStop: number;
  gameplayStart: number;
  gameplayStop: number;
}

export interface CloudReadResult {
  ok: boolean;
  value: string | null;
}

interface CrazyGamesAdErrorPayload {
  code?: string;
  message?: string;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown, errorData?: CrazyGamesAdErrorPayload) => void;
}

interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

export interface CrazyGamesSDKv3 {
  environment?: string;
  init?: () => Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
    hasAdblock?: (cb?: (err: unknown, result?: boolean) => void) => Promise<boolean> | void;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
    clear?: () => void;
  };
}

interface PokiSDKLike {
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happyTime?: (intensity?: number) => void;
}

export interface AdLifecycleHooks {
  onAdRequested?: () => void;
  onAdStart: () => void;
  onAdEnd: () => void;
}

export interface SaveProgressComparable {
  unlockedZones: unknown[];
  totalRevenue: number;
  customersServed: number;
  cash: number;
  level?: number;
  upgrades?: Record<string, number>;
  updatedAtMs?: number;
  tutorialStep?: number;
  ownedSkins?: unknown[];
  ownedPets?: unknown[];
  unlockedWorlds?: unknown[];
}

export interface SaveConflictResolution<T> {
  winner: 'cloud' | 'local' | 'none';
  chosen: T | null;
  reason: string;
}

export interface PortalSDKBridgeOptions {
  launchMode?: CrazyGamesLaunchMode;
  scriptWaitTimeoutMs?: number;
  initTimeoutMs?: number;
  adSafetyTimeoutMs?: number;
  maxAutoRetries?: number;
  autoRetryBaseDelayMs?: number;
  getWindow?: () => (Window & { CrazyGames?: { SDK?: CrazyGamesSDKv3 }; PokiSDK?: PokiSDKLike }) | null;
  getDocument?: () => Document | null;
}

/**
 * Resolves the active CrazyGames launch mode.
 * Build-time `VITE_CRAZYGAMES_LAUNCH_MODE` defaults to `'basic'` so Basic Launch builds
 * NEVER expose non-functional rewarded-ad CTAs without depending on query parameters.
 */
export function resolveLaunchMode(
  buildMode?: string,
  search?: string,
): CrazyGamesLaunchMode {
  let mode: CrazyGamesLaunchMode = buildMode?.toLowerCase() === 'full' ? 'full' : 'basic';
  if (search) {
    try {
      const params = new URLSearchParams(search);
      const basicFlag = params.get('basicLaunch') || params.get('adsDisabled');
      const fullFlag = params.get('fullLaunch');
      if (basicFlag === 'true' || basicFlag === '1') {
        mode = 'basic';
      } else if (fullFlag === 'true' || fullFlag === '1') {
        mode = 'full';
      }
    } catch {
      // Ignore malformed search string
    }
  }
  return mode;
}

function readBuildTimeLaunchMode(): string | undefined {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    return env?.VITE_CRAZYGAMES_LAUNCH_MODE;
  } catch {
    return undefined;
  }
}

/**
 * Pure CrazyGames platform mute rule: platform mute ALWAYS overrides in-game unmute.
 */
export function computeEffectiveMute(userMuted: boolean, platformMuted: boolean): boolean {
  return Boolean(userMuted || platformMuted);
}

/**
 * Pure safe midgame ad gate: never interrupts tutorial, Rush Hour, or recent ad breaks.
 */
export function isMidgameAdReady(
  lastMidgameAdMs: number,
  nowMs: number,
  isOnboardingOrTutorial: boolean,
  isRushHourActive: boolean,
): boolean {
  if (isOnboardingOrTutorial || isRushHourActive) return false;
  if (lastMidgameAdMs <= 0) return nowMs >= 90_000;
  return nowMs - lastMidgameAdMs >= MIDGAME_AD_COOLDOWN_MS;
}

/**
 * Normalizes CrazyGames SDK v3 adError(error, errorData) payloads into canonical codes.
 */
export function parseCrazyGamesAdErrorCode(
  error: unknown,
  errorData?: unknown,
): CrazyGamesAdErrorCode {
  const candidates: string[] = [];
  const collect = (v: unknown) => {
    if (!v) return;
    if (typeof v === 'string') {
      candidates.push(v);
    } else if (typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      if (typeof obj.code === 'string') candidates.push(obj.code);
      if (typeof obj.message === 'string') candidates.push(obj.message);
    }
  };
  collect(errorData);
  collect(error);

  const joined = candidates.join(' ').toLowerCase();
  if (joined.includes('adsdisabled') || joined.includes('basiclaunch') || joined.includes('kids')) {
    return 'adsDisabled';
  }
  if (joined.includes('adblock')) return 'adblock';
  if (joined.includes('cooldown')) return 'adCooldown';
  if (joined.includes('unfilled') || joined.includes('no ad')) return 'unfilled';
  return 'other';
}

/**
 * Computes whether rewarded/interstitial ads are genuinely deliverable in the current session.
 */
export function computeAdsAvailability(params: {
  launchMode?: CrazyGamesLaunchMode;
  insideCrazyGames: boolean;
  adsDisabledByPlatform: boolean;
  adblockDetected: boolean;
  forcedBasicLaunchFlag: boolean;
}): AdAvailability {
  if (
    params.launchMode === 'basic' ||
    params.forcedBasicLaunchFlag ||
    params.adsDisabledByPlatform
  ) {
    return 'disabled_basic_launch';
  }
  if (!params.insideCrazyGames) {
    return 'unavailable_external';
  }
  if (params.adblockDetected) {
    return 'adblock';
  }
  return 'available';
}

function computeSaveProgressScore(s: SaveProgressComparable): number {
  const upgradeSum = s.upgrades
    ? Object.values(s.upgrades).reduce((acc, v) => acc + (Number(v) || 0), 0)
    : 0;
  return (
    s.unlockedZones.length * 100_000 +
    upgradeSum * 25_000 +
    (s.level ?? 1) * 5_000 +
    s.customersServed * 1_000 +
    Math.floor(s.totalRevenue) +
    Math.floor(s.cash * 0.1)
  );
}

function normalizeTimestampMs(ts: unknown): number {
  return typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? Math.floor(ts) : 0;
}

/**
 * Strictly parses a raw JSON save payload. Returns `null` on missing, invalid JSON,
 * or non-object payloads so corrupt saves are never mistaken for valid progress.
 */
export function parseRawSaveJson(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Detects an untouched fresh default save so it can NEVER accidentally overwrite real cloud progress.
 */
export function isDefaultEmptySave(save: SaveProgressComparable | null): boolean {
  if (!save) return true;
  const upgradeSum = save.upgrades
    ? Object.values(save.upgrades).reduce((acc, v) => acc + (Number(v) || 0), 0)
    : 0;
  return (
    save.unlockedZones.length === 0 &&
    save.totalRevenue === 0 &&
    save.customersServed === 0 &&
    save.cash <= 35 &&
    (save.level ?? 1) <= 1 &&
    (save.tutorialStep ?? 0) === 0 &&
    upgradeSum === 0 &&
    (save.ownedSkins?.length ?? 1) <= 1 &&
    (save.ownedPets?.length ?? 0) === 0 &&
    (save.unlockedWorlds?.length ?? 1) <= 1
  );
}

/**
 * Deterministic Timestamp-First Cloud <-> Local Save Conflict Policy:
 *
 * 1. Presence checks:
 *    - If both are null -> `'none'` (`both_empty`).
 *    - If only one is valid (e.g., other is missing or corrupt) -> the valid snapshot wins (`cloud_only` / `local_only`).
 * 2. Empty-save protection:
 *    - An untouched default empty local save NEVER overwrites a non-empty Cloud Save (`prevent_empty_local_overwrite`).
 *    - A non-empty local save migrates cleanly into an untouched empty Cloud Save (`migrate_local_to_empty_cloud`).
 * 3. Timestamp-first authority (non-empty vs non-empty):
 *    - When BOTH snapshots have valid `updatedAtMs > 0`:
 *      - Strictly newer `updatedAtMs` ALWAYS wins (`cloud_newer_timestamp` or `local_newer_timestamp`),
 *        even if the older snapshot had a higher progression score (prevents stale overwrite after reset/cross-device play).
 *      - Equal timestamps fall back to progression score (`equal_timestamp_cloud_higher_progress` / `equal_timestamp_local_higher_progress`),
 *        then Cloud-authoritative tie-break (`equal_timestamp_tie_cloud_authoritative`).
 *    - Legacy single-timestamp recovery (one snapshot has `updatedAtMs > 0`, other is legacy `0`):
 *      - Timestamped snapshot wins (`cloud_timestamped_over_legacy_local` / `local_timestamped_over_legacy_cloud`).
 *    - Dual-legacy fallback (both `updatedAtMs === 0`):
 *      - Higher progression score wins (`legacy_cloud_higher_progress` / `legacy_local_higher_progress`),
 *        then Cloud-authoritative tie-break (`legacy_tie_cloud_authoritative`).
 */
export function resolveSaveConflict<T extends SaveProgressComparable>(
  localSave: T | null,
  cloudSave: T | null,
  preferCloudOnTie = true,
): SaveConflictResolution<T> {
  if (!localSave && !cloudSave) {
    return { winner: 'none', chosen: null, reason: 'both_empty' };
  }
  if (!localSave) {
    return { winner: 'cloud', chosen: cloudSave, reason: 'cloud_only' };
  }
  if (!cloudSave) {
    return { winner: 'local', chosen: localSave, reason: 'local_only' };
  }

  const localEmpty = isDefaultEmptySave(localSave);
  const cloudEmpty = isDefaultEmptySave(cloudSave);
  if (localEmpty && !cloudEmpty) {
    return { winner: 'cloud', chosen: cloudSave, reason: 'prevent_empty_local_overwrite' };
  }
  if (!localEmpty && cloudEmpty) {
    return { winner: 'local', chosen: localSave, reason: 'migrate_local_to_empty_cloud' };
  }

  const cloudTs = normalizeTimestampMs(cloudSave.updatedAtMs);
  const localTs = normalizeTimestampMs(localSave.updatedAtMs);
  const cloudScore = computeSaveProgressScore(cloudSave);
  const localScore = computeSaveProgressScore(localSave);

  if (cloudTs > 0 && localTs > 0) {
    if (cloudTs > localTs) {
      return { winner: 'cloud', chosen: cloudSave, reason: 'cloud_newer_timestamp' };
    }
    if (localTs > cloudTs) {
      return { winner: 'local', chosen: localSave, reason: 'local_newer_timestamp' };
    }
    if (cloudScore > localScore) {
      return { winner: 'cloud', chosen: cloudSave, reason: 'equal_timestamp_cloud_higher_progress' };
    }
    if (localScore > cloudScore) {
      return { winner: 'local', chosen: localSave, reason: 'equal_timestamp_local_higher_progress' };
    }
    return preferCloudOnTie
      ? { winner: 'cloud', chosen: cloudSave, reason: 'equal_timestamp_tie_cloud_authoritative' }
      : { winner: 'local', chosen: localSave, reason: 'equal_timestamp_tie_local_authoritative' };
  }

  if (cloudTs > 0 && localTs === 0) {
    return { winner: 'cloud', chosen: cloudSave, reason: 'cloud_timestamped_over_legacy_local' };
  }
  if (localTs > 0 && cloudTs === 0) {
    return { winner: 'local', chosen: localSave, reason: 'local_timestamped_over_legacy_cloud' };
  }

  if (cloudScore > localScore) {
    return { winner: 'cloud', chosen: cloudSave, reason: 'legacy_cloud_higher_progress' };
  }
  if (localScore > cloudScore) {
    return { winner: 'local', chosen: localSave, reason: 'legacy_local_higher_progress' };
  }
  return preferCloudOnTie
    ? { winner: 'cloud', chosen: cloudSave, reason: 'legacy_tie_cloud_authoritative' }
    : { winner: 'local', chosen: localSave, reason: 'legacy_tie_local_authoritative' };
}

/**
 * Backward-compatible helper delegating to deterministic `resolveSaveConflict`.
 */
export function pickBetterSaveSnapshot<T extends SaveProgressComparable>(
  localSave: T | null,
  cloudSave: T | null,
): T | null {
  return resolveSaveConflict(localSave, cloudSave, true).chosen;
}

/**
 * Pure CrazyGames host guard:
 * - Always allow official CrazyGames domains/referrers and direct localhost dev/QA sessions.
 * - Skip SDK handshake when embedded inside unrelated third-party iframes (prevents hanging init).
 */
export function shouldInitCrazyGamesSDK(
  hostname: string,
  referrer: string,
  inIframe: boolean,
): boolean {
  const isCrazyHost =
    /crazygames/i.test(hostname) || /crazygames/i.test(referrer);
  if (isCrazyHost) return true;
  const isLocalHost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  return isLocalHost && !inIframe;
}

export class PortalSDKBridge {
  private initStatus: SDKInitStatus = 'idle';
  private sdkInitSucceeded = false;
  private activeInitPromise: Promise<void> | null = null;
  private inFlightSdkInitPromise: Promise<void> | null = null;
  private autoRetryCount = 0;
  private autoRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private crazyGamesActive = false;
  private environmentName: string = 'standalone';
  private loadingStarted = false;
  private loadingStopped = false;
  private gameplayActive = false;
  private sdkGameplayReportedActive = false;
  private lastGameplayStartSdkMs = 0;
  private lastGameplayStopSdkMs = 0;
  private pendingGameplaySyncTimer: ReturnType<typeof setTimeout> | null = null;
  private lifecycleCounts: LifecycleCounts = {
    loadingStart: 0,
    loadingStop: 0,
    gameplayStart: 0,
    gameplayStop: 0,
  };
  private platformMuted = false;
  private adRequestPending = false;
  private adInProgress = false;
  private adsDisabledByPlatform = false;
  private adblockDetected = false;
  private lastMidgameAdMs = 0;
  private lastHappytimeMs = 0;
  private nextRewardGrantId = 1;
  private sessionStartMs = Date.now();
  private muteListeners = new Set<(platformMuted: boolean) => void>();
  private adsStateListeners = new Set<(availability: AdAvailability) => void>();
  private readyListeners = new Set<() => void>();

  private readonly launchModeOverride?: CrazyGamesLaunchMode;
  private readonly scriptWaitTimeoutMs?: number;
  private readonly initTimeoutMs: number;
  private readonly adSafetyTimeoutMs: number;
  private readonly maxAutoRetries: number;
  private readonly autoRetryBaseDelayMs: number;
  private readonly getWindowFn: () =>
    | (Window & { CrazyGames?: { SDK?: CrazyGamesSDKv3 }; PokiSDK?: PokiSDKLike })
    | null;
  private readonly getDocumentFn: () => Document | null;

  constructor(options: PortalSDKBridgeOptions = {}) {
    this.launchModeOverride = options.launchMode;
    this.scriptWaitTimeoutMs = options.scriptWaitTimeoutMs;
    this.initTimeoutMs = options.initTimeoutMs ?? 5000;
    this.adSafetyTimeoutMs = options.adSafetyTimeoutMs ?? 45_000;
    this.maxAutoRetries = options.maxAutoRetries ?? 2;
    this.autoRetryBaseDelayMs = options.autoRetryBaseDelayMs ?? 1500;
    this.getWindowFn =
      options.getWindow ??
      (() =>
        typeof window !== 'undefined'
          ? (window as Window & { CrazyGames?: { SDK?: CrazyGamesSDKv3 }; PokiSDK?: PokiSDKLike })
          : null);
    this.getDocumentFn =
      options.getDocument ?? (() => (typeof document !== 'undefined' ? document : null));
  }

  private getCrazyGames(): CrazyGamesSDKv3 | null {
    try {
      return this.getWindowFn()?.CrazyGames?.SDK ?? null;
    } catch {
      return null;
    }
  }

  private getPoki(): PokiSDKLike | null {
    try {
      return this.getWindowFn()?.PokiSDK ?? null;
    } catch {
      return null;
    }
  }

  private readQueryFlag(name: string): boolean {
    try {
      const w = this.getWindowFn();
      if (!w?.location?.search) return false;
      const params = new URLSearchParams(w.location.search);
      const val = params.get(name);
      return val === 'true' || val === '1';
    } catch {
      return false;
    }
  }

  private readQueryMuteAudio(): boolean {
    return this.readQueryFlag('muteAudio');
  }

  private isForcedBasicLaunch(): boolean {
    return this.readQueryFlag('basicLaunch') || this.readQueryFlag('adsDisabled');
  }

  public getLaunchMode(): CrazyGamesLaunchMode {
    const search = this.getWindowFn()?.location?.search ?? '';
    if (this.launchModeOverride) {
      return resolveLaunchMode(this.launchModeOverride, search);
    }
    return resolveLaunchMode(readBuildTimeLaunchMode(), search);
  }

  private notifyAdsStateChanged(): void {
    const state = this.getAdsAvailability();
    for (const listener of this.adsStateListeners) {
      try {
        listener(state);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private notifyReady(): void {
    for (const listener of this.readyListeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private setPlatformMuted(muted: boolean): void {
    const next = Boolean(muted || this.readQueryMuteAudio());
    if (this.platformMuted === next) return;
    this.platformMuted = next;
    for (const listener of this.muteListeners) {
      try {
        listener(this.platformMuted);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private waitForCrazyGamesScript(isLikelyPortal: boolean): Promise<CrazyGamesSDKv3 | null> {
    const existing = this.getCrazyGames();
    if (existing) return Promise.resolve(existing);

    const doc = this.getDocumentFn();
    const timeoutMs = this.scriptWaitTimeoutMs ?? (isLikelyPortal ? 4500 : 1500);
    if (timeoutMs <= 0) return Promise.resolve(null);

    let scriptEl: HTMLScriptElement | null = null;
    try {
      if (doc?.scripts) {
        for (let i = 0; i < doc.scripts.length; i++) {
          const s = doc.scripts[i];
          if (s?.src && s.src.includes('crazygames-sdk-v3.js')) {
            scriptEl = s;
            break;
          }
        }
      }
    } catch {
      scriptEl = null;
    }

    if (!scriptEl && !isLikelyPortal) {
      return Promise.resolve(null);
    }

    return new Promise<CrazyGamesSDKv3 | null>((resolve) => {
      let done = false;
      const finish = (sdk: CrazyGamesSDKv3 | null) => {
        if (done) return;
        done = true;
        clearInterval(pollTimer);
        clearTimeout(timeoutTimer);
        if (scriptEl) {
          scriptEl.removeEventListener?.('load', onLoad);
          scriptEl.removeEventListener?.('error', onError);
        }
        resolve(sdk);
      };

      const onLoad = () => finish(this.getCrazyGames());
      const onError = () => finish(null);

      if (scriptEl) {
        scriptEl.addEventListener?.('load', onLoad, { once: true });
        scriptEl.addEventListener?.('error', onError, { once: true });
      }

      const pollTimer = setInterval(() => {
        const sdk = this.getCrazyGames();
        if (sdk) finish(sdk);
      }, 40);

      const timeoutTimer = setTimeout(() => {
        finish(this.getCrazyGames());
      }, timeoutMs);
    });
  }

  private async probeAdblock(sdk: CrazyGamesSDKv3): Promise<boolean> {
    if (!sdk.ad?.hasAdblock) return false;
    try {
      const result = await Promise.race<boolean>([
        new Promise<boolean>((resolve) => {
          try {
            const maybePromise = sdk.ad!.hasAdblock!((err, res) => {
              resolve(!err && Boolean(res));
            });
            if (maybePromise && typeof (maybePromise as Promise<boolean>).then === 'function') {
              (maybePromise as Promise<boolean>)
                .then((res) => resolve(Boolean(res)))
                .catch(() => resolve(false));
            }
          } catch {
            resolve(false);
          }
        }),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1800)),
      ]);
      return result;
    } catch {
      return false;
    }
  }

  private clearAutoRetryTimer(): void {
    if (this.autoRetryTimer) {
      clearTimeout(this.autoRetryTimer);
      this.autoRetryTimer = null;
    }
  }

  private scheduleAutoRetryIfEligible(): void {
    if (this.sdkInitSucceeded || this.initStatus !== 'failed') return;
    if (this.autoRetryCount >= this.maxAutoRetries || this.autoRetryTimer) return;
    const delayMs = this.autoRetryBaseDelayMs * (this.autoRetryCount + 1);
    this.autoRetryCount += 1;
    this.autoRetryTimer = setTimeout(() => {
      this.autoRetryTimer = null;
      if (this.initStatus === 'failed') {
        void this.init();
      }
    }, delayMs);
  }

  private async finalizeResolvedSDK(sdk: CrazyGamesSDKv3): Promise<void> {
    if (this.sdkInitSucceeded) return;
    this.sdkInitSucceeded = true;
    this.clearAutoRetryTimer();

    const env = sdk.environment ?? 'disabled';
    this.environmentName = env;
    this.crazyGamesActive = env !== 'disabled';
    this.initStatus = 'ready';

    if (this.crazyGamesActive) {
      this.loadingStart();
      if (sdk.game?.settings?.muteAudio !== undefined) {
        this.setPlatformMuted(Boolean(sdk.game.settings.muteAudio));
      }
      sdk.game?.addSettingsChangeListener?.((settings) => {
        if (settings && typeof settings.muteAudio === 'boolean') {
          this.setPlatformMuted(settings.muteAudio);
        }
      });
      if (this.getLaunchMode() === 'full') {
        this.adblockDetected = await this.probeAdblock(sdk);
      }
      if (this.gameplayActive && !this.adInProgress && !this.adRequestPending) {
        this.syncGameplayStateToSDK();
      }
    }

    this.notifyAdsStateChanged();
    this.notifyReady();
  }

  /**
   * Initializes CrazyGames SDK v3 with safe recovery & retry:
   * - If already ready or standalone: resolves immediately without re-initializing.
   * - If currently initializing: returns the active in-flight promise (no duplicate `SDK.init()`).
   * - If a previous attempt timed out while `SDK.init()` was still pending: re-awaits the SAME
   *   in-flight `SDK.init()` promise (never invokes `SDK.init()` twice!).
   * - If script arrived late or `SDK.init()` rejected: retries cleanly and never caches failure as ready.
   */
  public init(): Promise<void> {
    if (this.initStatus === 'ready' || this.initStatus === 'standalone') {
      return Promise.resolve();
    }
    if (this.activeInitPromise) {
      return this.activeInitPromise;
    }

    this.clearAutoRetryTimer();
    this.initStatus = 'initializing';
    if (this.sessionStartMs <= 0) {
      this.sessionStartMs = Date.now();
    }
    this.platformMuted = this.readQueryMuteAudio();

    const attemptPromise = (async () => {
      const w = this.getWindowFn();
      const doc = this.getDocumentFn();
      const hostname = w?.location?.hostname ?? '';
      const referrer = doc?.referrer ?? '';
      let inIframe = false;
      try {
        inIframe = Boolean(w && w.self !== w.top);
      } catch {
        inIframe = true;
      }

      if (!shouldInitCrazyGamesSDK(hostname, referrer, inIframe)) {
        this.crazyGamesActive = false;
        this.environmentName = 'standalone';
        this.initStatus = 'standalone';
        this.notifyAdsStateChanged();
        return;
      }

      const isLikelyPortal = /crazygames/i.test(hostname) || /crazygames/i.test(referrer);
      const sdk = await this.waitForCrazyGamesScript(isLikelyPortal);

      if (!sdk || typeof sdk.init !== 'function') {
        this.crazyGamesActive = false;
        this.environmentName = 'script_unavailable';
        this.initStatus = 'failed';
        this.notifyAdsStateChanged();
        this.scheduleAutoRetryIfEligible();
        return;
      }

      try {
        // Reuse existing in-flight SDK.init() promise if a prior attempt timed out while still pending
        if (!this.inFlightSdkInitPromise) {
          this.inFlightSdkInitPromise = Promise.resolve(sdk.init()).then(
            () => {
              // Keep reference until finalized; clears on rejection only
            },
            (err) => {
              this.inFlightSdkInitPromise = null;
              throw err;
            },
          );
        }

        let sdkResolved = false;
        let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
        const raceResult = await Promise.race<'resolved' | 'timeout'>([
          this.inFlightSdkInitPromise.then(() => {
            sdkResolved = true;
            return 'resolved';
          }),
          new Promise<'timeout'>((resolve) => {
            timeoutHandle = setTimeout(() => resolve('timeout'), this.initTimeoutMs);
          }),
        ]);
        if (timeoutHandle) clearTimeout(timeoutHandle);

        // CRITICAL: Never access any SDK properties if SDK.init() has not resolved!
        if (raceResult !== 'resolved' || !sdkResolved) {
          this.crazyGamesActive = false;
          this.environmentName = 'timeout';
          this.initStatus = 'failed';
          this.notifyAdsStateChanged();
          this.scheduleAutoRetryIfEligible();
          return;
        }

        await this.finalizeResolvedSDK(sdk);
      } catch {
        this.inFlightSdkInitPromise = null;
        this.crazyGamesActive = false;
        this.environmentName = 'error';
        this.initStatus = 'failed';
        this.notifyAdsStateChanged();
        this.scheduleAutoRetryIfEligible();
      }
    })();

    this.activeInitPromise = attemptPromise;
    void attemptPromise.finally(() => {
      if (this.activeInitPromise === attemptPromise) {
        this.activeInitPromise = null;
      }
    });

    return attemptPromise;
  }

  /**
   * Explicitly retries initialization if a previous attempt failed (late script, timeout, or rejection).
   * Safe no-op if already initialized (`ready` or `standalone`).
   */
  public async retryInit(): Promise<boolean> {
    if (this.initStatus === 'ready') return true;
    if (this.initStatus === 'standalone') return false;
    await this.init();
    return this.getInitStatus() === 'ready';
  }

  public getInitStatus(): SDKInitStatus {
    return this.initStatus;
  }

  /**
   * Returns true ONLY when SDK initialization succeeded (`ready`) or running intentionally outside
   * CrazyGames (`standalone`). NEVER returns true for a failed/timed-out/unavailable SDK attempt.
   */
  public isInitialized(): boolean {
    return this.initStatus === 'ready' || this.initStatus === 'standalone';
  }

  public getEnvironment(): string {
    return this.environmentName;
  }

  public isInsideCrazyGames(): boolean {
    return this.sdkInitSucceeded && this.crazyGamesActive && Boolean(this.getCrazyGames());
  }

  public getLifecycleCounts(): LifecycleCounts {
    return { ...this.lifecycleCounts };
  }

  public getAdsAvailability(): AdAvailability {
    return computeAdsAvailability({
      launchMode: this.getLaunchMode(),
      insideCrazyGames: this.isInsideCrazyGames(),
      adsDisabledByPlatform: this.adsDisabledByPlatform,
      adblockDetected: this.adblockDetected,
      forcedBasicLaunchFlag: this.isForcedBasicLaunch(),
    });
  }

  public canShowRewardedAds(): boolean {
    return this.getAdsAvailability() === 'available' && !this.adRequestPending && !this.adInProgress;
  }

  public isPlatformMuted(): boolean {
    return this.platformMuted || this.readQueryMuteAudio();
  }

  public isAdPlaying(): boolean {
    return this.adInProgress;
  }

  public isAdBusy(): boolean {
    return this.adRequestPending || this.adInProgress;
  }

  public onMuteChange(listener: (platformMuted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  public onAdsStateChange(listener: (availability: AdAvailability) => void): () => void {
    this.adsStateListeners.add(listener);
    return () => {
      this.adsStateListeners.delete(listener);
    };
  }

  /**
   * Fires when CrazyGames SDK transitions to `'ready'` (including after a late script or timeout retry).
   */
  public onReady(listener: () => void): () => void {
    this.readyListeners.add(listener);
    return () => {
      this.readyListeners.delete(listener);
    };
  }

  public disposeTimers(): void {
    this.clearAutoRetryTimer();
    if (this.pendingGameplaySyncTimer) {
      clearTimeout(this.pendingGameplaySyncTimer);
      this.pendingGameplaySyncTimer = null;
    }
  }

  public loadingStart(): void {
    if (this.loadingStarted || this.loadingStopped || !this.isInsideCrazyGames()) return;
    this.loadingStarted = true;
    this.lifecycleCounts.loadingStart += 1;
    try {
      this.getCrazyGames()?.game?.loadingStart?.();
    } catch {
      // Safe no-op
    }
  }

  public loadingStop(): void {
    if (this.loadingStopped || !this.isInsideCrazyGames()) return;
    if (!this.loadingStarted) {
      this.loadingStart();
    }
    this.loadingStopped = true;
    this.lifecycleCounts.loadingStop += 1;
    try {
      this.getCrazyGames()?.game?.loadingStop?.();
    } catch {
      // Safe no-op
    }
  }

  private syncGameplayStateToSDK(): void {
    if (this.pendingGameplaySyncTimer) {
      clearTimeout(this.pendingGameplaySyncTimer);
      this.pendingGameplaySyncTimer = null;
    }
    if (!this.isInsideCrazyGames() && !this.getPoki()) return;

    const desiredActive = this.gameplayActive && !this.adInProgress && !this.adRequestPending;
    if (desiredActive === this.sdkGameplayReportedActive) return;

    const now = Date.now();
    const minIntervalMs = 1050; // CrazyGames SDK v3 enforces a 1000ms throttle per lifecycle method
    const lastSameCallMs = desiredActive
      ? this.lastGameplayStartSdkMs
      : this.lastGameplayStopSdkMs;
    const elapsed = now - lastSameCallMs;

    if (lastSameCallMs > 0 && elapsed < minIntervalMs) {
      const delay = minIntervalMs - elapsed + 20;
      this.pendingGameplaySyncTimer = setTimeout(() => {
        this.pendingGameplaySyncTimer = null;
        this.syncGameplayStateToSDK();
      }, delay);
      return;
    }

    this.sdkGameplayReportedActive = desiredActive;
    if (desiredActive) {
      this.lastGameplayStartSdkMs = now;
      this.lifecycleCounts.gameplayStart += 1;
      try {
        if (this.isInsideCrazyGames()) {
          this.getCrazyGames()?.game?.gameplayStart?.();
        }
        this.getPoki()?.gameplayStart?.();
      } catch {
        // Safe no-op outside portal environment
      }
    } else {
      this.lastGameplayStopSdkMs = now;
      this.lifecycleCounts.gameplayStop += 1;
      try {
        if (this.isInsideCrazyGames()) {
          this.getCrazyGames()?.game?.gameplayStop?.();
        }
        this.getPoki()?.gameplayStop?.();
      } catch {
        // Safe no-op outside portal environment
      }
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive || this.adInProgress || this.adRequestPending) return;
    this.gameplayActive = true;
    if (!this.sdkInitSucceeded) {
      // Will flush automatically if/when SDK.init() succeeds
      return;
    }
    this.syncGameplayStateToSDK();
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    if (!this.sdkInitSucceeded) {
      return;
    }
    this.syncGameplayStateToSDK();
  }

  public happytime(intensity = 0.85): void {
    if (!this.isInsideCrazyGames() && !this.getPoki()) return;
    const now = Date.now();
    if (now - this.lastHappytimeMs < 1500) return;
    this.lastHappytimeMs = now;
    try {
      if (this.isInsideCrazyGames()) {
        this.getCrazyGames()?.game?.happytime?.();
      }
      this.getPoki()?.happyTime?.(intensity);
    } catch {
      // Safe no-op outside portal environment
    }
  }

  public requestRewardedAd(hooks: AdLifecycleHooks): Promise<RewardedAdResult> {
    if (this.adRequestPending || this.adInProgress) {
      return Promise.resolve({ outcome: 'error', errorCode: 'other' });
    }
    const availability = this.getAdsAvailability();
    const sdk = this.isInsideCrazyGames() ? this.getCrazyGames() : null;
    if (availability !== 'available' || !sdk?.ad?.requestAd) {
      return Promise.resolve({
        outcome: 'disabled',
        errorCode: availability === 'adblock' ? 'adblock' : 'adsDisabled',
      });
    }

    this.adRequestPending = true;
    hooks.onAdRequested?.();
    const grantId = this.nextRewardGrantId++;
    let settled = false;

    const finish = (
      resolve: (result: RewardedAdResult) => void,
      result: RewardedAdResult,
    ) => {
      if (settled) return;
      settled = true;
      this.adRequestPending = false;
      this.adInProgress = false;
      hooks.onAdEnd();
      resolve(result);
    };

    return new Promise<RewardedAdResult>((resolve) => {
      const safetyTimer = setTimeout(
        () => finish(resolve, { outcome: 'error', errorCode: 'other' }),
        this.adSafetyTimeoutMs,
      );
      try {
        sdk.ad!.requestAd!('rewarded', {
          adStarted: () => {
            if (settled) return;
            this.adInProgress = true;
            this.gameplayStop();
            hooks.onAdStart();
          },
          adFinished: () => {
            clearTimeout(safetyTimer);
            this.lastMidgameAdMs = Date.now();
            finish(resolve, { outcome: 'rewarded', grantId });
          },
          adError: (error, errorData) => {
            clearTimeout(safetyTimer);
            const code = parseCrazyGamesAdErrorCode(error, errorData);
            if (code === 'adsDisabled') {
              this.adsDisabledByPlatform = true;
              this.notifyAdsStateChanged();
              finish(resolve, { outcome: 'disabled', errorCode: 'adsDisabled' });
              return;
            }
            if (code === 'adblock') {
              this.adblockDetected = true;
              this.notifyAdsStateChanged();
            }
            finish(resolve, { outcome: 'error', errorCode: code });
          },
        });
      } catch {
        clearTimeout(safetyTimer);
        finish(resolve, { outcome: 'error', errorCode: 'other' });
      }
    });
  }

  public requestMidgameAd(
    isOnboardingOrTutorial: boolean,
    isRushHourActive: boolean,
    hooks: AdLifecycleHooks,
  ): Promise<boolean> {
    if (this.adRequestPending || this.adInProgress) return Promise.resolve(false);
    if (this.getAdsAvailability() !== 'available') return Promise.resolve(false);

    const elapsedSessionMs = Date.now() - this.sessionStartMs;
    const nowMs = Date.now();
    const ready =
      this.lastMidgameAdMs > 0
        ? isMidgameAdReady(this.lastMidgameAdMs, nowMs, isOnboardingOrTutorial, isRushHourActive)
        : isMidgameAdReady(0, elapsedSessionMs, isOnboardingOrTutorial, isRushHourActive);

    if (!ready) return Promise.resolve(false);

    const sdk = this.isInsideCrazyGames() ? this.getCrazyGames() : null;
    if (!sdk?.ad?.requestAd) {
      return Promise.resolve(false);
    }

    this.lastMidgameAdMs = nowMs;
    this.adRequestPending = true;
    hooks.onAdRequested?.();
    let settled = false;

    const finish = (resolve: (shown: boolean) => void, shown: boolean) => {
      if (settled) return;
      settled = true;
      this.adRequestPending = false;
      this.adInProgress = false;
      hooks.onAdEnd();
      resolve(shown);
    };

    return new Promise<boolean>((resolve) => {
      const safetyTimer = setTimeout(
        () => finish(resolve, false),
        Math.min(35_000, this.adSafetyTimeoutMs),
      );
      try {
        sdk.ad!.requestAd!('midgame', {
          adStarted: () => {
            if (settled) return;
            this.adInProgress = true;
            this.gameplayStop();
            hooks.onAdStart();
          },
          adFinished: () => {
            clearTimeout(safetyTimer);
            this.lastMidgameAdMs = Date.now();
            finish(resolve, true);
          },
          adError: (error, errorData) => {
            clearTimeout(safetyTimer);
            const code = parseCrazyGamesAdErrorCode(error, errorData);
            if (code === 'adsDisabled') {
              this.adsDisabledByPlatform = true;
              this.notifyAdsStateChanged();
            } else if (code === 'adblock') {
              this.adblockDetected = true;
              this.notifyAdsStateChanged();
            }
            finish(resolve, false);
          },
        });
      } catch {
        clearTimeout(safetyTimer);
        finish(resolve, false);
      }
    });
  }

  public getLocalItem(key: string): string | null {
    try {
      const w = this.getWindowFn();
      return w?.localStorage ? w.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  public getCloudOnlyItem(key: string): CloudReadResult {
    try {
      if (!this.isInsideCrazyGames()) {
        return { ok: false, value: null };
      }
      const sdk = this.getCrazyGames();
      if (!sdk?.data?.getItem) {
        return { ok: false, value: null };
      }
      const val = sdk.data.getItem(key);
      return { ok: true, value: val !== null && val !== undefined && val !== '' ? val : null };
    } catch {
      return { ok: false, value: null };
    }
  }

  public setAuthoritativeItem(key: string, value: string): 'cloud' | 'local' | 'failed' {
    if (this.isInsideCrazyGames()) {
      const sdk = this.getCrazyGames();
      if (sdk?.data?.setItem) {
        try {
          sdk.data.setItem(key, value);
          return 'cloud';
        } catch {
          // Fall through to localStorage backup on transient SDK write failure
        }
      }
    }
    try {
      const w = this.getWindowFn();
      if (w?.localStorage) {
        w.localStorage.setItem(key, value);
        return 'local';
      }
    } catch {
      // Storage quota or private mode
    }
    return 'failed';
  }

  public removeAuthoritativeItem(key: string): void {
    try {
      if (this.isInsideCrazyGames()) {
        this.getCrazyGames()?.data?.removeItem?.(key);
      }
    } catch {
      // Safe no-op
    }
    try {
      const w = this.getWindowFn();
      w?.localStorage?.removeItem(key);
    } catch {
      // Safe no-op
    }
  }

  public getCloudItem(key: string): string | null {
    const cloud = this.getCloudOnlyItem(key);
    if (cloud.ok && cloud.value !== null) return cloud.value;
    return this.getLocalItem(key);
  }

  public setCloudItem(key: string, value: string): void {
    this.setAuthoritativeItem(key, value);
  }

  public removeCloudItem(key: string): void {
    this.removeAuthoritativeItem(key);
  }
}

export const portalSDK = new PortalSDKBridge();
