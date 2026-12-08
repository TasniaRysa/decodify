import { bus } from '@/core/EventBus';

const MUTE_KEY = 'decodify.mute.v1';

type OscType = OscillatorType;

/**
 * Web Audio API synthesizer + optional Web Speech API storyteller narration.
 * Zero external audio files required, completely offline-safe, and gracefully
 * silent if Web Audio or speechSynthesis is unavailable.
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private activeNodes: AudioNode[] = [];
  private melodyTimers: number[] = [];

  constructor() {
    this.muted = this.loadMute();
  }

  private loadMute(): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private persistMute(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.persistMute();
    if (this.muted) {
      this.stopMusic();
      this.stopNarration();
    }
    bus.emit('mute:changed', { muted: this.muted });
    return this.muted;
  }

  /** Unlock / resume AudioContext on first user interaction. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) this.ctx = new Ctor();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscType = 'square',
    volume = 0.08,
    delay = 0,
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'suspended') return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
      this.activeNodes.push(osc);
    } catch {
      // ignore audio errors
    }
  }

  playJump(): void {
    this.tone(240, 520, 0.13, 'square', 0.06);
  }

  playSpring(): void {
    this.tone(260, 880, 0.22, 'triangle', 0.09);
  }

  playCoin(): void {
    this.tone(740, 740, 0.06, 'sine', 0.08, 0);
    this.tone(1046, 1046, 0.12, 'sine', 0.08, 0.055);
  }

  playDiamond(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, n, 0.14, 'triangle', 0.09, idx * 0.06));
  }

  playSwordSwing(): void {
    this.tone(520, 170, 0.11, 'sawtooth', 0.07);
  }

  playGravityGun(): void {
    this.tone(180, 620, 0.16, 'sawtooth', 0.07, 0);
    this.tone(420, 260, 0.14, 'sine', 0.06, 0.06);
  }

  playHit(): void {
    this.tone(190, 70, 0.14, 'sawtooth', 0.1);
  }

  playHurt(): void {
    this.tone(260, 95, 0.2, 'sawtooth', 0.1);
  }

  playBossRoar(): void {
    this.tone(130, 55, 0.36, 'sawtooth', 0.11, 0);
    this.tone(95, 45, 0.42, 'triangle', 0.09, 0.08);
  }

  playCheckpointChime(): void {
    this.tone(440, 440, 0.09, 'triangle', 0.08, 0);
    this.tone(554.37, 554.37, 0.09, 'triangle', 0.08, 0.08);
    this.tone(659.25, 659.25, 0.18, 'triangle', 0.09, 0.16);
  }

  playRocketLaunch(): void {
    this.tone(110, 420, 0.65, 'sawtooth', 0.08, 0);
    this.tone(220, 680, 0.55, 'triangle', 0.06, 0.18);
  }

  playLevelComplete(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => this.tone(n, n, 0.16, 'triangle', 0.09, i * 0.09));
  }

  /** Sad minor-key intro melody for the burning village cutscene. */
  playSadIntroMelody(): void {
    this.stopMusic();
    if (this.muted || typeof window === 'undefined') return;
    // Slow A-minor / F-major / D-minor / E-minor motif
    const seq: Array<[number, number, number]> = [
      [0, 440.0, 0.65],
      [700, 392.0, 0.55],
      [1300, 349.23, 0.75],
      [2150, 329.63, 0.9],
      [3300, 293.66, 0.65],
      [4000, 329.63, 0.55],
      [4600, 349.23, 0.7],
      [5400, 329.63, 1.0],
      [6800, 440.0, 0.6],
      [7500, 523.25, 0.6],
      [8200, 493.88, 0.7],
      [9000, 440.0, 0.9],
      [10100, 349.23, 0.8],
      [11000, 329.63, 1.1],
    ];
    for (const [delayMs, freq, dur] of seq) {
      const id = window.setTimeout(() => {
        if (!this.muted) this.tone(freq, freq * 0.99, dur, 'triangle', 0.055);
      }, delayMs);
      this.melodyTimers.push(id);
    }
  }

  playHappyEndingMelody(): void {
    this.stopMusic();
    if (this.muted || typeof window === 'undefined') return;
    const seq: Array<[number, number, number]> = [
      [0, 523.25, 0.3],
      [320, 659.25, 0.3],
      [640, 783.99, 0.45],
      [1150, 659.25, 0.3],
      [1500, 783.99, 0.3],
      [1850, 1046.5, 0.7],
    ];
    for (const [delayMs, freq, dur] of seq) {
      const id = window.setTimeout(() => {
        if (!this.muted) this.tone(freq, freq, dur, 'triangle', 0.07);
      }, delayMs);
      this.melodyTimers.push(id);
    }
  }

  stopMusic(): void {
    if (typeof window !== 'undefined') {
      for (const id of this.melodyTimers) window.clearTimeout(id);
    }
    this.melodyTimers = [];
  }

  /**
   * Short storyteller voiceover using the browser's Web Speech API.
   * Targets a gentle elderly storyteller tone and degrades silently if
   * speechSynthesis is unavailable or muted.
   */
  narrateStory(lines: string[]): void {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();

      const text = lines.join(' ');
      const utter = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.startsWith('en') &&
            /female|woman|grandma|elder|zira|samantha|victoria|karen|hazel|aria|jenny/i.test(
              v.name,
            ),
        ) ?? voices.find((v) => v.lang.startsWith('en'));

      if (preferred) utter.voice = preferred;
      // Gentle, warm elderly storyteller cadence
      utter.rate = 0.92;
      utter.pitch = 0.86;
      utter.volume = 0.85;
      synth.speak(utter);
    } catch {
      // ignore if speechSynthesis is blocked or missing
    }
  }

  stopNarration(): void {
    if (typeof window === 'undefined') return;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }
}

export const sound = new SoundManager();
