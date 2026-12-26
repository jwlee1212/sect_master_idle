const tracks = {
  slash: 'sfx/sfx_atk_slash',
  combo: 'sfx/sfx_combo_trigger',
  seal: 'sfx/sfx_ui_gacha_open',
  battle: 'bgm/bgm_bamboo_battle'
} as const;
type Track = keyof typeof tracks;

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  private inactive = false;
  private buffers = new Map<Track, AudioBuffer>();
  private lastHit = -1;

  private async load(ctx: AudioContext, name: Track) {
    const path = 'assets/audio/' + tracks[name] + '.mp3';
    if (!import.meta.env.VITE_AUDIO_FILES?.includes(path)) return;
    try {
      const res = await fetch('./' + path);
      if (!res.ok) return;
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      this.buffers.set(name, buffer);
      if (name === 'battle') this.start(ctx, buffer, true);
    } catch {
      // A missing or unsupported file keeps the built-in effects available.
    }
  }

  private start(ctx: AudioContext, buffer: AudioBuffer, loop = false) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = loop ? 0.16 : 0.56;
    source.buffer = buffer;
    source.loop = loop;
    source.connect(gain).connect(ctx.destination);
    source.start();
  }

  suspend() {
    this.inactive = true;
    void this.ctx?.suspend().catch(() => {});
  }
  resume() {
    this.inactive = false;
    if (!this.muted) void this.ctx?.resume().catch(() => {});
  }

  unlock() {
    if (this.muted || this.inactive) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        for (const name of Object.keys(tracks) as Track[]) void this.load(this.ctx, name);
      }
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag: boolean) {
    this.muted = flag;
    if (flag) void this.ctx?.suspend().catch(() => {});
    else this.unlock();
  }

  isMuted() {
    return this.muted;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number) {
    if (this.muted || this.inactive || !this.ctx) return;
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

  play(name: 'slash' | 'crack' | 'dart' | 'heal' | 'combo' | 'slam' | 'ui' | 'seal') {
    if (this.inactive || this.muted || !this.ctx) return;
    if (name === 'slash') {
      if (this.ctx.currentTime - this.lastHit < 0.12) return;
      this.lastHit = this.ctx.currentTime;
    }
    if (name === 'slash' || name === 'combo' || name === 'seal') {
      const sample = this.buffers.get(name);
      if (sample) return this.start(this.ctx, sample);
      if (name === 'seal') name = 'combo';
    }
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
