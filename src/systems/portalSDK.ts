/**
 * Official CrazyGames HTML5 SDK v3 Bridge (with Poki & standalone safe fallback).
 * Strictly compliant with CrazyGames SDK v3 & Basic Launch (ads disabled) requirements:
 *  - Explicit async SDK.init() before touching any SDK sub-module or getter
 *  - loadingStart/loadingStop, gameplayStart/gameplayStop, happytime (throttled)
 *  - Strict platform mute priority (SDK.game.settings.muteAudio + ?muteAudio=true)
 *  - Basic Launch & adblock awareness: detects adsDisabled / adblock / ?basicLaunch=true,
 *    hides non-functional rewarded-ad CTAs, and NEVER grants rewards without adFinished
 *  - Single-flight ad lock prevents duplicate ad requests and duplicate reward grants
 *  - Rewarded ads reset midgame cooldown (~180s) per official CrazyGames ad spacing rules
 *  - CrazyGames Cloud Save (SDK.data) with localStorage mirroring & lossless progress reconciliation
 */

export const MIDGAME_AD_COOLDOWN_MS = 180_000; // 3 minutes minimum between ad breaks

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

interface CrazyGamesSDKv3 {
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
  if (lastMidgameAdMs <= 0) return nowMs >= 90_000; // Wait at least 90s into session before first break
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
 * During CrazyGames Basic Launch (adsDisabled) or outside CrazyGames, returns non-'available'
 * so the UI never displays dead/broken ad buttons.
 */
export function computeAdsAvailability(params: {
  insideCrazyGames: boolean;
  adsDisabledByPlatform: boolean;
  adblockDetected: boolean;
  forcedBasicLaunchFlag: boolean;
}): AdAvailability {
  if (params.forcedBasicLaunchFlag || params.adsDisabledByPlatform) {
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

/**
 * Pure Cloud Save reconciliation: picks whichever valid snapshot represents more gameplay progress.
 */
export function pickBetterSaveSnapshot<T extends SaveProgressComparable>(
  localSave: T | null,
  cloudSave: T | null,
): T | null {
  if (!localSave && !cloudSave) return null;
  if (!localSave) return cloudSave;
  if (!cloudSave) return localSave;

  const upgradeSum = (s: T): number =>
    s.upgrades ? Object.values(s.upgrades).reduce((acc, v) => acc + (Number(v) || 0), 0) : 0;

  const score = (s: T): number =>
    s.unlockedZones.length * 100_000 +
    upgradeSum(s) * 25_000 +
    (s.level ?? 1) * 5_000 +
    s.customersServed * 1_000 +
    Math.floor(s.totalRevenue) +
    Math.floor(s.cash * 0.1);

  return score(cloudSave) > score(localSave) ? cloudSave : localSave;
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

class PortalSDKBridge {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private crazyGamesActive = false;
  private environmentName: string = 'standalone';
  private gameplayActive = false;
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

  private getCrazyGames(): CrazyGamesSDKv3 | null {
    try {
      const w =
        typeof window !== 'undefined'
          ? (window as unknown as { CrazyGames?: { SDK?: CrazyGamesSDKv3 } })
          : null;
      return w?.CrazyGames?.SDK ?? null;
    } catch {
      return null;
    }
  }

  private getPoki(): PokiSDKLike | null {
    try {
      const w =
        typeof window !== 'undefined'
          ? (window as unknown as { PokiSDK?: PokiSDKLike })
          : null;
      return w?.PokiSDK ?? null;
    } catch {
      return null;
    }
  }

  private readQueryFlag(name: string): boolean {
    try {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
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
        new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 1800)),
      ]);
      return result;
    } catch {
      return false;
    }
  }

  /**
   * Initializes CrazyGames SDK v3 asynchronously (safe non-blocking fallback outside portal).
   */
  public init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.sessionStartMs = Date.now();
    this.platformMuted = this.readQueryMuteAudio();

    this.initPromise = (async () => {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
      const referrer = typeof document !== 'undefined' ? document.referrer || '' : '';
      let inIframe = false;
      try {
        inIframe = typeof window !== 'undefined' && window.self !== window.top;
      } catch {
        inIframe = true;
      }

      if (!shouldInitCrazyGamesSDK(hostname, referrer, inIframe)) {
        this.crazyGamesActive = false;
        this.environmentName = 'standalone';
        this.initialized = true;
        this.notifyAdsStateChanged();
        return;
      }

      // Wait briefly if the async CrazyGames script tag is still attaching on portal hosts
      let sdk = this.getCrazyGames();
      if (!sdk && typeof window !== 'undefined') {
        const isLikelyPortal = /crazygames/i.test(hostname) || /crazygames/i.test(referrer);
        if (isLikelyPortal) {
          for (let attempt = 0; attempt < 20 && !sdk; attempt++) {
            await new Promise((r) => window.setTimeout(r, 80));
            sdk = this.getCrazyGames();
          }
        }
      }

      if (sdk && typeof sdk.init === 'function') {
        try {
          let sdkInitResolved = false;
          const initCall = Promise.resolve(sdk.init()).then(() => {
            sdkInitResolved = true;
          });
          await Promise.race([
            initCall,
            new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
          ]);

          // CRITICAL: Never access sdk.environment / sdk.game / sdk.data if sdk.init() did not resolve!
          if (!sdkInitResolved) {
            this.crazyGamesActive = false;
            this.environmentName = 'timeout';
            this.initialized = true;
            this.notifyAdsStateChanged();
            return;
          }

          const env = sdk.environment ?? 'disabled';
          this.environmentName = env;
          this.crazyGamesActive = env !== 'disabled';

          if (this.crazyGamesActive) {
            sdk.game?.loadingStart?.();
            if (sdk.game?.settings?.muteAudio !== undefined) {
              this.setPlatformMuted(Boolean(sdk.game.settings.muteAudio));
            }
            sdk.game?.addSettingsChangeListener?.((settings) => {
              if (settings && typeof settings.muteAudio === 'boolean') {
                this.setPlatformMuted(settings.muteAudio);
              }
            });
            // Non-blocking adblock detection
            this.adblockDetected = await this.probeAdblock(sdk);
            sdk.game?.loadingStop?.();
            // Flush gameplayStart if player entered active gameplay while SDK was initializing
            if (this.gameplayActive && !this.adInProgress) {
              sdk.game?.gameplayStart?.();
            }
          }
        } catch {
          this.crazyGamesActive = false;
          this.environmentName = 'error';
        }
      }

      this.initialized = true;
      this.notifyAdsStateChanged();
    })();

