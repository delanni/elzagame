export const DEFAULT_UNICORN_ID = 'raaddas';
export const UNICORN_STORAGE_KEY = 'elzagame:unicornId';

export const UNICORNS = [
  {
    id: 'raaddas',
    name: 'Ráaddás',
    recolor: null,
    sparkleColors: ['#f9a8d4', '#c4b5fd', '#93c5fd', '#fde68a', '#a7f3d0'],
    dustColors: ['#fffbeb', '#fde047', '#f9a8d4', '#c4b5fd', '#a5f3fc', '#ffffff'],
  },
  {
    id: 'csillag',
    name: 'Csillag',
    recolor: {
      body: { targetHue: 42, satMult: 1.15, lightShift: 0.04 },
      mane: { targetHue: 350, satMult: 1.1, lightShift: 0.0 },
      horn: { targetHue: 195, satMult: 1.05, lightShift: 0.02 },
    },
    sparkleColors: ['#fde047', '#fdba74', '#fb7185', '#fef08a', '#7dd3fc'],
    dustColors: ['#fffbeb', '#fde047', '#fed7aa', '#fda4af', '#bae6fd', '#ffffff'],
  },
  {
    id: 'szikra',
    name: 'Szikra',
    recolor: {
      body: { targetHue: 168, satMult: 1.0, lightShift: 0.02 },
      mane: { targetHue: 278, satMult: 1.15, lightShift: -0.02 },
      horn: { targetHue: 45, satMult: 1.25, lightShift: 0.04 },
    },
    sparkleColors: ['#6ee7b7', '#c084fc', '#5eead4', '#fde047', '#a78bfa'],
    dustColors: ['#ecfdf5', '#99f6e4', '#d8b4fe', '#fde68a', '#a7f3d0', '#ffffff'],
  },
  {
    id: 'hopehely',
    name: 'Hópehely',
    recolor: {
      body: { targetHue: 205, satMult: 0.22, lightShift: 0.18 },
      mane: { targetHue: 200, satMult: 1.05, lightShift: 0.04 },
      horn: { targetHue: 335, satMult: 1.1, lightShift: 0.02 },
    },
    sparkleColors: ['#bae6fd', '#e0f2fe', '#f9a8d4', '#ddd6fe', '#ffffff'],
    dustColors: ['#f0f9ff', '#bae6fd', '#e0e7ff', '#fce7f3', '#ffffff'],
  },
];

const sheetCache = new WeakMap();

export function getUnicornById(id) {
  for (let i = 0; i < UNICORNS.length; i += 1) {
    if (UNICORNS[i].id === id) {
      return UNICORNS[i];
    }
  }
  return UNICORNS[0];
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  const d = max - min;

  if (d === 0) {
    return [0, 0, l];
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) {
    h = ((gn - bn) / d) % 6;
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h = (h * 60 + 360) % 360;
  return [h, s, l];
}

function hueToRgb(p, q, t) {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, hn + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, hn) * 255),
    Math.round(hueToRgb(p, q, hn - 1 / 3) * 255),
  ];
}

function hueDelta(h, center) {
  let diff = ((h - center + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

/**
 * Recolors chromatic unicorn pixels (body, mane/tail, horn) in-place while
 * preserving transparent backgrounds and dark neutral pencil outlines/hooves.
 */
export function recolorUnicornPixels(data, recolor) {
  if (!recolor) {
    return data;
  }

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 10) {
      continue;
    }

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    if (s < 0.14 || l < 0.16) {
      continue;
    }

    let spec = null;
    let bandCenter = 0;
    if (h >= 185 && h < 236) {
      spec = recolor.horn;
      bandCenter = 220;
    } else if (h >= 236 && h < 288) {
      spec = recolor.body;
      bandCenter = 258;
    } else if (h >= 288 || h < 25) {
      spec = recolor.mane;
      bandCenter = 318;
    }

    if (!spec) {
      continue;
    }

    const nextHue = (spec.targetHue + hueDelta(h, bandCenter) * 0.45 + 360) % 360;
    const nextSat = clamp01(s * spec.satMult);
    const nextLight = clamp01(l + spec.lightShift);
    const [nr, ng, nb] = hslToRgb(nextHue, nextSat, nextLight);

    data[i] = Math.max(0, Math.min(255, nr));
    data[i + 1] = Math.max(0, Math.min(255, ng));
    data[i + 2] = Math.max(0, Math.min(255, nb));
  }

  return data;
}

export function buildUnicornSpritesheet(baseImage, unicorn) {
  if (!unicorn || !unicorn.recolor) {
    return baseImage;
  }

  let perBase = sheetCache.get(baseImage);
  if (!perBase) {
    perBase = new Map();
    sheetCache.set(baseImage, perBase);
  }

  if (perBase.has(unicorn.id)) {
    return perBase.get(unicorn.id);
  }

  const width = baseImage.width;
  const height = Math.min(590, baseImage.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(baseImage, 0, 0, width, height, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  recolorUnicornPixels(imageData.data, unicorn.recolor);
  ctx.putImageData(imageData, 0, 0);

  perBase.set(unicorn.id, canvas);
  return canvas;
}

export function renderUnicornPreview(canvas, sheet, frame) {
  const cssW = Math.max(1, Number(canvas.dataset.cssWidth) || 48);
  const cssH = Math.max(1, Number(canvas.dataset.cssHeight) || 42);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const pad = 2;
  const scale = Math.min((cssW - pad * 2) / frame.w, (cssH - pad * 2) / frame.h);
  const drawW = frame.w * scale;
  const drawH = frame.h * scale;
  const dx = (cssW - drawW) * 0.5;
  const dy = (cssH - drawH) * 0.5;

  ctx.drawImage(
    sheet,
    frame.x,
    frame.y,
    frame.w,
    frame.h,
    dx,
    dy,
    drawW,
    drawH,
  );
}
