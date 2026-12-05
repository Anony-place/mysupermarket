/**
 * Lightweight, zero-dependency Portal SDK Bridge for CrazyGames & Poki web portals.
 * Automatically forwards gameplay lifecycle events when running inside a portal iframe,
 * and silently succeeds when running standalone in local dev or preview.
 */

interface CrazyGamesSDKLike {
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
}

interface PokiSDKLike {
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happyTime?: (intensity?: number) => void;
}

class PortalSDKBridge {
  private gameplayActive = false;

  private getCrazyGames(): CrazyGamesSDKLike | null {
    try {
      const w = window as unknown as { CrazyGames?: { SDK?: CrazyGamesSDKLike } };
      return w.CrazyGames?.SDK ?? null;
    } catch {
      return null;
    }
  }

  private getPoki(): PokiSDKLike | null {
    try {
      const w = window as unknown as { PokiSDK?: PokiSDKLike };
      return w.PokiSDK ?? null;
    } catch {
      return null;
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      this.getCrazyGames()?.game?.gameplayStart?.();
      this.getPoki()?.gameplayStart?.();
    } catch {
      // Safe no-op outside portal environment
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      this.getCrazyGames()?.game?.gameplayStop?.();
      this.getPoki()?.gameplayStop?.();
    } catch {
      // Safe no-op outside portal environment
    }
  }

  public happytime(intensity = 0.85): void {
    try {
      this.getCrazyGames()?.game?.happytime?.();
      this.getPoki()?.happyTime?.(intensity);
    } catch {
      // Safe no-op outside portal environment
    }
  }
}

export const portalSDK = new PortalSDKBridge();
