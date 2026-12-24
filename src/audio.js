const MUTE_STORAGE_KEY = 'elzagame:muted';
const MUSIC_MUTE_STORAGE_KEY = 'elzagame:musicMuted';
const DEFAULT_MUSIC_SRC = new URL('../assets/szarnyalj.mp3', import.meta.url).href;

export class SoundFX {
  constructor(musicSrc = DEFAULT_MUSIC_SRC) {
    this.ctx = null;
    this.hoofNoiseBuffer = null;
    this.muted = this.#loadFlag(MUTE_STORAGE_KEY);
    this.musicMuted = this.#loadFlag(MUSIC_MUTE_STORAGE_KEY);
    this.wasPlayingBeforeHide = false;

    if (typeof Audio === 'function') {
      this.music = new Audio(musicSrc);
      this.music.loop = true;
      this.music.preload = 'auto';
      this.music.volume = 0.45;
      this.music.muted = this.musicMuted;
    } else {
      this.music = null;
    }
  }

  #loadFlag(key) {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  }

  #saveFlag(key, value) {
    try {
      localStorage.setItem(key, value ? '1' : '0');
    } catch {
      // Ignore storage errors in private/restricted environments.
    }
  }

  isMuted() {
    return this.muted;
  }

  isMusicMuted() {
    return this.musicMuted;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.#saveFlag(MUTE_STORAGE_KEY, this.muted);
    return this.muted;
  }

  startMusic() {
    if (!this.music || this.musicMuted) {
      return;
    }
    this.music.muted = false;
    if (this.music.paused) {
      const result = this.music.play();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    }
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    this.#saveFlag(MUSIC_MUTE_STORAGE_KEY, this.musicMuted);
    if (this.music) {
      this.music.muted = this.musicMuted;
      if (this.musicMuted) {
        this.music.pause();
      } else {
        this.startMusic();
      }
    }
    return this.musicMuted;
  }

  setPageHidden(hidden) {
    if (!this.music) {
      return;
    }
    if (hidden) {
      this.wasPlayingBeforeHide = !this.music.paused && !this.musicMuted;
      if (this.wasPlayingBeforeHide) {
        this.music.pause();
      }
    } else if (this.wasPlayingBeforeHide && !this.musicMuted) {
      this.wasPlayingBeforeHide = false;
      this.startMusic();
    } else {
      this.wasPlayingBeforeHide = false;
    }
  }

  unlock() {
    this.startMusic();
    if (this.muted) {
      return;
    }
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  #playTone({
    type = 'sine',
    startFreq,
    endFreq,
    duration,
    gain = 0.08,
    delay = 0,
  }) {
    if (this.muted) {
      return;
    }
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.#playTone({
      type: 'sine',
      startFreq: 540,
      endFreq: 720,
      duration: 0.07,
      gain: 0.045,
    });
  }

  playJump(jumpNumber = 1) {
    if (jumpNumber >= 2) {
      this.#playTone({
        type: 'triangle',
        startFreq: 520,
        endFreq: 980,
        duration: 0.16,
        gain: 0.08,
      });
      this.#playTone({
        type: 'sine',
        startFreq: 780,
        endFreq: 1320,
        duration: 0.18,
        gain: 0.05,
        delay: 0.04,
      });
      return;
    }

    this.#playTone({
      type: 'triangle',
      startFreq: 340,
      endFreq: 660,
      duration: 0.13,
      gain: 0.08,
    });
  }

  playLand() {
    this.#playTone({
      type: 'sine',
      startFreq: 150,
      endFreq: 85,
      duration: 0.075,
      gain: 0.045,
    });
  }

  #getHoofNoiseBuffer() {
    if (this.hoofNoiseBuffer && this.hoofNoiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.hoofNoiseBuffer;
    }
    const duration = 0.045;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      const decay = 1 - i / sampleCount;
      channel[i] = (Math.random() * 2 - 1) * decay * decay;
    }
    this.hoofNoiseBuffer = buffer;
    return buffer;
  }

  playHoofbeat(stepIndex = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime;
    const profile =
      stepIndex === 0
        ? { filterFreq: 520, noiseGain: 0.028, thumpStart: 135, thumpEnd: 68, thumpGain: 0.022 }
        : stepIndex === 2
          ? { filterFreq: 680, noiseGain: 0.02, thumpStart: 155, thumpEnd: 78, thumpGain: 0.015 }
          : { filterFreq: 600, noiseGain: 0.024, thumpStart: 145, thumpEnd: 72, thumpGain: 0.018 };

    // Soft filtered noise "clop"
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.#getHoofNoiseBuffer();

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(profile.filterFreq, now);
    filter.Q.setValueAtTime(4.5, now);

    const noiseEnv = this.ctx.createGain();
    noiseEnv.gain.setValueAtTime(profile.noiseGain, now);
    noiseEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    noise.connect(filter);
    filter.connect(noiseEnv);
    noiseEnv.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.045);

    // Subtle low hoof thump
    const osc = this.ctx.createOscillator();
    const oscEnv = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(profile.thumpStart, now);
    osc.frequency.exponentialRampToValueAtTime(profile.thumpEnd, now + 0.04);

    oscEnv.gain.setValueAtTime(0.0001, now);
    oscEnv.gain.linearRampToValueAtTime(profile.thumpGain, now + 0.006);
    oscEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(oscEnv);
    oscEnv.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playCollect() {
    this.#playTone({
      type: 'triangle',
      startFreq: 587,
      endFreq: 610,
      duration: 0.09,
      gain: 0.06,
      delay: 0,
    });
    this.#playTone({
      type: 'triangle',
      startFreq: 880,
      endFreq: 910,
      duration: 0.1,
      gain: 0.065,
      delay: 0.055,
    });
    this.#playTone({
      type: 'square',
      startFreq: 1175,
      endFreq: 1210,
      duration: 0.14,
      gain: 0.04,
      delay: 0.11,
    });
  }

  playDash() {
    this.#playTone({
      type: 'sawtooth',
      startFreq: 240,
      endFreq: 720,
      duration: 0.16,
      gain: 0.05,
    });
    this.#playTone({
      type: 'triangle',
      startFreq: 320,
      endFreq: 820,
      duration: 0.14,
      gain: 0.055,
      delay: 0.02,
    });
  }

  playSmash() {
    if (this.muted) {
      return;
    }
    this.unlock();
    if (this.ctx && this.ctx.state === 'running') {
      const duration = 0.16;
      const sampleCount = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        channel[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(
        320,
        this.ctx.currentTime + duration,
      );

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.16, this.ctx.currentTime);
      env.gain.exponentialRampToValueAtTime(
        0.0001,
        this.ctx.currentTime + duration,
      );

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.ctx.destination);
      noise.start();
      noise.stop(this.ctx.currentTime + duration + 0.02);
    }

    this.#playTone({
      type: 'triangle',
      startFreq: 185,
      endFreq: 62,
      duration: 0.14,
      gain: 0.11,
    });
  }

  playUnlock() {
    this.#playTone({
      type: 'triangle',
      startFreq: 523,
      endFreq: 535,
      duration: 0.1,
      gain: 0.065,
      delay: 0,
    });
    this.#playTone({
      type: 'triangle',
      startFreq: 659,
      endFreq: 675,
      duration: 0.11,
      gain: 0.065,
      delay: 0.09,
    });
    this.#playTone({
      type: 'triangle',
      startFreq: 1046,
      endFreq: 1068,
      duration: 0.22,
      gain: 0.07,
      delay: 0.18,
    });
  }

  playGameOver() {
    this.#playTone({
      type: 'triangle',
      startFreq: 420,
      endFreq: 210,
      duration: 0.22,
      gain: 0.08,
    });
    this.#playTone({
      type: 'sine',
      startFreq: 290,
      endFreq: 140,
      duration: 0.28,
      gain: 0.07,
      delay: 0.14,
    });
  }
}
