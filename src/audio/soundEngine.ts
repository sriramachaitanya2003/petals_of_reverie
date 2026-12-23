type SoundKey =
  | 'petal_whoosh'
  | 'paper_rustle'
  | 'page_turn'
  | 'hover_soft'
  | 'ribbon_snip'
  | 'letter_seal';

const BASE = import.meta.env.BASE_URL;

const SOUND_FILES: Record<SoundKey, { url: string; gain: number }> = {
  petal_whoosh: { url: `${BASE}sounds/petal_whoosh.mp3`, gain: 0.34 },
  paper_rustle: { url: `${BASE}sounds/paper_rustle.mp3`, gain: 0.30 },
  page_turn: { url: `${BASE}sounds/page_turn.mp3`, gain: 0.28 },
  hover_soft: { url: `${BASE}sounds/hover_soft.mp3`, gain: 0.14 },
  ribbon_snip: { url: `${BASE}sounds/ribbon_snip.mp3`, gain: 0.32 },
  letter_seal: { url: `${BASE}sounds/letter_seal.mp3`, gain: 0.36 },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loading = false;
  private enabled = false;
  private lastHoverAt = 0;

  isEnabled(): boolean {
    return this.enabled;
  }

  async toggle(): Promise<boolean> {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureContext();
      await this.preloadAll();
      this.play('hover_soft');
    }
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private async preloadAll(): Promise<void> {
    if (this.loading || this.buffers.size === Object.keys(SOUND_FILES).length) return;
    this.loading = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    await Promise.all(
      (Object.keys(SOUND_FILES) as SoundKey[]).map(async (key) => {
        if (this.buffers.has(key)) return;
        try {
          const res = await fetch(SOUND_FILES[key].url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this.buffers.set(key, buf);
        } catch {
          // Graceful silence if audio decode fails
        }
      }),
    );
    this.loading = false;
  }

  play(key: SoundKey, opts?: { rateJitter?: number }): void {
    if (!this.enabled) return;
    if (key === 'hover_soft') {
      const now = performance.now();
      if (now - this.lastHoverAt < 90) return;
      this.lastHoverAt = now;
    }
    const ctx = this.ensureContext();
    const buf = this.buffers.get(key);
    if (!ctx || !buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const jitter = opts?.rateJitter ?? 0.04;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;

    const gain = ctx.createGain();
    gain.gain.value = SOUND_FILES[key].gain;

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  }
}

export const soundEngine = new SoundEngine();
