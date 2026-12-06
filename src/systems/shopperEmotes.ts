/**
 * Pure randomized shopper comedy emote director & 3-stage impatience escalation engine.
 * Designed for My Perfect Hotel / Pizza Ready! arcade expressiveness with deterministic RNG injection for testing.
 */

export type CharacterEmote =
  | 'none'
  | 'happy_hop'
  | 'victory_flip'
  | 'victory_spin'
  | 'victory_dance'
  | 'line_hop'
  | 'peek_hop'
  | 'shimmy_dance'
  | 'cart_wheelie'
  | 'mop_spin'
  | 'startle_jump'
  | 'catch_pop';

export type CharacterMood =
  | 'normal'
  | 'rush_lean'
  | 'fidget_tap'
  | 'rage_shake'
  | 'mega_rage'
  | 'sleepy_nod';

export type ComicIconType = 'heart' | 'star' | 'anger_vein' | 'sweat' | 'music_note';

export type ImpatienceStage = 0 | 1 | 2 | 3;

export type EmoteAudioCue = 'boing' | 'spin' | 'pop' | 'steam' | 'none';

export interface ShopperEmoteRoll {
  emote: Exclude<CharacterEmote, 'none'>;
  durationSec: number;
  bubbleText: string | null;
  bubbleBg: string;
  bubbleColor: string;
  icon?: ComicIconType;
  audioCue: EmoteAudioCue;
}

export interface ImpatienceVisuals {
  stage: ImpatienceStage;
  mood: CharacterMood;
  blushLevel: number;
  bubbleText: string | null;
  bubbleBg: string;
  bubbleColor: string;
  icon: ComicIconType | null;
  steamRatePerSec: number;
}

interface WeightedOption<T> {
  weight: number;
  value: T;
}

function pickWeightedNonRepeating<T extends { emote: CharacterEmote }>(
  options: WeightedOption<T>[],
  lastEmote: CharacterEmote,
  rng: () => number,
): T {
  const filtered = options.filter((o) => o.value.emote !== lastEmote);
  const pool = filtered.length > 0 ? filtered : options;
  const totalWeight = pool.reduce((sum, o) => sum + o.weight, 0);
  let r = rng() * totalWeight;
  for (const opt of pool) {
    r -= opt.weight;
    if (r <= 0) return opt.value;
  }
  return pool[pool.length - 1].value;
}

/**
 * Computes escalating impatience tier from remaining patience:
 * 0 = Calm (> 70%), 1 = Fidgety (45%–70%), 2 = Heated Rage-Shake (22%–45%), 3 = Full Steam Meltdown (<= 22%).
 */
export function getImpatienceStage(patienceSec: number, maxPatienceSec: number): ImpatienceStage {
  const ratio = patienceSec / Math.max(1, maxPatienceSec);
  if (ratio > 0.7) return 0;
  if (ratio > 0.45) return 1;
  if (ratio > 0.22) return 2;
  return 3;
}

export function getImpatienceVisuals(
  stage: ImpatienceStage,
  isFrontPaying: boolean,
  basketCount: number,
  isVip: boolean,
): ImpatienceVisuals {
  if (stage === 3) {
    return {
      stage: 3,
      mood: 'mega_rage',
      blushLevel: 1.0,
      bubbleText: isFrontPaying ? 'COME ON!!' : 'STEAMING!',
      bubbleBg: '#fecaca',
      bubbleColor: '#991b1b',
      icon: 'anger_vein',
      steamRatePerSec: 3.1,
    };
  }
  if (stage === 2) {
    return {
      stage: 2,
      mood: 'rage_shake',
      blushLevel: 0.55,
      bubbleText: isFrontPaying ? 'HELLO?!' : 'HURRY!',
      bubbleBg: '#fee2e2',
      bubbleColor: '#b91c1c',
      icon: 'sweat',
      steamRatePerSec: 1.35,
    };
  }
  if (stage === 1) {
    return {
      stage: 1,
      mood: 'fidget_tap',
      blushLevel: 0.14,
      bubbleText: isFrontPaying ? (isVip ? 'VIP PAY' : `PAY (${basketCount})`) : null,
      bubbleBg: '#fef3c7',
      bubbleColor: '#92400e',
      icon: null,
      steamRatePerSec: 0,
    };
  }
  return {
    stage: 0,
    mood: 'normal',
    blushLevel: 0,
    bubbleText: isFrontPaying ? (isVip ? 'VIP PAY' : `PAY (${basketCount})`) : null,
    bubbleBg: '#fef3c7',
    bubbleColor: '#92400e',
    icon: null,
    steamRatePerSec: 0,
  };
}

/**
 * Rolls randomized queue idle antics (hopping in line, peeking over shoppers, fidget shimmy, or heated stomps).
 */
