import { midiToFreq, type SongNote } from './playlist';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private flapParity: number = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  // Musical Flap: plays the current song's melody note cleanly with quirky wingbeat snap (or heroic power-chord in God Mode)
  public playMusicalFlap(note: SongNote, godMode = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freq = midiToFreq(note.midi);
    const dur = note.durationSec;

    if (godMode) {
      // Heroic octave + brassy fifth power chord tuned to the song's note
      const lead = ctx.createOscillator();
      const fifth = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      lead.type = 'sawtooth';
      lead.frequency.setValueAtTime(freq, now);

      fifth.type = 'triangle';
      fifth.frequency.setValueAtTime(freq * 1.498, now); // Power fifth

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(freq * 0.5, now); // Octave bass punch

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(4800, freq * 5.2), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.06);

      lead.connect(filter);
      fifth.connect(filter);
      sub.connect(gain);
      filter.connect(gain);
      gain.connect(ctx.destination);

      lead.start(now);
      fifth.start(now);
      sub.start(now);
      lead.stop(now + dur + 0.07);
      fifth.stop(now + dur + 0.07);
      sub.stop(now + dur + 0.07);
      return;
    }

    // Playful haunted marimba / harpsichord-bell note + crisp feathery wing transient
    const body = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    body.type = 'triangle';
    body.frequency.setValueAtTime(freq * 0.97, now);
    body.frequency.exponentialRampToValueAtTime(freq, now + 0.018);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.065, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.72);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, freq * 4.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 1.8), now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.17, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    body.connect(filter);
    filter.connect(gain);
    overtone.connect(overGain);
    overGain.connect(ctx.destination);
    gain.connect(ctx.destination);

    // Subtle soft wing-flap chirp underneath
    const chirp = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(160, now);
    chirp.frequency.exponentialRampToValueAtTime(320, now + 0.04);
    chirpGain.gain.setValueAtTime(0.04, now);
    chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    chirp.connect(chirpGain);
    chirpGain.connect(ctx.destination);

    body.start(now);
    overtone.start(now);
    chirp.start(now);
    body.stop(now + dur + 0.015);
    overtone.stop(now + dur + 0.015);
    chirp.stop(now + 0.05);
  }

  // Fallback non-playlist flap sound (kept for preview/compatibility)
  public playFlap(godMode = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.flapParity = (this.flapParity + 1) % 3;
    const jitter = 0.94 + this.flapParity * 0.06;

    if (godMode) {
      const sub = ctx.createOscillator();
      const brass = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(118 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(56, now + 0.14);

      brass.type = 'sawtooth';
      brass.frequency.setValueAtTime(175 * jitter, now);
      brass.frequency.exponentialRampToValueAtTime(246 * jitter, now + 0.09);
      brass.frequency.exponentialRampToValueAtTime(196, now + 0.16);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      sub.connect(gain);
      brass.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      sub.start(now);
      brass.start(now);
      sub.stop(now + 0.18);
      brass.stop(now + 0.18);
      return;
    }

    const boing = ctx.createOscillator();
    const squawk = ctx.createOscillator();
    const squawkFilter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    boing.type = 'sine';
    boing.frequency.setValueAtTime(215 * jitter, now);
    boing.frequency.exponentialRampToValueAtTime(470 * jitter, now + 0.055);
    boing.frequency.exponentialRampToValueAtTime(275 * jitter, now + 0.13);

    squawk.type = 'sawtooth';
    squawk.frequency.setValueAtTime(340 * jitter, now);
    squawk.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.04);
    squawk.frequency.exponentialRampToValueAtTime(240, now + 0.11);

    squawkFilter.type = 'bandpass';
    squawkFilter.frequency.setValueAtTime(950, now);
    squawkFilter.Q.setValueAtTime(2.5, now);

    const squawkGain = ctx.createGain();
    squawkGain.gain.setValueAtTime(0.055, now);
    squawkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.135);

    boing.connect(gain);
    squawk.connect(squawkFilter);
    squawkFilter.connect(squawkGain);
    squawkGain.connect(ctx.destination);
    gain.connect(ctx.destination);

    boing.start(now);
    squawk.start(now);
    boing.stop(now + 0.14);
    squawk.stop(now + 0.12);
  }

  // Playful spooky church-bell (normal) vs heroic arcade fanfare chime (God Mode)
  public playScore(godMode = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    if (godMode) {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now); // E5
      osc2.frequency.setValueAtTime(987.77, now + 0.045); // B5 heroic chime
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else {
      // Soft spooky-silly ghost bell chime underneath the flap melody
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(587.33, now);
      osc1.frequency.linearRampToValueAtTime(605, now + 0.12);
      osc2.frequency.setValueAtTime(698.46, now + 0.045);
      osc2.frequency.linearRampToValueAtTime(740, now + 0.22);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    }

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now + 0.045);
    osc1.stop(now + 0.37);
    osc2.stop(now + 0.37);
  }

  // Normal mid-air crash: Comic cartoon "BOINK!" + goofy descending slide-whistle spin
  public playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bonk = ctx.createOscillator();
    const bonkGain = ctx.createGain();
    bonk.type = 'triangle';
    bonk.frequency.setValueAtTime(160, now);
    bonk.frequency.exponentialRampToValueAtTime(490, now + 0.05);
    bonk.frequency.exponentialRampToValueAtTime(88, now + 0.19);

    bonkGain.gain.setValueAtTime(0.24, now);
    bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    bonk.connect(bonkGain);
    bonkGain.connect(ctx.destination);

    // Goofy dizzy slide-whistle spinning down
    const slide = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const slideGain = ctx.createGain();

    slide.type = 'sine';
    slide.frequency.setValueAtTime(640, now + 0.04);
    slide.frequency.exponentialRampToValueAtTime(145, now + 0.44);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22, now);
    lfoGain.gain.setValueAtTime(26, now);
    lfo.connect(lfoGain);
    lfoGain.connect(slide.frequency);

    slideGain.gain.setValueAtTime(0.001, now);
    slideGain.gain.linearRampToValueAtTime(0.13, now + 0.06);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    slide.connect(slideGain);
    slideGain.connect(ctx.destination);

    bonk.start(now);
    bonk.stop(now + 0.21);
    slide.start(now + 0.04);
    lfo.start(now + 0.04);
    slide.stop(now + 0.46);
    lfo.stop(now + 0.46);
  }

  // Ground pancake crash: Squishy rubbery "SQUELCH-BOING!"
  public playSplat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const squish = ctx.createOscillator();
    const wobble = ctx.createOscillator();
    const gain = ctx.createGain();

    squish.type = 'sawtooth';
    squish.frequency.setValueAtTime(195, now);
    squish.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    squish.frequency.exponentialRampToValueAtTime(125, now + 0.24);
    squish.frequency.exponentialRampToValueAtTime(68, now + 0.34);

    wobble.type = 'sine';
    wobble.frequency.setValueAtTime(320, now);
    wobble.frequency.exponentialRampToValueAtTime(95, now + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);
    filter.Q.setValueAtTime(5, now);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    squish.connect(filter);
    wobble.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    squish.start(now);
    wobble.start(now);
    squish.stop(now + 0.36);
    wobble.stop(now + 0.36);
  }

  // God Mode collision: Heroic comic-book KA-POW boom + clattering debris + victorious horn ping
  public playSmash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Heavy superhero impact punch
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(165, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    boomGain.gain.setValueAtTime(0.24, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    boom.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.26);

    // 2. Comical flying debris clatter pings
    const debrisNotes = [880, 1240, 660, 1480];
    debrisNotes.forEach((freq, idx) => {
      const ping = ctx.createOscillator();
      const pGain = ctx.createGain();
      const t = now + idx * 0.028;
      ping.type = 'square';
      ping.frequency.setValueAtTime(freq, t);
      ping.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.07);
      pGain.gain.setValueAtTime(0.065, t);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      ping.connect(pGain);
      pGain.connect(ctx.destination);
      ping.start(t);
      ping.stop(t + 0.08);
    });

    // 3. Tiny triumphant heroic horn stinger
    const horn = ctx.createOscillator();
    const hGain = ctx.createGain();
    horn.type = 'triangle';
    horn.frequency.setValueAtTime(392, now + 0.04); // G4 -> C5
    horn.frequency.setValueAtTime(523.25, now + 0.1);
    hGain.gain.setValueAtTime(0.001, now);
    hGain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    horn.connect(hGain);
    hGain.connect(ctx.destination);
    horn.start(now + 0.04);
    horn.stop(now + 0.25);
  }

  // God Mode ground skim-bounce: Heavyweight springy "BOING-THOOM!"
  public playGodBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(62, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.045);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  // Heroic superhero transformation fanfare
  public playPowerUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.042;

      osc.type = idx === notes.length - 1 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.05, t + 0.14);

      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === notes.length - 1 ? 0.28 : 0.15));

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Goofy deflating balloon slide down
  public playPowerDown(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const wobble = ctx.createOscillator();
    const wobbleGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.28);

    wobble.type = 'sine';
    wobble.frequency.setValueAtTime(28, now);
    wobbleGain.gain.setValueAtTime(22, now);
    wobble.connect(wobbleGain);
    wobbleGain.connect(osc.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    wobble.start(now);
    osc.stop(now + 0.3);
    wobble.stop(now + 0.3);
  }

  public playGodTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.055);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}

export const arcadeAudio = new ArcadeAudio();
