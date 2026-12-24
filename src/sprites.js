export const SPRITESHEET_SIZE = {
  width: 1400,
  height: 788,
};

export const SKY_SPRITESHEET_SIZE = {
  width: 2048,
  height: 2048,
};

export const GROUND_SPRITESHEET_SIZE = {
  width: 788,
  height: 443,
};

// Exact rects measured from assets/ground_blocks.png (2x4 grid: [left, centerA, centerB, right]).
// Row 0 = top-level grass caps (grass surface line at y=50); Row 1 = stackable dirt body tiles.
export const GROUND_SPRITES = {
  scale: 0.3,
  tileSize: 45.6, // 152 * 0.3
  capWidth: 42.3, // 141 * 0.3
  top: {
    left: { x: 19, y: 32, w: 156, h: 170, overhangLeft: 15, overhangTop: 18 },
    centerA: { x: 219, y: 27, w: 153, h: 175, overhangTop: 23 },
    centerB: { x: 416, y: 27, w: 153, h: 175, overhangTop: 23 },
    right: { x: 613, y: 31, w: 154, h: 171, overhangRight: 13, overhangTop: 19 },
  },
  body: {
    left: { x: 34, y: 247, w: 141, h: 152 },
    centerA: { x: 219, y: 247, w: 153, h: 152 },
    centerB: { x: 416, y: 247, w: 153, h: 152 },
    right: { x: 613, y: 247, w: 141, h: 152 },
  },
};

// Exact rects measured from assets/sky_objects.png (2x2 grid).
// Frame 2 (top-right) is intentionally discarded. All sprites are rotated -90deg.
export const SKY_SPRITES = {
  sun: { x: 109, y: 54, w: 805, h: 950, anchorX: 430, anchorY: 432 },
  clouds: [
    { x: 280, y: 1131, w: 461, h: 811 },
    { x: 1301, y: 1179, w: 467, h: 716 },
  ],
};

export function buildSkySprites(skyImage) {
  const { sun, clouds } = SKY_SPRITES;

  // Bake sun into a square canvas centered on its yellow disc so rotation never wobbles.
  const sunSize = 320;
  const maxRadius = 560;
  const sunScale = sunSize / (maxRadius * 2);
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = sunSize;
  sunCanvas.height = sunSize;
  const sunCtx = sunCanvas.getContext('2d');
  sunCtx.imageSmoothingEnabled = true;
  sunCtx.imageSmoothingQuality = 'high';
  sunCtx.translate(sunSize * 0.5, sunSize * 0.5);
  sunCtx.rotate(-Math.PI * 0.5);
  sunCtx.drawImage(
    skyImage,
    sun.x,
    sun.y,
    sun.w,
    sun.h,
    -sun.anchorX * sunScale,
    -sun.anchorY * sunScale,
    sun.w * sunScale,
    sun.h * sunScale,
  );

  // Rotate clouds -90deg (counter-clockwise) so flat bottoms sit upright.
  const cloudScale = 0.35;
  const cloudCanvases = clouds.map((frame) => {
    const outW = Math.round(frame.h * cloudScale);
    const outH = Math.round(frame.w * cloudScale);
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const cCtx = c.getContext('2d');
    cCtx.imageSmoothingEnabled = true;
    cCtx.imageSmoothingQuality = 'high';
    cCtx.translate(outW * 0.5, outH * 0.5);
    cCtx.rotate(-Math.PI * 0.5);
    cCtx.drawImage(
      skyImage,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      -outH * 0.5,
      -outW * 0.5,
      outH,
      outW,
    );
    return c;
  });

  return { sun: sunCanvas, clouds: cloudCanvases };
}

// Exact rects & anchors measured from assets/spritesheet.png alpha data.
// Run & idle share ground baselines so natural gallop/breathing bob is preserved.
export const SPRITES = {
  run: [
    { x: 10, y: 44, w: 204, h: 137, anchorX: 118, anchorY: 138 },
    { x: 239, y: 48, w: 210, h: 135, anchorX: 121, anchorY: 134 },
    { x: 476, y: 41, w: 207, h: 136, anchorX: 121, anchorY: 141 },
    { x: 704, y: 46, w: 216, h: 136, anchorX: 125, anchorY: 136 },
    { x: 943, y: 44, w: 206, h: 135, anchorX: 119, anchorY: 138 },
    { x: 1173, y: 48, w: 208, h: 134, anchorX: 121, anchorY: 134 },
  ],
  jump: [
    { x: 356, y: 257, w: 201, h: 129, anchorX: 116, anchorY: 129 },
    { x: 587, y: 204, w: 201, h: 161, anchorX: 120, anchorY: 161 },
    { x: 823, y: 267, w: 203, h: 120, anchorX: 114, anchorY: 120 },
  ],
  idle: [
    { x: 388, y: 436, w: 165, h: 142, anchorX: 85, anchorY: 141 },
    { x: 617, y: 429, w: 164, h: 149, anchorX: 85, anchorY: 148 },
    { x: 846, y: 437, w: 168, h: 141, anchorX: 87, anchorY: 140 },
  ],
  trees: [
    { x: 556, y: 600, w: 90, h: 188, anchorX: 43, anchorY: 188 },
    { x: 734, y: 604, w: 104, h: 184, anchorX: 58, anchorY: 184 },
  ],
};

export async function loadSpritesheet(
  src = new URL('../assets/spritesheet.png', import.meta.url).href,
) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;

  await new Promise((resolve, reject) => {
    image.addEventListener('load', resolve, { once: true });
    image.addEventListener(
      'error',
      () => reject(new Error(`Failed to load spritesheet: ${src}`)),
      { once: true },
    );
  });

  if (typeof image.decode === 'function') {
    try {
      await image.decode();
    } catch {
      // Already loaded; safe to proceed if decode rejects on some browsers.
    }
  }

  return image;
}

export function drawSprite(ctx, image, frame, x, y, scale, flipX = false) {
  const drawW = frame.w * scale;
  const drawH = frame.h * scale;
  const offsetX = -frame.anchorX * scale;
  const offsetY = -frame.anchorY * scale;

  ctx.save();
  ctx.translate(x, y);
  if (flipX) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    image,
    frame.x,
    frame.y,
    frame.w,
    frame.h,
    offsetX,
    offsetY,
    drawW,
    drawH,
  );
  ctx.restore();
}
