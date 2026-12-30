/** Every sound is synthesized with WebAudio, so the game ships no audio files. */

export type Sound = "shot" | "hit" | "kill" | "bigkill" | "core" | "pickup" | "wave" | "boss" | "rollback" | "bump" | "over";

const MIN_GAP: Partial<Record<Sound, number>> = { shot: 0.07, hit: 0.04, kill: 0.03, core: 0.12 };
const MUTE_KEY = "cd-sound-muted";

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last: Partial<Record<Sound, number>> = {};
  muted: boolean;

  constructor() {
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { /* storage unavailable */ }
    this.muted = muted;
  }

  /** Call from a user gesture: browsers only allow audio after one. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* storage unavailable */ }
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, endFreq?: number, delay = 0) {
    const ctx = this.ctx!, t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1) {
    const ctx = this.ctx!, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + dur);
  }

  play(name: Sound) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const gap = MIN_GAP[name];
    if (gap && now - (this.last[name] ?? -1) < gap) return;
    this.last[name] = now;
    switch (name) {
      case "shot": this.tone(1100, 0.05, "square", 0.025, 520); break;
      case "hit": this.noise(0.03, 0.05, 3000, 2); break;
      case "kill": this.noise(0.12, 0.16, 900, 0.8); this.tone(320, 0.1, "triangle", 0.08, 90); break;
      case "bigkill": this.noise(0.6, 0.35, 300, 0.6); this.tone(160, 0.6, "sawtooth", 0.15, 30); break;
      case "core": this.tone(110, 0.35, "sine", 0.5, 38); this.noise(0.18, 0.18, 200); break;
      case "bump": this.tone(200, 0.12, "square", 0.08, 90); break;
      case "pickup": [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, "triangle", 0.12, undefined, i * 0.06)); break;
      case "wave": [520, 390, 520, 390].forEach((f, i) => this.tone(f, 0.14, "square", 0.05, undefined, i * 0.16)); break;
      case "boss": [180, 150, 120].forEach((f, i) => this.tone(f, 0.4, "sawtooth", 0.12, f * 0.8, i * 0.35)); break;
      case "rollback": this.tone(180, 0.6, "sawtooth", 0.14, 1400); this.noise(0.5, 0.2, 1200, 0.5); break;
      case "over": [440, 330, 220, 110].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.15, f * 0.9, i * 0.22)); break;
    }
  }
}