    return this.initPromise;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public getEnvironment(): string {
    return this.environmentName;
  }

  public isInsideCrazyGames(): boolean {
    return this.crazyGamesActive && Boolean(this.getCrazyGames());
  }

  public getAdsAvailability(): AdAvailability {
    return computeAdsAvailability({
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

  public gameplayStart(): void {
    if (this.gameplayActive || this.adInProgress || this.adRequestPending) return;
    this.gameplayActive = true;
    try {
      if (this.crazyGamesActive) {
        this.getCrazyGames()?.game?.gameplayStart?.();
      }
      this.getPoki()?.gameplayStart?.();
    } catch {
      // Safe no-op outside portal environment
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      if (this.crazyGamesActive) {
        this.getCrazyGames()?.game?.gameplayStop?.();
      }
      this.getPoki()?.gameplayStop?.();
    } catch {
      // Safe no-op outside portal environment
    }
  }

  public happytime(intensity = 0.85): void {
    const now = Date.now();
    if (now - this.lastHappytimeMs < 1500) return;
    this.lastHappytimeMs = now;
    try {
      if (this.crazyGamesActive) {
        this.getCrazyGames()?.game?.happytime?.();
      }
      this.getPoki()?.happyTime?.(intensity);
    } catch {
      // Safe no-op outside portal environment
    }
  }

  /**
   * Requests a CrazyGames Rewarded Ad.
   * STRICT RULES:
   *  - Never grants a reward without an explicit SDK `adFinished` callback.
   *  - Single-flight lock prevents duplicate requests & duplicate reward grants.
   *  - During Basic Launch (`adsDisabled` / `?basicLaunch=true`) or adblock, returns `'disabled'` cleanly
   *    and marks ads unavailable so UI hides non-functional ad buttons immediately.
   */
  public requestRewardedAd(hooks: AdLifecycleHooks): Promise<RewardedAdResult> {
    if (this.adRequestPending || this.adInProgress) {
      return Promise.resolve({ outcome: 'error', errorCode: 'other' });
    }
    const availability = this.getAdsAvailability();
    const sdk = this.getCrazyGames();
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
      const safetyTimer = window.setTimeout(
        () => finish(resolve, { outcome: 'error', errorCode: 'other' }),
        45_000,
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
            window.clearTimeout(safetyTimer);
            // Watching a rewarded ad resets the midgame ad cooldown per CrazyGames policy
            this.lastMidgameAdMs = Date.now();
            finish(resolve, { outcome: 'rewarded', grantId });
          },
          adError: (error, errorData) => {
            window.clearTimeout(safetyTimer);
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
        window.clearTimeout(safetyTimer);
        finish(resolve, { outcome: 'error', errorCode: 'other' });
      }
    });
  }

  /**
   * Requests a safe cooldown-gated CrazyGames Midgame Ad at natural break points.
   * Skips cleanly during Basic Launch, adblock, onboarding/tutorial, Rush Hour, or cooldown.
   */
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

    const sdk = this.getCrazyGames();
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
      const safetyTimer = window.setTimeout(() => finish(resolve, false), 35_000);
      try {
        sdk.ad!.requestAd!('midgame', {
          adStarted: () => {
            if (settled) return;
            this.adInProgress = true;
            this.gameplayStop();
            hooks.onAdStart();
          },
          adFinished: () => {
            window.clearTimeout(safetyTimer);
            this.lastMidgameAdMs = Date.now();
            finish(resolve, true);
          },
          adError: (error, errorData) => {
            window.clearTimeout(safetyTimer);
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
        window.clearTimeout(safetyTimer);
        finish(resolve, false);
      }
    });
  }

  /**
   * CrazyGames Cloud Save reader (SDK.data.getItem) with localStorage fallback.
   */
  public getCloudItem(key: string): string | null {
    try {
      const sdk = this.getCrazyGames();
      if (this.crazyGamesActive && sdk?.data?.getItem) {
        const val = sdk.data.getItem(key);
        if (val !== null && val !== undefined && val !== '') return val;
      }
    } catch {
      // Fallback below
    }
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  /**
   * CrazyGames Cloud Save writer (mirrors cleanly to both SDK.data and localStorage).
   */
  public setCloudItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota errors
    }
    try {
      const sdk = this.getCrazyGames();
      if (this.crazyGamesActive && sdk?.data?.setItem) {
        sdk.data.setItem(key, value);
      }
    } catch {
      // Safe no-op if data module unavailable
    }
  }

  public removeCloudItem(key: string): void {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore
    }
    try {
      const sdk = this.getCrazyGames();
      if (this.crazyGamesActive && sdk?.data?.removeItem) {
        sdk.data.removeItem(key);
      }
    } catch {
      // Ignore
    }
  }
}

export const portalSDK = new PortalSDKBridge();
