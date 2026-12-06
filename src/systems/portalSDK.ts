/**
 * Official CrazyGames HTML5 SDK v3 Bridge (with Poki & standalone local preview fallback).
 * Implements:
 *  - Async SDK.init() + loadingStart/loadingStop + gameplayStart/gameplayStop + happytime
 *  - Platform audio mute priority (SDK.game.settings.muteAudio + ?muteAudio=true QA parameter)
 *  - Rewarded & cooldown-gated Midgame ads with mandatory pause + mute callbacks
 *  - CrazyGames Cloud Save (SDK.data.getItem/setItem) with resilient localStorage mirroring
 */

export const MIDGAME_AD_COOLDOWN_MS = 180_000; // 3 minutes minimum between natural midgame breaks

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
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
    hasAdblock?: () => Promise<boolean>;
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
  onAdStart: () => void;
  onAdEnd: () => void;
}

export type RewardedAdOutcome = 'rewarded' | 'fallback_preview' | 'error';

export interface SaveProgressComparable {
  unlockedZones: unknown[];
  totalRevenue: number;
  customersServed: number;
  cash: number;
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
 * Pure Cloud Save reconciliation: picks whichever valid snapshot represents more gameplay progress.
 */
export function pickBetterSaveSnapshot<T extends SaveProgressComparable>(
  localSave: T | null,
  cloudSave: T | null,
): T | null {
  if (!localSave && !cloudSave) return null;
  if (!localSave) return cloudSave;
  if (!cloudSave) return localSave;

  const score = (s: T): number =>
    s.unlockedZones.length * 100_000 +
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
  if (isLocalHost && !inIframe) return true;
  return !inIframe && isLocalHost;
}

class PortalSDKBridge {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private crazyGamesActive = false;
  private gameplayActive = false;
  private platformMuted = false;
  private adInProgress = false;
  private lastMidgameAdMs = 0;
  private lastHappytimeMs = 0;
  private sessionStartMs = Date.now();
  private muteListeners = new Set<(platformMuted: boolean) => void>();

  private getCrazyGames(): CrazyGamesSDKv3 | null {
    try {
      const w = typeof window !== 'undefined' ? (window as unknown as { CrazyGames?: { SDK?: CrazyGamesSDKv3 } }) : null;
      return w?.CrazyGames?.SDK ?? null;
    } catch {
      return null;
    }
  }

  private getPoki(): PokiSDKLike | null {
    try {
      const w = typeof window !== 'undefined' ? (window as unknown as { PokiSDK?: PokiSDKLike }) : null;
      return w?.PokiSDK ?? null;
    } catch {
      return null;
    }
  }

  private readQueryMuteAudio(): boolean {
    try {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      return params.get('muteAudio') === 'true' || params.get('muteAudio') === '1';
    } catch {
      return false;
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
        this.initialized = true;
        return;
      }

      // Wait briefly if the async CrazyGames script tag is still attaching on portal hosts
      let sdk = this.getCrazyGames();
      if (!sdk && typeof window !== 'undefined') {
        const isLikelyPortal = /crazygames/i.test(hostname) || /crazygames/i.test(referrer);
        if (isLikelyPortal) {
          for (let attempt = 0; attempt < 15 && !sdk; attempt++) {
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
            this.initialized = true;
            return;
          }

          const env = sdk.environment ?? 'disabled';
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
            sdk.game?.loadingStop?.();
            // If gameplay started while SDK was initializing, flush gameplayStart now
            if (this.gameplayActive && !this.adInProgress) {
              sdk.game?.gameplayStart?.();
            }
          }
        } catch {
          this.crazyGamesActive = false;
        }
      }

      this.initialized = true;
    })();

    return this.initPromise;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public isInsideCrazyGames(): boolean {
    return this.crazyGamesActive && Boolean(this.getCrazyGames());
  }

  public isPlatformMuted(): boolean {
    return this.platformMuted || this.readQueryMuteAudio();
  }

  public isAdPlaying(): boolean {
    return this.adInProgress;
  }

  public onMuteChange(listener: (platformMuted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  public gameplayStart(): void {
    if (this.gameplayActive || this.adInProgress) return;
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
   * Requests a CrazyGames Rewarded Ad (pausing simulation & muting audio cleanly).
   * Falls back to 'fallback_preview' when running outside CrazyGames so local players aren't blocked.
   */
  public requestRewardedAd(hooks: AdLifecycleHooks): Promise<RewardedAdOutcome> {
    if (this.adInProgress) return Promise.resolve('error');
    const sdk = this.getCrazyGames();
    if (!this.crazyGamesActive || !sdk?.ad?.requestAd) {
      return Promise.resolve('fallback_preview');
    }

    this.adInProgress = true;
    let settled = false;
    const finish = (
      resolve: (outcome: RewardedAdOutcome) => void,
      outcome: RewardedAdOutcome,
    ) => {
      if (settled) return;
      settled = true;
      this.adInProgress = false;
      hooks.onAdEnd();
      resolve(outcome);
    };

    return new Promise<RewardedAdOutcome>((resolve) => {
      const safetyTimer = window.setTimeout(() => finish(resolve, 'error'), 45_000);
      try {
        sdk.ad!.requestAd!('rewarded', {
          adStarted: () => {
            this.gameplayStop();
            hooks.onAdStart();
          },
          adFinished: () => {
            window.clearTimeout(safetyTimer);
            finish(resolve, 'rewarded');
          },
          adError: () => {
            window.clearTimeout(safetyTimer);
            finish(resolve, 'error');
          },
        });
      } catch {
        window.clearTimeout(safetyTimer);
        finish(resolve, 'error');
      }
    });
  }

  /**
   * Requests a safe cooldown-gated CrazyGames Midgame Ad at natural break points.
   */
  public requestMidgameAd(
    isOnboardingOrTutorial: boolean,
    isRushHourActive: boolean,
    hooks: AdLifecycleHooks,
  ): Promise<boolean> {
    const elapsedSessionMs = Date.now() - this.sessionStartMs;
    const nowMs = Date.now();
    const ready =
      this.lastMidgameAdMs > 0
        ? isMidgameAdReady(this.lastMidgameAdMs, nowMs, isOnboardingOrTutorial, isRushHourActive)
        : isMidgameAdReady(0, elapsedSessionMs, isOnboardingOrTutorial, isRushHourActive);

    if (!ready || this.adInProgress) return Promise.resolve(false);

    const sdk = this.getCrazyGames();
    this.lastMidgameAdMs = nowMs;
    if (!this.crazyGamesActive || !sdk?.ad?.requestAd) {
      return Promise.resolve(false);
    }

    this.adInProgress = true;
    let settled = false;
    const finish = (resolve: (shown: boolean) => void, shown: boolean) => {
      if (settled) return;
      settled = true;
      this.adInProgress = false;
      hooks.onAdEnd();
      resolve(shown);
    };

    return new Promise<boolean>((resolve) => {
      const safetyTimer = window.setTimeout(() => finish(resolve, false), 35_000);
      try {
        sdk.ad!.requestAd!('midgame', {
          adStarted: () => {
            this.gameplayStop();
            hooks.onAdStart();
          },
          adFinished: () => {
            window.clearTimeout(safetyTimer);
            finish(resolve, true);
          },
          adError: () => {
            window.clearTimeout(safetyTimer);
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
