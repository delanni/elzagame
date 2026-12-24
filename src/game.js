import { CONFIG } from './config.js';
import { ParticleSystem } from './particles.js';
import { Player } from './player.js';
import { TerrainGenerator } from './terrain.js';

const GALLOP_PATTERN = [1, 0, 1, 1]; // x_xx

export class Game {
  constructor(renderer, sound, ui = {}) {
    this.renderer = renderer;
    this.sound = sound;
    this.ui = ui;

    this.terrain = new TerrainGenerator();
    this.player = new Player();
    this.particles = new ParticleSystem();

    this.mode = 'ready'; // 'ready' | 'playing' | 'gameover'
    this.speed = CONFIG.SPEED.initial;
    this.startX = 0;
    this.score = 0;
    this.collectedCount = 0;
    this.dashUnlocked = false;
    this.smashedCount = 0;
    this.shakeTimer = 0;
    this.lastDashStatusKey = '';
    this.gallopTimer = 0;
    this.gallopStep = 0;
    this.wasGalloping = false;
    this.bestScore = this.#loadBestScore();
    this.cameraX = 0;
    this.cameraY = 0;
    this.time = 0;
    this.restartCooldown = 0;
    this.paused = false;

    this.#resetWorld();
    this.#syncUI();
  }

  #loadBestScore() {
    try {
      const raw = localStorage.getItem(CONFIG.SCORE.storageKey);
      const parsed = Number.parseInt(raw ?? '0', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  #saveBestScore(value) {
    try {
      localStorage.setItem(CONFIG.SCORE.storageKey, String(value));
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }

  #resetWorld() {
    const startBlock = this.terrain.reset();
    const playerStartX = 110;
    this.startX = playerStartX;
    this.speed = CONFIG.SPEED.initial;
    this.score = 0;
    this.collectedCount = 0;
    this.dashUnlocked = false;
    this.smashedCount = 0;
    this.shakeTimer = 0;
    this.lastDashStatusKey = '';
    this.gallopTimer = 0;
    this.gallopStep = 0;
    this.wasGalloping = false;
    this.restartCooldown = 0;

    this.particles.reset();
    this.player.reset(playerStartX, startBlock.topY);
    this.cameraX = this.player.x - this.renderer.getPlayerScreenX();
    this.cameraY = 0;

    this.terrain.update(
      this.cameraX,
      this.renderer.worldWidth,
      this.speed,
    );
  }

  getDashStatus() {
    return {
      unlocked: this.dashUnlocked,
      ready: this.player.canDash(),
      active: this.player.isDashing(),
    };
  }

  #syncDashStatus(force = false) {
    const status = this.getDashStatus();
    const key = `${status.unlocked}:${status.ready}:${status.active}:${this.mode}`;
    if (!force && key === this.lastDashStatusKey) {
      return;
    }
    this.lastDashStatusKey = key;
    this.ui.onDashStatusChange?.(status, this.mode);
  }

