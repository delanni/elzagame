import { CONFIG } from './config.js';
import { SPRITES } from './sprites.js';

const IDLE_SEQUENCE = [0, 1, 2, 1];
const DEFAULT_SPARKLE_COLORS = [
  '#f9a8d4',
  '#c4b5fd',
  '#93c5fd',
  '#fde68a',
  '#a7f3d0',
];

export class Player {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;
    this.jumpAnimTimer = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.animTime = 0;
    this.state = 'idle';
    this.sparkles = [];
    this.sparkleAccum = 0;
    this.sparkleColors = DEFAULT_SPARKLE_COLORS;
  }

  setSparkleColors(colors) {
    if (Array.isArray(colors) && colors.length > 0) {
      this.sparkleColors = colors;
    }
  }

  reset(x, groundY) {
    this.x = x;
    this.y = groundY;
    this.vy = 0;
    this.grounded = true;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;
    this.jumpAnimTimer = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.animTime = 0;
    this.state = 'idle';
    this.sparkles = [];
    this.sparkleAccum = 0;
  }

  isDashing() {
    return this.dashTimer > 0;
  }

  canDash() {
    return this.dashTimer <= 0 && this.dashCooldownTimer <= 0;
  }

  requestDash() {
    if (!this.canDash()) {
      return false;
    }
    this.dashTimer = CONFIG.DASH.duration;
    this.dashCooldownTimer = CONFIG.DASH.duration + CONFIG.DASH.cooldown;
    this.vy = 0;
    this.jumpBufferTimer = 0;
    this.#emitSparkleBurst(10, 26);
    return true;
  }

  requestJump() {
    this.jumpBufferTimer = CONFIG.PHYSICS.jumpBufferTime;
    this.jumpHeld = true;
  }

  releaseJump() {
    this.jumpHeld = false;
  }

  updateIdle(dt) {
    this.state = 'idle';
    this.animTime += dt;
    this.#updateSparkles(dt);
  }

  #emitSparkleBurst(count, spreadY = 18) {
    for (let i = 0; i < count; i += 1) {
      this.sparkles.push({
        x: this.x - 18 + (Math.random() - 0.5) * 28,
        y: this.y - 10 - Math.random() * spreadY,
        vx: -40 - Math.random() * 110,
        vy: (Math.random() - 0.5) * 90 - 20,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        size: 3 + Math.random() * 4.5,
        color:
          this.sparkleColors[
            Math.floor(Math.random() * this.sparkleColors.length)
          ],
        star: Math.random() < 0.6,
      });
    }
  }

  #updateSparkles(dt) {
    for (let i = this.sparkles.length - 1; i >= 0; i -= 1) {
      const p = this.sparkles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.sparkles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
    }
  }

  update(dt, speed, blocks, callbacks = {}) {
    const prevX = this.x;
    const prevY = this.y;
    const wasGrounded = this.grounded;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
    }

    if (this.dashCooldownTimer > 0) {
      this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    }

    const dashing = this.isDashing();
    const moveSpeed = dashing ? speed * CONFIG.DASH.speedMultiplier : speed;
    this.x += moveSpeed * dt;
    this.animTime += dt;

    if (this.grounded) {
      this.coyoteTimer = CONFIG.PHYSICS.coyoteTime;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpAnimTimer > 0) {
      this.jumpAnimTimer = Math.max(0, this.jumpAnimTimer - dt);
    }

    if (dashing) {
      // Hold altitude flat during dash and defer jump consumption.
      this.vy = 0;
    } else {
      // Consume buffered jump
      if (this.jumpBufferTimer > 0) {
        if (this.grounded || this.coyoteTimer > 0) {
          this.vy = CONFIG.PHYSICS.jumpVelocity;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpsUsed = 1;
          this.jumpBufferTimer = 0;
          this.jumpAnimTimer = CONFIG.ANIM.jumpTakeoffDuration;
          this.#emitSparkleBurst(7, 16);
          callbacks.onJump?.(1);
        } else if (this.jumpsUsed < CONFIG.PHYSICS.maxJumps) {
          this.vy = CONFIG.PHYSICS.doubleJumpVelocity;
          this.grounded = false;
          this.jumpsUsed += 1;
          this.jumpBufferTimer = 0;
          this.jumpAnimTimer = CONFIG.ANIM.jumpTakeoffDuration;
          this.#emitSparkleBurst(12, 24);
          callbacks.onJump?.(this.jumpsUsed);
        }
      }

      // Variable jump height gravity
      let gravity = CONFIG.PHYSICS.gravity;
      if (!this.jumpHeld && this.vy < -220) {
        gravity *= CONFIG.PHYSICS.jumpCutGravityMult;
      }

      this.vy = Math.min(CONFIG.PHYSICS.maxFallSpeed, this.vy + gravity * dt);
      this.y += this.vy * dt;
    }

    // Resolve collisions with terrain blocks
    const { leftOffset, rightOffset, landingTolerance } = CONFIG.COLLIDER;
    const colliderLeft = this.x - leftOffset;
    const colliderRight = this.x + rightOffset;
    const prevColliderRight = prevX + rightOffset;

    let landed = false;
    let wallHit = false;

    // Treat unbroken terra-cotta obstacles as solid platforms on top when not dashing.
    if (!dashing) {
      for (let i = 0; i < blocks.length && !landed; i += 1) {
        const items = blocks[i].obstacles;
        if (!items || items.length === 0) {
          continue;
        }
        for (let j = 0; j < items.length; j += 1) {
          const obs = items[j];
          if (obs.broken) {
            continue;
          }
          const obsLeft = obs.x - obs.width * 0.5;
          const obsRight = obs.x + obs.width * 0.5;
          const obsTop = obs.y - obs.height;
          if (colliderRight <= obsLeft || colliderLeft >= obsRight) {
            continue;
          }
          if (prevY <= obsTop + 12 && this.y >= obsTop && this.vy >= 0) {
            this.y = obsTop;
            this.vy = 0;
            landed = true;
            break;
          }
        }
      }
    }

    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      if (colliderRight <= block.x || colliderLeft >= block.x + block.width) {
        continue;
      }

      if (
        !landed &&
        prevY <= block.topY + landingTolerance &&
        this.y >= block.topY &&
        this.vy >= 0
      ) {
        this.y = block.topY;
        this.vy = 0;
        landed = true;
        break;
      }

      if (
        !landed &&
        this.y > block.topY + landingTolerance &&
        prevColliderRight <= block.x + 18
      ) {
        wallHit = true;
      } else if (
        !landed &&
        prevY > block.topY + landingTolerance &&
        this.y > block.topY + landingTolerance
      ) {
        wallHit = true;
      }
    }

    if (landed) {
      if (!wasGrounded) {
        callbacks.onLand?.();
        this.#emitSparkleBurst(4, 6);
      }
      this.grounded = true;
      this.jumpsUsed = 0;
      this.coyoteTimer = CONFIG.PHYSICS.coyoteTime;
    } else {
      this.grounded = false;
    }

    this.state = this.grounded ? 'run' : 'jump';

    // Gentle rainbow sparkle trail while airborne, dashing, or galloping
    const emitRate = dashing ? 40 : this.grounded ? 14 : 26;
    this.sparkleAccum += dt * emitRate;
    while (this.sparkleAccum >= 1) {
      this.sparkleAccum -= 1;
      if (this.grounded && !dashing && Math.random() > 0.55) {
        continue;
      }
      this.sparkles.push({
        x: this.x - 42 + (Math.random() - 0.5) * 10,
        y: this.y - (this.grounded ? 26 : 34) + (Math.random() - 0.5) * 18,
        vx: -moveSpeed * 0.15 - Math.random() * 40,
        vy: (Math.random() - 0.5) * 28,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
        size: dashing
          ? 3.5 + Math.random() * 3.5
          : this.grounded
            ? 2.5 + Math.random() * 2.5
            : 3 + Math.random() * 3.5,
        color:
          this.sparkleColors[
            Math.floor(Math.random() * this.sparkleColors.length)
          ],
        star: (dashing || !this.grounded) && Math.random() < 0.55,
      });
    }

    this.#updateSparkles(dt);

    if (wallHit) {
      return 'wall_hit';
    }
    return 'ok';
  }

  getCurrentFrame(speed) {
    if (this.isDashing()) {
      return SPRITES.run[CONFIG.DASH.runFrameIndex];
    }

    if (this.state === 'idle') {
      const idx =
        IDLE_SEQUENCE[
          Math.floor(this.animTime * CONFIG.ANIM.idleFps) % IDLE_SEQUENCE.length
        ];
      return SPRITES.idle[idx];
    }

    if (this.state === 'jump') {
      if (this.jumpAnimTimer > 0) {
        return SPRITES.jump[0];
      }
      if (this.vy < CONFIG.ANIM.jumpFallVyThreshold) {
        return SPRITES.jump[1];
      }
      return SPRITES.jump[2];
    }

    const speedRatio = Math.max(
      0,
      Math.min(
        1,
        (speed - CONFIG.SPEED.initial) /
          (CONFIG.SPEED.max - CONFIG.SPEED.initial),
      ),
    );
    const fps =
      CONFIG.ANIM.runFpsBase +
      speedRatio * (CONFIG.ANIM.runFpsMax - CONFIG.ANIM.runFpsBase);
    const len = SPRITES.run.length;
    const frameIndex = len - 1 - (Math.floor(this.animTime * fps) % len);
    return SPRITES.run[frameIndex];
  }
}
