class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    try {
      const ctx = this.getContext();
      if (!ctx) {
        return;
      }
      const startTime = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // Silencioso si el navegador bloquea AudioContext
    }
  }

  playCorrect(streak: number): void {
    const semitoneBoost = Math.min(6, Math.max(0, streak - 1));
    const ratio = Math.pow(2, semitoneBoost / 12);
    this.playTone(523.25 * ratio, 0.11, 'triangle', 0.14, 0);
    this.playTone(659.25 * ratio, 0.16, 'triangle', 0.16, 0.07);
    if (streak >= 3) {
      this.playTone(783.99 * ratio, 0.18, 'sine', 0.14, 0.14);
    }
  }

  playWrong(): void {
    this.playTone(210, 0.14, 'sawtooth', 0.08, 0);
    this.playTone(165, 0.2, 'triangle', 0.1, 0.09);
  }

  playLifeline(): void {
    this.playTone(587.33, 0.09, 'sine', 0.12, 0);
    this.playTone(880, 0.14, 'sine', 0.12, 0.06);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.22, 'triangle', 0.13, idx * 0.08);
    });
  }
}

export const soundFx = new SoundEngine();
