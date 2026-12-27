export class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay policy will unlock on next gesture
      });
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(520 * jitter, 380 * jitter, 0.055, 'triangle', 0.06);
  }

  public playFootstep(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(135 * jitter, 85 * jitter, 0.045, 'sine', 0.028);
  }

  public playTyping(): void {
    const jitter = 0.9 + Math.random() * 0.22;
    this.playTone(760 * jitter, 520 * jitter, 0.028, 'triangle', 0.018);
  }

  public playOpenPanel(): void {
    this.playTone(392, 523.25, 0.08, 'sine', 0.045);
  }

  public playAcceptProject(): void {
    this.playTone(440, 440, 0.08, 'triangle', 0.06, 0);
    this.playTone(587.33, 587.33, 0.12, 'triangle', 0.06, 0.07);
  }

  public playDeliverSuccess(): void {
    this.playTone(523.25, 523.25, 0.11, 'triangle', 0.08, 0);
    this.playTone(659.25, 659.25, 0.11, 'triangle', 0.08, 0.08);
    this.playTone(783.99, 783.99, 0.14, 'triangle', 0.08, 0.16);
    this.playTone(1046.5, 1046.5, 0.24, 'sine', 0.075, 0.24);
  }

  public playBuild(): void {
    this.playTone(190, 95, 0.09, 'triangle', 0.09, 0);
    this.playTone(320, 420, 0.09, 'sine', 0.055, 0.08);
  }

  public playHire(): void {
    this.playTone(392, 392, 0.09, 'sine', 0.065, 0);
    this.playTone(493.88, 493.88, 0.09, 'sine', 0.065, 0.08);
    this.playTone(587.33, 587.33, 0.18, 'triangle', 0.065, 0.16);
  }

  public playWarning(): void {
    this.playTone(320, 240, 0.16, 'sawtooth', 0.035, 0);
    this.playTone(240, 190, 0.18, 'sawtooth', 0.03, 0.14);
  }

  public playQuestComplete(): void {
    this.playTone(587.33, 587.33, 0.1, 'sine', 0.07, 0);
    this.playTone(783.99, 783.99, 0.16, 'triangle', 0.07, 0.08);
  }

  public playLevelUp(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.08, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 783.99, 0.14, 'triangle', 0.085, 0.18);
    this.playTone(1046.5, 1046.5, 0.3, 'sine', 0.09, 0.28);
  }
}