  #syncUI() {
    this.ui.onStateChange?.({
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      collectedCount: this.collectedCount,
    });
    this.#syncDashStatus(true);
  }

  #checkCollectibles(blocks) {
    const pad = CONFIG.COLLECTIBLE.pickupPadding;
    const pLeft = this.player.x - CONFIG.COLLIDER.leftOffset - pad;
    const pRight = this.player.x + CONFIG.COLLIDER.rightOffset + pad;
    const pTop = this.player.y - CONFIG.COLLIDER.height - pad;
    const pBottom = this.player.y + 4;
    const halfW = CONFIG.COLLECTIBLE.width * 0.5;
    const halfH = CONFIG.COLLECTIBLE.height * 0.5;

    for (let i = 0; i < blocks.length; i += 1) {
      const items = blocks[i].collectibles;
      if (!items || items.length === 0) {
        continue;
      }

      for (let j = 0; j < items.length; j += 1) {
        const item = items[j];
        if (item.collected) {
          continue;
        }

        const cLeft = item.x - halfW;
        const cRight = item.x + halfW;
        const cTop = item.y - halfH;
        const cBottom = item.y + halfH;

        if (
          pRight >= cLeft &&
          pLeft <= cRight &&
          pBottom >= cTop &&
          pTop <= cBottom
        ) {
          item.collected = true;
          this.collectedCount += 1;
          this.particles.emitCollectExplosion(item.x, item.y);
          this.sound.playCollect();
          this.ui.onCollectChange?.(this.collectedCount);
        }
      }
    }
  }

  #checkObstacles(blocks) {
    const inset = CONFIG.OBSTACLE.collisionInset;
    const pLeft = this.player.x - CONFIG.COLLIDER.leftOffset;
    const pRight = this.player.x + CONFIG.COLLIDER.rightOffset;
    const pTop = this.player.y - CONFIG.COLLIDER.height;
    const pBottom = this.player.y;

    for (let i = 0; i < blocks.length; i += 1) {
      const items = blocks[i].obstacles;
      if (!items || items.length === 0) {
        continue;
      }

      for (let j = 0; j < items.length; j += 1) {
        const obs = items[j];
        if (obs.broken) {
          continue;
        }

        const oLeft = obs.x - obs.width * 0.5 + inset;
        const oRight = obs.x + obs.width * 0.5 - inset;
        const oTop = obs.y - obs.height + inset;
        const oBottom = obs.y;

        if (
          pRight >= oLeft &&
          pLeft <= oRight &&
          pBottom > oTop &&
          pTop <= oBottom
        ) {
          if (this.player.isDashing()) {
            obs.broken = true;
            this.smashedCount += 1;
            this.shakeTimer = 0.14;
            this.particles.emitTerracottaExplosion(
              obs.x,
              obs.y,
              obs.width,
              obs.height,
            );
            this.sound.playSmash?.();
          } else {
            return 'hit';
          }
        }
      }
    }

    return 'clear';
  }

  start() {
    this.sound.unlock();
    this.#resetWorld();
    this.mode = 'playing';
    this.player.state = 'run';
    this.#syncUI();
  }

  setUnicorn(unicorn, playerSheet) {
    if (!unicorn) {
      return;
    }
    this.renderer.setPlayerSpritesheet?.(playerSheet);
    this.player.setSparkleColors?.(unicorn.sparkleColors);
    this.particles.setDustColors?.(unicorn.dustColors);
    if (this.mode === 'ready') {
      this.render();
    }
  }

  returnToReady() {
    this.#resetWorld();
    this.mode = 'ready';
    this.#syncUI();
    this.render();
  }

  handleActionDown() {
    this.sound.unlock();

    if (this.mode === 'ready') {
      this.start();
      return;
    }

    if (this.mode === 'gameover') {
      if (this.restartCooldown <= 0) {
        this.start();
      }
      return;
    }

    this.player.requestJump();
  }

  handleActionUp() {
    this.player.releaseJump();
  }

  handleDashDown() {
    if (this.mode !== 'playing' || !this.dashUnlocked) {
      return;
    }
    this.sound.unlock();
    if (this.player.requestDash()) {
      this.sound.playDash?.();
      this.#syncDashStatus(true);
    }
  }

  handleRestartKey() {
    if (this.mode === 'gameover' && this.restartCooldown <= 0) {
      this.start();
    }
  }

  setPaused(paused) {
    this.paused = paused;
  }

  #updateGallopAudio(dt) {
    const isGalloping =
      this.mode === 'playing' &&
      this.player.grounded &&
      !this.player.isDashing();

    if (!isGalloping) {
      this.wasGalloping = false;
      this.gallopTimer = 0;
      this.gallopStep = 0;
      return;
    }

    const speedRatio = Math.max(
      0,
      Math.min(
        1,
        (this.speed - CONFIG.SPEED.initial) /
          (CONFIG.SPEED.max - CONFIG.SPEED.initial),
      ),
    );
    const stepDuration = 0.105 - speedRatio * 0.033;

    if (!this.wasGalloping) {
      this.wasGalloping = true;
      this.gallopStep = 0;
      this.gallopTimer = stepDuration * 0.45;
    }

    this.gallopTimer += dt;
    while (this.gallopTimer >= stepDuration) {
      this.gallopTimer -= stepDuration;
      if (GALLOP_PATTERN[this.gallopStep] === 1) {
        this.sound.playHoofbeat?.(this.gallopStep);
      }
      this.gallopStep = (this.gallopStep + 1) % GALLOP_PATTERN.length;
    }
  }

  triggerGameOver() {
    if (this.mode === 'gameover') {
      return;
    }

    this.mode = 'gameover';
    this.wasGalloping = false;
    this.gallopTimer = 0;
    this.gallopStep = 0;
    this.restartCooldown = 0.25;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.#saveBestScore(this.bestScore);
    }
    this.sound.playGameOver();
    this.#syncUI();
  }

  update(rawDt) {
    if (this.paused) {
      return;
    }

    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.time += dt;

    if (this.mode === 'ready') {
      this.player.updateIdle(dt);
      this.particles.update(dt);
      this.cameraX = this.player.x - this.renderer.getPlayerScreenX();
      this.terrain.update(
        this.cameraX,
        this.renderer.worldWidth,
        this.speed,
      );
      return;
    }

    if (this.mode === 'gameover') {
      this.particles.update(dt);
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }
      if (this.restartCooldown > 0) {
        this.restartCooldown = Math.max(0, this.restartCooldown - dt);
      }
      return;
    }

    // Playing state
    this.speed = Math.min(
      CONFIG.SPEED.max,
      this.speed + CONFIG.SPEED.accelPerSecond * dt,
    );

    const blocks = this.terrain.getBlocks();
    const outcome = this.player.update(dt, this.speed, blocks, {
      onJump: (jumpNumber) => this.sound.playJump(jumpNumber),
      onLand: () => this.sound.playLand(),
    });

    this.#updateGallopAudio(dt);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    this.particles.emitPixieDust(dt, this.player, this.speed);
    this.#checkCollectibles(blocks);

    const obstacleOutcome = this.#checkObstacles(blocks);
    this.particles.update(dt);

    this.cameraX = this.player.x - this.renderer.getPlayerScreenX();

    // Smooth vertical camera follow so high/low ledges stay comfortably framed.
    const targetCameraY = Math.max(
      -90,
      Math.min(55, (this.player.y - CONFIG.TERRAIN.startTopY) * 0.45),
    );
    const followRate = 1 - Math.exp(-6.5 * dt);
    this.cameraY += (targetCameraY - this.cameraY) * followRate;

    this.terrain.update(
      this.cameraX,
      this.renderer.worldWidth,
      this.speed,
    );

    const newScore = Math.max(
      0,
      Math.floor(
        (this.player.x - this.startX) * CONFIG.SCORE.metersPerWorldUnit,
      ),
    );
    if (newScore !== this.score) {
      this.score = newScore;
      this.ui.onScoreChange?.(this.score, this.bestScore);
    }

    if (
      !this.dashUnlocked &&
      this.score >= CONFIG.DASH.unlockDistanceMeters
    ) {
      this.dashUnlocked = true;
      this.sound.playUnlock?.();
      this.ui.onDashUnlock?.();
      this.#syncDashStatus(true);
    } else {
      this.#syncDashStatus(false);
    }

    const fallDeathY =
      this.cameraY + this.renderer.visibleWorldHeight + 130;
    if (
      obstacleOutcome === 'hit' ||
      outcome === 'wall_hit' ||
      this.player.y > fallDeathY
    ) {
      this.triggerGameOver();
    }
  }

  render() {
    const shakeStrength =
      this.shakeTimer > 0 ? (this.shakeTimer / 0.14) * 5.5 : 0;
    const shakeX =
      shakeStrength > 0 ? (Math.random() - 0.5) * 2 * shakeStrength : 0;
    const shakeY =
      shakeStrength > 0 ? (Math.random() - 0.5) * 2 * shakeStrength : 0;

    this.renderer.render({
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      blocks: this.terrain.getBlocks(),
      player: this.player,
      particles: this.particles.getParticles(),
      speed: this.speed,
      time: this.time,
      shakeX,
      shakeY,
    });
  }
}
