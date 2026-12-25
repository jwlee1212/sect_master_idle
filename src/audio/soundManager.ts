class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  suspend() {
    void this.ctx?.suspend().catch(() => {});
  }
  resume() {
    if (!this.muted) void this.ctx?.resume().catch(() => {});
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag: boolean) {
    this.muted = flag;
  }

  isMuted() {
    return this.muted;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  play(name: 'slash' | 'crack' | 'dart' | 'heal' | 'combo' | 'slam' | 'ui') {
    if (name === 'slash') this.tone('triangle', 420, 140, 0.09, 0.05);
    else if (name === 'crack') {
      this.tone('sawtooth', 180, 65, 0.16, 0.09);
      this.tone('square', 620, 260, 0.08, 0.05);
    } else if (name === 'dart') this.tone('sine', 880, 440, 0.07, 0.04);
    else if (name === 'heal') this.tone('sine', 520, 780, 0.18, 0.06);
    else if (name === 'combo') {
      this.tone('triangle', 523, 784, 0.12, 0.08);
      setTimeout(() => this.tone('triangle', 784, 1046, 0.16, 0.08), 85);
    } else if (name === 'slam') this.tone('sawtooth', 120, 42, 0.26, 0.11);
    else this.tone('sine', 640, 760, 0.05, 0.04);
  }
}

export const soundManager = new SoundManager();