export function pickQueueIdleEmote(
  stage: ImpatienceStage,
  lastEmote: CharacterEmote,
  rng: () => number = Math.random,
): ShopperEmoteRoll {
  if (stage >= 2) {
    const angryOptions: WeightedOption<ShopperEmoteRoll>[] = [
      {
        weight: 45,
        value: {
          emote: 'startle_jump',
          durationSec: 0.42,
          bubbleText: stage === 3 ? 'COME ON!!' : 'HEY!!',
          bubbleBg: '#fecaca',
          bubbleColor: '#991b1b',
          icon: stage === 3 ? 'anger_vein' : 'sweat',
          audioCue: 'steam',
        },
      },
      {
        weight: 55,
        value: {
          emote: 'line_hop',
          durationSec: 0.48,
          bubbleText: stage === 3 ? 'SO SLOW!' : 'HELLO?!',
          bubbleBg: '#fee2e2',
          bubbleColor: '#b91c1c',
          icon: 'anger_vein',
          audioCue: 'steam',
        },
      },
    ];
    return pickWeightedNonRepeating(angryOptions, lastEmote, rng);
  }

  const calmOptions: WeightedOption<ShopperEmoteRoll>[] = [
    {
      weight: 38,
      value: {
        emote: 'line_hop',
        durationSec: 0.5,
        bubbleText: 'NEXT?',
        bubbleBg: '#fef9c3',
        bubbleColor: '#854d0e',
        icon: 'music_note',
        audioCue: 'boing',
      },
    },
    {
      weight: 36,
      value: {
        emote: 'peek_hop',
        durationSec: 0.52,
        bubbleText: 'PEEK!',
        bubbleBg: '#e0f2fe',
        bubbleColor: '#075985',
        icon: stage === 1 ? 'sweat' : undefined,
        audioCue: 'boing',
      },
    },
    {
      weight: 26,
      value: {
        emote: 'shimmy_dance',
        durationSec: 0.54,
        bubbleText: 'OOH!',
        bubbleBg: '#f3e8ff',
        bubbleColor: '#6b21a8',
        icon: 'music_note',
        audioCue: 'pop',
      },
    },
  ];
  return pickWeightedNonRepeating(calmOptions, lastEmote, rng);
}

/**
 * Rolls randomized shelf-grab excitement (happy hop, food shimmy wiggle, or excited cart wheelie!).
 */
export function pickShelfGrabEmote(
  isRushHour: boolean,
  isVip: boolean,
  lastEmote: CharacterEmote,
  rng: () => number = Math.random,
): ShopperEmoteRoll {
  const options: WeightedOption<ShopperEmoteRoll>[] = [
    {
      weight: 40,
      value: {
        emote: 'happy_hop',
        durationSec: 0.4,
        bubbleText: isVip ? 'VIP 3x!' : 'YUM!',
        bubbleBg: '#dcfce7',
        bubbleColor: '#15803d',
        icon: 'star',
        audioCue: 'pop',
      },
    },
    {
      weight: 32,
      value: {
        emote: 'shimmy_dance',
        durationSec: 0.48,
        bubbleText: isVip ? 'FANCY!' : 'SCORE!',
        bubbleBg: '#fef3c7',
        bubbleColor: '#b45309',
        icon: 'heart',
        audioCue: 'pop',
      },
    },
    {
      weight: isRushHour || isVip ? 55 : 28,
      value: {
        emote: 'cart_wheelie',
        durationSec: 0.52,
        bubbleText: isRushHour ? 'ZOOM!' : 'MINE!',
        bubbleBg: '#ffedd5',
        bubbleColor: '#c2410c',
        icon: 'star',
        audioCue: 'boing',
      },
    },
  ];
  return pickWeightedNonRepeating(options, lastEmote, rng);
}

/**
 * Rolls randomized post-checkout victory celebrations (360° victory spin, ecstatic backflip, or joyful shimmy dance).
 */
export function pickCheckoutVictoryEmote(
  isVip: boolean,
  lastEmote: CharacterEmote,
  rng: () => number = Math.random,
): ShopperEmoteRoll {
  const options: WeightedOption<ShopperEmoteRoll>[] = [
    {
      weight: 42,
      value: {
        emote: 'victory_spin',
        durationSec: 0.62,
        bubbleText: isVip ? 'VIP STYLE!' : 'WOOHOO!',
        bubbleBg: '#dcfce7',
        bubbleColor: '#15803d',
        icon: 'star',
        audioCue: 'spin',
      },
    },
    {
      weight: 30,
      value: {
        emote: 'victory_flip',
        durationSec: 0.64,
        bubbleText: isVip ? 'LOVED IT!' : '5 STARS!',
        bubbleBg: '#fef3c7',
        bubbleColor: '#b45309',
        icon: 'heart',
        audioCue: 'spin',
      },
    },
    {
      weight: 28,
      value: {
        emote: 'victory_dance',
        durationSec: 0.66,
        bubbleText: 'BEST MART!',
        bubbleBg: '#e0f2fe',
        bubbleColor: '#0369a1',
        icon: 'music_note',
        audioCue: 'boing',
      },
    },
  ];
  return pickWeightedNonRepeating(options, lastEmote, rng);
}

export function getNextQueueEmoteDelay(stage: ImpatienceStage, rng: () => number = Math.random): number {
  if (stage >= 2) {
    return 1.6 + rng() * 1.4;
  }
  return 2.3 + rng() * 2.1;
}
