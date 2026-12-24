import { CONFIG } from './config.js';
import { GROUND_SPRITES, SPRITES, drawSprite } from './sprites.js';

// 11x13 lo-fi pixel art map for the collectible Christmas tree.
const CHRISTMAS_TREE_PIXELS = [
  '.....S.....',
  '....wSw....',
  '.....l.....',
  '....lgl....',
  '...lgrgl...',
  '....lgl....',
  '...lggbl...',
  '..lggyggl..',
  '.lggdggdgl.',
  '...lgpgl...',
  '..lgrggbl..',
  '.dgggggggd.',
  '....ttt....',
];

const CHRISTMAS_TREE_COLORS = {
  S: '#fde047',
  w: '#fffbeb',
  l: '#4ade80',
  g: '#229954',
  d: '#166534',
  r: '#f43f5e',
  y: '#facc15',
  b: '#60a5fa',
  p: '#f472b6',
  t: '#8b5a2b',
};

function drawStar(ctx, x, y, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
}

export class Renderer {
  constructor(
    canvas,
    spritesheet,
    skySprites = null,
    groundSpritesheet = null,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.spritesheet = spritesheet;
    this.playerSpritesheet = spritesheet;
    this.skySprites = skySprites;
    this.groundSpritesheet = groundSpritesheet;

    this.cssWidth = 960;
    this.cssHeight = 540;
    this.dpr = 1;

    this.worldWidth = CONFIG.MIN_WORLD_WIDTH;
    this.worldHeight = CONFIG.WORLD_HEIGHT;
    this.visibleWorldHeight = CONFIG.WORLD_HEIGHT;
    this.scale = 1;

    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i * 205 + Math.random() * 55,
      y: 38 + (i % 3) * 44 + Math.random() * 14,
      type: i % 2,
      width: 112 + (i % 3) * 20,
      alpha: 0.84 + (i % 3) * 0.06,
      flipX: i % 3 === 1,
    }));

    this.resize();
  }

  setPlayerSpritesheet(sheet) {
    if (sheet) {
      this.playerSpritesheet = sheet;
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.round(rect.width || window.innerWidth));
    const cssHeight = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    this.dpr = dpr;

    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);

    const aspect = cssWidth / cssHeight;
    this.worldHeight = CONFIG.WORLD_HEIGHT;
    this.worldWidth = Math.max(CONFIG.MIN_WORLD_WIDTH, this.worldHeight * aspect);
    this.scale = Math.min(
      cssWidth / this.worldWidth,
      cssHeight / this.worldHeight,
    );
    this.visibleWorldHeight = cssHeight / this.scale;
  }

  getPlayerScreenX() {
    const raw = this.worldWidth * CONFIG.PLAYER_SCREEN_X_RATIO;
    return Math.max(
      CONFIG.PLAYER_SCREEN_X_MIN,
      Math.min(CONFIG.PLAYER_SCREEN_X_MAX, raw),
    );
  }

  render(state) {
    const { ctx } = this;
    const {
      cameraX,
      cameraY,
      blocks,
      player,
      particles = [],
      speed,
      time,
      shakeX = 0,
      shakeY = 0,
    } = state;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.#drawSky(ctx);

    ctx.save();
    ctx.scale(this.scale, this.scale);

    this.#drawSun(ctx, time);
    this.#drawParallaxClouds(ctx, cameraX, time);
    this.#drawParallaxHills(ctx, cameraX, cameraY);

    ctx.save();
    ctx.translate(-cameraX + shakeX, -cameraY + shakeY);

    this.#drawBlocks(ctx, blocks, cameraX, cameraY);
    this.#drawObstacles(ctx, blocks, cameraX);
    this.#drawCollectibles(ctx, blocks, cameraX, time);
    this.#drawParticles(ctx, particles, 'dust');
    this.#drawSparkles(ctx, player.sparkles);
    this.#drawDashAura(ctx, player);

    const frame = player.getCurrentFrame(speed);
    drawSprite(
      ctx,
      this.playerSpritesheet,
      frame,
      player.x,
      player.y,
      CONFIG.SPRITE_SCALE,
    );

    this.#drawParticles(ctx, particles, 'burst');
    this.#drawParticles(ctx, particles, 'terracotta');

    ctx.restore();
    ctx.restore();
  }

  #drawSky(ctx) {
    const w = this.cssWidth;
    const h = this.cssHeight;

    // Bright storybook-paper sky so the blue pencil clouds & yellow sun pop cleanly
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f8fbff');
    grad.addColorStop(0.58, '#ffffff');
    grad.addColorStop(1, '#fef5fb');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  #drawSun(ctx, time) {
    const sunSprite = this.skySprites?.sun;
    if (!sunSprite) {
      return;
    }

    const sunX = this.worldWidth * 0.83;
    const sunY = 80;
    const drawSize = 138;
    const half = drawSize * 0.5;

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(time * 0.14);
    ctx.drawImage(sunSprite, -half, -half, drawSize, drawSize);
    ctx.restore();
  }

  #drawParallaxClouds(ctx, cameraX, time) {
    const cloudSprites = this.skySprites?.clouds;
    if (!cloudSprites || cloudSprites.length === 0) {
      return;
    }

    const span = Math.max(this.worldWidth + 360, 1400);
    const scroll = cameraX * 0.08 + time * 6;

    ctx.save();
    for (let i = 0; i < this.clouds.length; i += 1) {
      const cloud = this.clouds[i];
      const sprite = cloudSprites[cloud.type % cloudSprites.length];
      if (!sprite) {
        continue;
      }

      const wrappedX =
        ((((cloud.x - scroll) % span) + span) % span) - 180;
      const drawW = cloud.width;
      const drawH = drawW * (sprite.height / sprite.width);

      ctx.save();
      ctx.globalAlpha = cloud.alpha;
      ctx.translate(wrappedX, cloud.y);
      if (cloud.flipX) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
    }
    ctx.restore();
  }

  #drawParallaxHills(ctx, cameraX, cameraY) {
    const bottomY = this.visibleWorldHeight + 60;
    const verticalShift = -cameraY * 0.14;

    // Far lavender hills
    this.#drawHillBand(
      ctx,
      cameraX * 0.12,
      this.visibleWorldHeight * 0.64 + verticalShift,
      bottomY,
      36,
      0.0042,
      '#dfd7f8',
      'rgba(139, 116, 217, 0.22)',
    );

    // Mid pastel mint hills
    this.#drawHillBand(
      ctx,
      cameraX * 0.24 + 260,
      this.visibleWorldHeight * 0.75 + verticalShift,
      bottomY,
      26,
      0.0056,
      '#d5f2ea',
      'rgba(88, 166, 148, 0.24)',
    );
  }

  #drawHillBand(
    ctx,
    scrollX,
    baseY,
    bottomY,
    amp,
    freq,
    fillStyle,
    strokeStyle,
  ) {
    const step = 28;
    ctx.beginPath();
    ctx.moveTo(-step, bottomY);
    for (let x = -step; x <= this.worldWidth + step; x += step) {
      const worldX = x + scrollX;
      const y =
        baseY +
        Math.sin(worldX * freq) * amp +
        Math.sin(worldX * freq * 2.1 + 1.3) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.worldWidth + step, bottomY);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  #drawBlocks(ctx, blocks, cameraX, cameraY) {
    const viewRight = cameraX + this.worldWidth + 140;
    const viewBottom = cameraY + this.visibleWorldHeight + 220;

    for (let i = 0; i < blocks.length; i += 1) {
      const block = blocks[i];
      if (block.x + block.width < cameraX - 140 || block.x > viewRight) {
        continue;
      }

      // Draw scattered decorative trees behind the unicorn
      for (let t = 0; t < block.trees.length; t += 1) {
        const tree = block.trees[t];
        const frame = SPRITES.trees[tree.type];
        drawSprite(
          ctx,
          this.spritesheet,
          frame,
          block.x + tree.offsetX,
          block.topY + 5,
          CONFIG.TREE_BASE_SCALE * tree.scale,
          tree.flipX,
        );
      }

      if (this.groundSpritesheet) {
        this.#drawTiledGroundBlock(ctx, block, viewBottom);
        continue;
      }

      const x = block.x;
      const y = block.topY;
      const w = block.width;
      const h = Math.max(180, viewBottom - y);
      const r = 14;

      // Earth/stone cliff body
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(0, y, 0, y + 180);
      bodyGrad.addColorStop(0, '#e8dff5');
      bodyGrad.addColorStop(0.38, '#d9cdea');
      bodyGrad.addColorStop(1, '#c2b3dc');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Subtle diagonal colored-pencil hatch texture clipped inside the cliff
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(116, 94, 168, 0.14)';
      ctx.lineWidth = 2;
      const hatchSpacing = 22;
      const startHatch = Math.floor(x / hatchSpacing) * hatchSpacing;
      ctx.beginPath();
      for (let hx = startHatch - 160; hx < x + w + 160; hx += hatchSpacing) {
        ctx.moveTo(hx, y + 22);
        ctx.lineTo(hx + 70, y + 220);
      }
      ctx.stroke();

      // Soft grass cap along the top edge
      const capHeight = 20;
      const capGrad = ctx.createLinearGradient(0, y, 0, y + capHeight);
      capGrad.addColorStop(0, '#a7f3d0');
      capGrad.addColorStop(1, '#6ee7b7');
      ctx.fillStyle = capGrad;
      ctx.fillRect(x, y, w, capHeight);

      // Gentle scalloped grass underside
      ctx.fillStyle = '#86efac';
      for (let gx = x + 16; gx < x + w - 12; gx += 32) {
        ctx.beginPath();
        ctx.arc(gx, y + capHeight - 1, 9, 0, Math.PI);
        ctx.fill();
      }
      ctx.restore();

      // Sketchy hand-drawn ink border around cliff top & sides
      ctx.strokeStyle = 'rgba(72, 54, 118, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Crisp inner highlight along running surface
      ctx.beginPath();
      ctx.moveTo(x + r, y + 2.5);
      ctx.lineTo(x + w - r, y + 2.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }
  }

  #drawTiledGroundBlock(ctx, block, viewBottom) {
    const img = this.groundSpritesheet;
    const { scale, tileSize, capWidth, top, body } = GROUND_SPRITES;
    const overlap = 0.8;
    const innerLeft = block.x + capWidth;
    const innerRight = block.x + block.width - capWidth;
    const pickCenter = (col, row) =>
      ((((block.id * 73 + col * 29 + row * 41) ^ (col * 11 + row * 7)) >>> 1) &
        1) === 0
        ? 'centerA'
        : 'centerB';

    // Stack underground dirt rows (Row 1) downward so taller blocks stack more rows.
    let rowIndex = 1;
    for (let rowY = block.topY + tileSize; rowY < viewBottom; rowY += tileSize) {
      const bLeft = body.left;
      ctx.drawImage(
        img,
        bLeft.x,
        bLeft.y,
        bLeft.w,
        bLeft.h,
        block.x,
        rowY - overlap,
        capWidth + overlap,
        tileSize + overlap,
      );

      let col = 0;
      for (let tx = innerLeft; tx < innerRight; tx += tileSize) {
        const key = pickCenter(col, rowIndex);
        const tile = body[key];
        const drawW = Math.min(tileSize, innerRight - tx);
        const srcW = tile.w * (drawW / tileSize);
        ctx.drawImage(
          img,
          tile.x,
          tile.y,
          srcW,
          tile.h,
          tx - overlap * 0.5,
          rowY - overlap,
          drawW + overlap,
          tileSize + overlap,
        );
        col += 1;
      }

      const bRight = body.right;
      ctx.drawImage(
        img,
        bRight.x,
        bRight.y,
        bRight.w,
        bRight.h,
        innerRight - overlap,
        rowY - overlap,
        capWidth + overlap,
        tileSize + overlap,
      );
      rowIndex += 1;
    }

    // Draw top grass row (Row 0) last so grass edges overlap cleanly.
    const tLeft = top.left;
    ctx.drawImage(
      img,
      tLeft.x,
      tLeft.y,
      tLeft.w,
      tLeft.h,
      block.x - tLeft.overhangLeft * scale,
      block.topY - tLeft.overhangTop * scale,
      tLeft.w * scale + overlap,
      tLeft.h * scale + overlap,
    );

    let col = 0;
    for (let tx = innerLeft; tx < innerRight; tx += tileSize) {
      const key = pickCenter(col, 0);
      const tile = top[key];
      const drawW = Math.min(tileSize, innerRight - tx);
      const srcW = tile.w * (drawW / tileSize);
      ctx.drawImage(
        img,
        tile.x,
        tile.y,
        srcW,
        tile.h,
        tx - overlap * 0.5,
        block.topY - tile.overhangTop * scale,
        drawW + overlap,
        tile.h * scale + overlap,
      );
      col += 1;
    }

    const tRight = top.right;
    ctx.drawImage(
      img,
      tRight.x,
      tRight.y,
      tRight.w,
      tRight.h,
      innerRight - overlap,
      block.topY - tRight.overhangTop * scale,
      tRight.w * scale + overlap,
      tRight.h * scale + overlap,
    );
  }

  #drawObstacles(ctx, blocks, cameraX) {
    const viewLeft = cameraX - 80;
    const viewRight = cameraX + this.worldWidth + 120;

    ctx.save();
    for (let i = 0; i < blocks.length; i += 1) {
      const items = blocks[i].obstacles;
      if (!items || items.length === 0) {
        continue;
      }

      for (let j = 0; j < items.length; j += 1) {
        const obs = items[j];
        if (obs.broken || obs.x + obs.width < viewLeft || obs.x - obs.width > viewRight) {
          continue;
        }

        const left = Math.round(obs.x - obs.width * 0.5);
        const top = Math.round(obs.y - obs.height);
        const w = obs.width;
        const h = obs.height;

        // Ground contact shadow
        ctx.fillStyle = 'rgba(59, 45, 102, 0.2)';
        ctx.fillRect(left + 2, obs.y - 2, w - 2, 4);

        // Main terra-cotta clay fill
        ctx.fillStyle = '#c85a32';
        ctx.fillRect(left, top, w, h);

        // Lighter top & left bevel
        ctx.fillStyle = '#e07a52';
        ctx.fillRect(left + 2, top + 2, w - 4, 6);
        ctx.fillRect(left + 2, top + 2, 5, h - 4);

        // Deeper burnt-clay right & bottom shadow
        ctx.fillStyle = '#9c3f1f';
        ctx.fillRect(left + w - 7, top + 4, 5, h - 6);
        ctx.fillRect(left + 2, top + h - 7, w - 4, 5);

        // Staggered lo-fi brick mortar lines
        ctx.fillStyle = 'rgba(124, 45, 18, 0.55)';
        ctx.fillRect(left + 2, top + 18, w - 4, 2);
        ctx.fillRect(left + 2, top + 36, w - 4, 2);
        ctx.fillRect(left + Math.round(w * 0.5), top + 2, 2, 16);
        ctx.fillRect(left + Math.round(w * 0.28), top + 20, 2, 16);
        ctx.fillRect(left + Math.round(w * 0.72), top + 20, 2, 16);
        ctx.fillRect(left + Math.round(w * 0.5), top + 38, 2, h - 40);

        // Subtle crack accent indicating it can be shattered
        ctx.strokeStyle = '#5c210e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left + w * 0.3, top + 10);
        ctx.lineTo(left + w * 0.52, top + 23);
        ctx.lineTo(left + w * 0.42, top + 33);
        ctx.lineTo(left + w * 0.65, top + 45);
        ctx.stroke();

        // Crisp dark lo-fi outer border
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        ctx.strokeRect(left + 1, top + 1, w - 2, h - 2);
      }
    }
    ctx.restore();
  }

  #drawDashAura(ctx, player) {
    if (!player.isDashing?.()) {
      return;
    }

    const dashFrame = SPRITES.run[CONFIG.DASH.runFrameIndex];
    ctx.save();

    // Lo-fi horizontal speed lines behind the unicorn
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.round(player.x - 110), Math.round(player.y - 54), 48, 3);
    ctx.fillStyle = 'rgba(249, 168, 212, 0.85)';
    ctx.fillRect(Math.round(player.x - 128), Math.round(player.y - 34), 62, 3);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
    ctx.fillRect(Math.round(player.x - 98), Math.round(player.y - 16), 44, 3);

    // Subtle trailing freeze-frame ghosts of run frame 2
    ctx.globalAlpha = 0.14;
    drawSprite(
      ctx,
      this.playerSpritesheet,
      dashFrame,
      player.x - 36,
      player.y,
      CONFIG.SPRITE_SCALE,
    );
    ctx.globalAlpha = 0.28;
    drawSprite(
      ctx,
      this.playerSpritesheet,
      dashFrame,
      player.x - 18,
      player.y,
      CONFIG.SPRITE_SCALE,
    );
    ctx.restore();
  }

  #drawCollectibles(ctx, blocks, cameraX, time) {
    const viewLeft = cameraX - 80;
    const viewRight = cameraX + this.worldWidth + 120;
    const p = CONFIG.COLLECTIBLE.pixelSize;
    const cols = CHRISTMAS_TREE_PIXELS[0].length;
    const rows = CHRISTMAS_TREE_PIXELS.length;
    const spriteW = cols * p;
    const spriteH = rows * p;

    ctx.save();
    for (let i = 0; i < blocks.length; i += 1) {
      const items = blocks[i].collectibles;
      if (!items || items.length === 0) {
        continue;
      }

      for (let j = 0; j < items.length; j += 1) {
        const item = items[j];
        if (item.collected || item.x < viewLeft || item.x > viewRight) {
          continue;
        }

        const bob = Math.sin(time * 4.2 + item.phase) * 3.5;
        const left = Math.round(item.x - spriteW * 0.5);
        const top = Math.round(item.y - spriteH * 0.5 + bob);

        // Subtle dark outline shadow for readability against bright skies
        ctx.fillStyle = 'rgba(59, 45, 102, 0.14)';
        ctx.fillRect(left + p * 3, top + spriteH - p * 0.5, p * 5, p * 0.9);

        for (let row = 0; row < rows; row += 1) {
          const line = CHRISTMAS_TREE_PIXELS[row];
          for (let col = 0; col < cols; col += 1) {
            const key = line[col];
            if (key === '.') {
              continue;
            }
            ctx.fillStyle = CHRISTMAS_TREE_COLORS[key];
            ctx.fillRect(left + col * p, top + row * p, p, p);
          }
        }

        // Periodic lo-fi pixel twinkle near the star
        const glint = Math.sin(time * 6.5 + item.phase * 1.7);
        if (glint > 0.45) {
          ctx.fillStyle = '#fffbeb';
          ctx.fillRect(left + 5 * p, top - p * 0.9, 2, 2);
          if (glint > 0.78) {
            ctx.fillRect(left + 7 * p, top + p * 0.4, 2, 2);
          }
        }
      }
    }
    ctx.restore();
  }

  #drawParticles(ctx, particles, kind) {
    if (!particles || particles.length === 0) {
      return;
    }

    ctx.save();
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.kind !== kind) {
        continue;
      }

      const progress = p.life / p.maxLife;
      const remaining = Math.max(0, 1 - progress);
      const x = Math.round(p.x);
      const y = Math.round(p.y);

      if (kind === 'dust') {
        const steppedAlpha = Math.ceil(remaining * 4) / 4;
        const twinkle =
          Math.sin(p.life * p.twinkleSpeed + p.flutterPhase) > -0.35
            ? 1
            : 0.45;
        const drawSize = Math.max(
          1,
          Math.round(p.size * (0.45 + 0.55 * remaining)),
        );
        const half = Math.floor(drawSize * 0.5);
        ctx.globalAlpha = steppedAlpha * twinkle * 0.95;
        ctx.fillStyle = p.color;
        ctx.fillRect(x - half, y - half, drawSize, drawSize);
      } else if (kind === 'terracotta') {
        const steppedAlpha =
          remaining > 0.35 ? 1 : Math.ceil((remaining / 0.35) * 4) / 4;
        ctx.globalAlpha = steppedAlpha;
        ctx.fillStyle = p.color;
        const halfW = Math.floor(p.w * 0.5);
        const halfH = Math.floor(p.h * 0.5);
        ctx.fillRect(x - halfW, y - halfH, p.w, p.h);
      } else {
        const steppedAlpha = Math.ceil(remaining * 5) / 5;
        const drawSize = Math.max(
          2,
          Math.round(p.size * (0.4 + 0.6 * remaining)),
        );
        ctx.globalAlpha = steppedAlpha;
        ctx.fillStyle = p.color;
        if (p.cross) {
          const arm = Math.max(2, Math.round(drawSize * 0.7));
          ctx.fillRect(x - arm, y - 1, arm * 2 + 1, 2);
          ctx.fillRect(x - 1, y - arm, 2, arm * 2 + 1);
        } else {
          const half = Math.floor(drawSize * 0.5);
          ctx.fillRect(x - half, y - half, drawSize, drawSize);
        }
      }
    }
    ctx.restore();
  }

  #drawSparkles(ctx, sparkles) {
    if (sparkles.length === 0) {
      return;
    }

    ctx.save();
    for (let i = 0; i < sparkles.length; i += 1) {
      const p = sparkles[i];
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = p.color;

      if (p.star) {
        drawStar(ctx, p.x, p.y, p.size * 1.45, p.size * 0.48);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
