import { CONFIG } from './config.js';

const DEFAULT_DUST_COLORS = [
  '#fffbeb',
  '#fde047',
  '#f9a8d4',
  '#c4b5fd',
  '#a5f3fc',
  '#ffffff',
];

const DUST_SIZES = [2, 3, 4];

const EXPLOSION_COLORS = [
  '#2da165',
  '#4ade80',
  '#fde047',
  '#facc15',
  '#f43f5e',
  '#f9a8d4',
  '#ffffff',
];

const EXPLOSION_SIZES = [3, 4, 5];

const TERRACOTTA_COLORS = [
  '#c85a32',
  '#e07a52',
  '#9c3f1f',
  '#f2a679',
  '#7c2d12',
  '#d97746',
];

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.dustAccum = 0;
    this.dustColors = DEFAULT_DUST_COLORS;
  }

  setDustColors(colors) {
    if (Array.isArray(colors) && colors.length > 0) {
      this.dustColors = colors;
    }
  }

  reset() {
    this.particles = [];
    this.dustAccum = 0;
  }

  emitPixieDust(dt, player, speed) {
    const {
      pixieDustRateRun,
      pixieDustRateAir,
      pixieDustRateDash,
      pixieDustMinLife,
      pixieDustMaxLife,
      pixieDustGravity,
      pixieDustDrag,
    } = CONFIG.PARTICLES;

    const rate = player.isDashing?.()
      ? pixieDustRateDash
      : player.grounded
        ? pixieDustRateRun
        : pixieDustRateAir;
    this.dustAccum += dt * rate;

    while (this.dustAccum >= 1) {
      this.dustAccum -= 1;
      this.particles.push({
        kind: 'dust',
        x: player.x - 28 - randomRange(0, 26),
        y: player.y - 6 - randomRange(0, 38),
        vx: -speed * 0.08 - randomRange(10, 55),
        vy: randomRange(-42, 14),
        gravity: pixieDustGravity,
        drag: pixieDustDrag,
        life: 0,
        maxLife: randomRange(pixieDustMinLife, pixieDustMaxLife),
        size: pickRandom(DUST_SIZES),
        color: pickRandom(this.dustColors),
        flutterPhase: Math.random() * Math.PI * 2,
        twinkleSpeed: randomRange(7, 13),
        cross: false,
      });
    }
  }

  emitCollectExplosion(x, y) {
    const {
      explosionCount,
      explosionMinSpeed,
      explosionMaxSpeed,
      explosionGravity,
      explosionMinLife,
      explosionMaxLife,
    } = CONFIG.PARTICLES;

    const step = (Math.PI * 2) / explosionCount;
    for (let i = 0; i < explosionCount; i += 1) {
      const angle = i * step + randomRange(-step * 0.35, step * 0.35);
      const speed = randomRange(explosionMinSpeed, explosionMaxSpeed);
      this.particles.push({
        kind: 'burst',
        x: x + randomRange(-4, 4),
        y: y + randomRange(-4, 4),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - randomRange(20, 65),
        gravity: explosionGravity,
        drag: 1.8,
        life: 0,
        maxLife: randomRange(explosionMinLife, explosionMaxLife),
        size: pickRandom(EXPLOSION_SIZES),
        color: pickRandom(EXPLOSION_COLORS),
        flutterPhase: 0,
        twinkleSpeed: 0,
        cross: Math.random() < 0.35,
      });
    }
  }

  emitTerracottaExplosion(x, y, width, height) {
    const {
      terracottaCount,
      terracottaGravity,
      terracottaMinLife,
      terracottaMaxLife,
    } = CONFIG.PARTICLES;

    const halfW = width * 0.5;
    for (let i = 0; i < terracottaCount; i += 1) {
      this.particles.push({
        kind: 'terracotta',
        x: x + randomRange(-halfW, halfW),
        y: y - randomRange(0, height),
        vx: randomRange(85, 330),
        vy: randomRange(-240, 55),
        gravity: terracottaGravity,
        drag: 0.9,
        life: 0,
        maxLife: randomRange(terracottaMinLife, terracottaMaxLife),
        w: Math.round(randomRange(3, 7)),
        h: Math.round(randomRange(3, 6)),
        color: pickRandom(TERRACOTTA_COLORS),
        flutterPhase: 0,
        twinkleSpeed: 0,
        cross: false,
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.vy += p.gravity * dt;

      if (p.kind === 'dust') {
        p.flutterPhase += dt * 4.5;
        p.x += (p.vx + Math.sin(p.flutterPhase) * 14) * dt;
        p.y += (p.vy + Math.cos(p.flutterPhase * 1.3) * 8) * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  getParticles() {
    return this.particles;
  }
}
