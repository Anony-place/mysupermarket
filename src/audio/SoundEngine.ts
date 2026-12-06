/**
 * Procedural Web Audio synthesizer for MY SUPER MART Mega-Plaza:
 * Barcode scanner beeps, cash registers, car horns, bakery oven dings,
 * shoplifter alert siren, tackle punch, booster powerups, and cheerful mall BGM.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private emoteLastPlayedMs: Record<string, number> = {};

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    this.syncMusicLoop();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMusicLoop();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncMusicLoop();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delaySec = 0,
    endFreq?: number,
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPickup(): void {
    this.playTone(460, 0.08, 'sine', 0.06, 0, 680);
  }

  public playRestock(): void {
    this.playTone(340, 0.07, 'triangle', 0.06, 0, 520);
  }

  public playScannerBeep(): void {
    this.playTone(1360, 0.065, 'square', 0.04, 0);
  }

  public playCash(): void {
    this.playTone(784, 0.09, 'triangle', 0.075, 0);
    this.playTone(1046.5, 0.14, 'triangle', 0.08, 0.065);
    this.playTone(1568, 0.18, 'sine', 0.055, 0.13);
  }

  public playCarHorn(): void {
    this.playTone(415, 0.11, 'sawtooth', 0.032, 0);
    this.playTone(523, 0.11, 'sawtooth', 0.028, 0);
    this.playTone(415, 0.14, 'sawtooth', 0.032, 0.14);
    this.playTone(523, 0.14, 'sawtooth', 0.028, 0.14);
  }

  public playOvenDing(): void {
    this.playTone(1760, 0.24, 'sine', 0.07, 0);
    this.playTone(2349, 0.22, 'sine', 0.045, 0.05);
  }

  public playThiefAlarm(): void {
    this.playTone(620, 0.12, 'square', 0.035, 0, 880);
    this.playTone(880, 0.12, 'square', 0.035, 0.14, 620);
  }

  public playThiefTackle(): void {
    this.playTone(160, 0.14, 'sawtooth', 0.09, 0, 70);
    this.playTone(523.25, 0.1, 'triangle', 0.08, 0.08);
    this.playTone(783.99, 0.16, 'triangle', 0.085, 0.16);
  }

  public playBoosterPickup(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => this.playTone(n, 0.12, 'sine', 0.07, idx * 0.055));
  }

  public playClean(): void {
    this.playTone(580, 0.12, 'sine', 0.055, 0, 920);
  }

  public playUnlock(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.16, 'triangle', 0.08, idx * 0.075);
    });
  }

  public playUpgrade(): void {
    this.playTone(440, 0.09, 'triangle', 0.07, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.075, 0.07);
    this.playTone(880, 0.16, 'sine', 0.07, 0.14);
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.085, idx * 0.08);
    });
  }

  public playClick(): void {
    this.playTone(560, 0.045, 'sine', 0.05, 0);
  }

  public playError(): void {
    this.playTone(210, 0.14, 'sawtooth', 0.04, 0, 155);
  }

  private canPlayEmoteCue(cue: string, cooldownMs: number): boolean {
    const now = performance.now();
    const prev = this.emoteLastPlayedMs[cue] ?? 0;
    if (now - prev < cooldownMs) return false;
    this.emoteLastPlayedMs[cue] = now;
    return true;
  }

  /** Subtle cartoon spring boing for line hops & cart wheelies (anti-spam gated). */
  public playEmoteBoing(): void {
    if (!this.canPlayEmoteCue('boing', 950)) return;
    this.playTone(280, 0.13, 'sine', 0.042, 0, 560);
    this.playTone(540, 0.09, 'triangle', 0.028, 0.08, 420);
  }

  /** Playful rising arpeggio twirl for checkout victory spins & backflips. */
  public playEmoteSpin(): void {
    if (!this.canPlayEmoteCue('spin', 900)) return;
    this.playTone(523.25, 0.08, 'triangle', 0.048, 0, 659.25);
    this.playTone(698.46, 0.09, 'sine', 0.045, 0.06, 1046.5);
  }

  /** Crisp bubble pop for excited shelf-grab shimmies. */
  public playEmotePop(): void {
    if (!this.canPlayEmoteCue('pop', 850)) return;
    this.playTone(420, 0.065, 'sine', 0.04, 0, 760);
  }

  /** Comical soft steam-kettle puff for escalating shopper rage. */
  public playEmoteSteam(): void {
    if (!this.canPlayEmoteCue('steam', 1500)) return;
    this.playTone(290, 0.11, 'sawtooth', 0.025, 0, 175);
    this.playTone(360, 0.09, 'triangle', 0.022, 0.07, 210);
  }

  /** Crisp bag-scoop pop when grabbing floor litter into a trash bag stack. */
  public playLitterScoop(): void {
    this.playTone(390, 0.075, 'sine', 0.055, 0, 620);
  }

  /** Satisfying lid-thunk & whoosh when dumping unwanted crates or trash bags into a Trash Bin. */
  public playTrashDump(isTipReward = false): void {
    this.playTone(260, 0.09, 'triangle', 0.065, 0, 145);
    if (isTipReward) {
      this.playTone(698.46, 0.09, 'sine', 0.055, 0.05, 1046.5);
    }
  }

  /** Gentle retail 2-note entrance chime when automatic sliding glass doors glide open (anti-spam gated). */
  public playDoorChime(): void {
    if (!this.canPlayEmoteCue('door_chime', 2400)) return;
    this.playTone(880, 0.11, 'sine', 0.028, 0);
    this.playTone(659.25, 0.16, 'sine', 0.024, 0.1);
  }

  private syncMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.muted || !this.musicEnabled || !this.ctx) return;

    const melody = [
      523.25, 659.25, 783.99, 659.25, 587.33, 739.99, 880.0, 739.99,
      659.25, 783.99, 987.77, 783.99, 523.25, 659.25, 783.99, 1046.5,
    ];
    const bass = [261.63, 261.63, 293.66, 293.66, 329.63, 329.63, 261.63, 196.0];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const note = melody[this.stepIndex % melody.length];
      this.playTone(note, 0.24, 'sine', 0.017, 0);
      if (this.stepIndex % 2 === 0) {
        const b = bass[Math.floor(this.stepIndex / 2) % bass.length];
        this.playTone(b, 0.36, 'triangle', 0.014, 0);
      }
      this.stepIndex += 1;
    }, 390);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
