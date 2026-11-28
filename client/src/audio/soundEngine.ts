import type { SoundEventType } from '../../../shared/types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastHeartbeatAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playEvent(type: SoundEventType): void {
    switch (type) {
      case 'tick':
        this.playTick();
        break;
      case 'skill_good':
        this.playSkillGood();
        break;
      case 'skill_perfect':
        this.playSkillPerfect();
        break;
      case 'skill_fail':
        this.playSkillFail();
        break;
      case 'hit':
        this.playHit();
        break;
      case 'panic':
        this.playPanicKlaxon();
        break;
      case 'lift_bell':
        this.playLiftBell();
        break;
      case 'ability':
        this.playAbility();
        break;
      case 'core_done':
        this.playCoreComplete();
        break;
      case 'capsule':
        this.playCapsule();
        break;
      case 'pickup':
        this.playPickup();
        break;
    }
  }

  public playTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playSkillGood(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 587.33, 'sine', 0, 0.14, 0.14);
    this.tone(ctx, 880, 'sine', 0.06, 0.18, 0.12);
  }

  public playSkillPerfect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 659.25, 'triangle', 0, 0.14, 0.15);
    this.tone(ctx, 987.77, 'triangle', 0.05, 0.18, 0.15);
    this.tone(ctx, 1318.51, 'sine', 0.1, 0.25, 0.16);
  }

  public playSkillFail(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Metallic gear clang
    this.tone(ctx, 185, 'sawtooth', 0, 0.28, 0.18);
    this.tone(ctx, 132, 'square', 0.03, 0.34, 0.15);
  }

  public playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.28);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playPanicKlaxon(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (let i = 0; i < 3; i++) {
      const offset = i * 0.28;
      this.tone(ctx, 440, 'sawtooth', offset, 0.16, 0.13);
      this.tone(ctx, 330, 'sawtooth', offset + 0.1, 0.14, 0.11);
    }
  }

  public playLiftBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 1046.5, 'sine', 0, 0.55, 0.18);
    this.tone(ctx, 1567.98, 'sine', 0.02, 0.6, 0.12);
  }

  public playAbility(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 440, 'triangle', 0, 0.12, 0.12);
    this.tone(ctx, 660, 'triangle', 0.07, 0.16, 0.14);
  }

  public playCoreComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 523.25, 'triangle', 0, 0.18, 0.14);
    this.tone(ctx, 659.25, 'triangle', 0.09, 0.18, 0.14);
    this.tone(ctx, 783.99, 'triangle', 0.18, 0.24, 0.15);
    this.tone(ctx, 1046.5, 'sine', 0.27, 0.35, 0.16);
  }

  public playCapsule(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 740, 'sine', 0, 0.12, 0.12);
    this.tone(ctx, 1108.73, 'sine', 0.07, 0.18, 0.12);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, 587.33, 'triangle', 0, 0.1, 0.12);
    this.tone(ctx, 880, 'triangle', 0.06, 0.12, 0.13);
    this.tone(ctx, 1174.66, 'sine', 0.12, 0.18, 0.13);
  }

  public updateHeartbeat(closestEnemyDist: number): void {
    if (this.muted || closestEnemyDist > 13.5) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const nowMs = performance.now();
    const t = Math.max(0, Math.min(1, 1 - closestEnemyDist / 13.5));
    const intervalMs = 950 - t * 560; // Faster as Unraveled gets closer
    if (nowMs - this.lastHeartbeatAt < intervalMs) return;
    this.lastHeartbeatAt = nowMs;

    const vol = 0.04 + t * 0.13;
    this.tone(ctx, 62, 'sine', 0, 0.11, vol);
    this.tone(ctx, 52, 'sine', 0.14, 0.12, vol * 0.8);
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    type: OscillatorType,
    delay: number,
    duration: number,
    volume: number
  ): void {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
