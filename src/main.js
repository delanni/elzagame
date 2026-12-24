import { SoundFX } from './audio.js';
import { Game } from './game.js';
import { InputController } from './input.js';
import { Renderer } from './renderer.js';
import { SPRITES, buildSkySprites, loadSpritesheet } from './sprites.js';
import {
  DEFAULT_UNICORN_ID,
  UNICORNS,
  UNICORN_STORAGE_KEY,
  buildUnicornSpritesheet,
  getUnicornById,
  renderUnicornPreview,
} from './unicorns.js';

const SPRITESHEET_URL = new URL('../assets/spritesheet.png', import.meta.url).href;
const SKY_SPRITES_URL = new URL('../assets/sky_objects.png', import.meta.url).href;
const GROUND_BLOCKS_URL = new URL('../assets/ground_blocks.png', import.meta.url).href;

function loadSavedUnicornId() {
  try {
    return localStorage.getItem(UNICORN_STORAGE_KEY) || DEFAULT_UNICORN_ID;
  } catch {
    return DEFAULT_UNICORN_ID;
  }
}

function saveUnicornId(id) {
  try {
    localStorage.setItem(UNICORN_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors in private/restricted environments.
  }
}

function formatScore(value) {
  return String(Math.max(0, value)).padStart(5, '0');
}

function init() {
  const stage = document.querySelector('.stage');
  const canvas = document.getElementById('game-canvas');
  const scoreEl = document.getElementById('score');
  const bestScoreEl = document.getElementById('best-score');
  const treeCountEl = document.getElementById('tree-count');
  const overlayEl = document.getElementById('overlay');
  const readyPanel = overlayEl.querySelector('.overlay-panel--ready');
  const gameOverPanel = overlayEl.querySelector('.overlay-panel--gameover');
  const readyUnicornNameEl = document.getElementById('ready-unicorn-name');
  const unicornPickerEl = document.getElementById('unicorn-picker');
  const gameOverTitleEl = document.getElementById('gameover-title');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const finalTreesEl = document.getElementById('final-trees');
  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');
  const changeUnicornBtn = document.getElementById('change-unicorn-btn');
  const muteBtn = document.getElementById('mute-btn');
  const musicHudBtn = document.getElementById('music-hud-btn');
  const musicMenuBtn = document.getElementById('music-menu-btn');
  const musicMenuLabel = document.getElementById('music-menu-label');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const loadingBadge = document.getElementById('loading-badge');
  const unlockToast = document.getElementById('unlock-toast');
  const toastUnicornNameEl = document.getElementById('toast-unicorn-name');
  const dashBtn = document.getElementById('dash-btn');
  const rotateHint = document.getElementById('rotate-hint');
  const dismissRotateBtn = document.getElementById('dismiss-rotate-btn');

  let unlockToastTimer = null;

  overlayEl.dataset.mode = 'loading';

  const sound = new SoundFX();

  const updateMuteUI = () => {
    const muted = sound.isMuted();
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute(
      'aria-label',
      muted ? 'Effektek vissza' : 'Effektek némítása',
    );
  };
  updateMuteUI();

  const updateMusicUI = () => {
    const muted = sound.isMusicMuted();
    const label = muted ? 'Zene vissza' : 'Zene némítása';
    musicHudBtn.setAttribute('aria-pressed', String(muted));
    musicHudBtn.setAttribute('aria-label', label);
    musicMenuBtn.setAttribute('aria-pressed', String(muted));
    musicMenuBtn.setAttribute('aria-label', label);
    musicMenuLabel.textContent = muted ? 'Zene: KI' : 'Zene: BE';
  };
  updateMusicUI();

  muteBtn.addEventListener('click', () => {
    sound.toggleMute();
    updateMuteUI();
  });

  const handleMusicToggle = (event) => {
    event.stopPropagation();
    sound.toggleMusicMute();
    updateMusicUI();
  };
  musicHudBtn.addEventListener('click', handleMusicToggle);
  musicMenuBtn.addEventListener('click', handleMusicToggle);
  musicMenuBtn.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
  });

  // Attempt immediate background music playback; unlock() retries on first gesture.
  sound.startMusic();

  // Feature-detect Fullscreen API
  if (document.fullscreenEnabled && typeof stage.requestFullscreen === 'function') {
    fullscreenBtn.hidden = false;
    const syncFullscreenUI = () => {
      const active = document.fullscreenElement === stage;
      fullscreenBtn.dataset.active = String(active);
      fullscreenBtn.setAttribute(
        'aria-label',
        active ? 'Kilépés teljes képernyőből' : 'Teljes képernyő',
      );
    };
    fullscreenBtn.addEventListener('click', () => {
      if (document.fullscreenElement === stage) {
        document.exitFullscreen().catch(() => {});
      } else {
        stage.requestFullscreen().catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    syncFullscreenUI();
  }

  dismissRotateBtn.addEventListener('click', () => {
    rotateHint.classList.add('is-dismissed');
  });

  Promise.all([
    loadSpritesheet(SPRITESHEET_URL),
    loadSpritesheet(SKY_SPRITES_URL),
    loadSpritesheet(GROUND_BLOCKS_URL),
  ])
    .then(([spritesheet, skySheet, groundSheet]) => {
      loadingBadge.hidden = true;

      const skySprites = buildSkySprites(skySheet);
      const renderer = new Renderer(canvas, spritesheet, skySprites, groundSheet);
      const game = new Game(renderer, sound, {
        onScoreChange(score, bestScore) {
          scoreEl.textContent = formatScore(score);
          bestScoreEl.textContent = formatScore(Math.max(score, bestScore));
        },
        onCollectChange(count) {
          treeCountEl.textContent = String(count);
        },
        onStateChange({ mode, score, bestScore, collectedCount = 0 }) {
          overlayEl.dataset.mode = mode;
          readyPanel.hidden = mode !== 'ready';
          gameOverPanel.hidden = mode !== 'gameover';
          scoreEl.textContent = formatScore(score);
          bestScoreEl.textContent = formatScore(Math.max(score, bestScore));
          treeCountEl.textContent = String(collectedCount);

          if (mode === 'gameover') {
            finalScoreEl.textContent = `${score} m`;
            finalBestEl.textContent = `${bestScore} m`;
            finalTreesEl.textContent = String(collectedCount);
          }

          if (mode !== 'playing') {
            unlockToast.hidden = true;
            if (unlockToastTimer) {
              clearTimeout(unlockToastTimer);
              unlockToastTimer = null;
            }
          }
        },
        onDashUnlock() {
          unlockToast.hidden = false;
          if (unlockToastTimer) {
            clearTimeout(unlockToastTimer);
          }
          unlockToastTimer = setTimeout(() => {
            unlockToast.hidden = true;
            unlockToastTimer = null;
          }, 3500);
        },
        onDashStatusChange(status, mode) {
          const visible = mode === 'playing' && status.unlocked;
          dashBtn.hidden = !visible;
          dashBtn.dataset.state = status.active
            ? 'active'
            : status.ready
              ? 'ready'
              : 'cooldown';
        },
      });

      const optionButtons = new Map();

      const selectUnicorn = (id, { playSound = false } = {}) => {
        const unicorn = getUnicornById(id);
        const sheet = buildUnicornSpritesheet(spritesheet, unicorn);
        game.setUnicorn(unicorn, sheet);
        saveUnicornId(unicorn.id);

        optionButtons.forEach((btn, key) => {
          btn.setAttribute('aria-checked', String(key === unicorn.id));
        });

        readyUnicornNameEl.textContent = unicorn.name;
        startBtn.textContent = `Gyerünk, ${unicorn.name}!`;
        gameOverTitleEl.textContent = `Hoppá, ${unicorn.name}!`;
        toastUnicornNameEl.textContent = unicorn.name;
        dashBtn.setAttribute(
          'aria-label',
          `Dash – ${unicorn.name} szétzúzza a terrakotta akadályokat`,
        );

        if (playSound) {
          sound.unlock();
          sound.playSelect?.();
        }
      };

      const previewFrame = SPRITES.idle[0];
      for (let i = 0; i < UNICORNS.length; i += 1) {
        const unicorn = UNICORNS[i];
        const sheet = buildUnicornSpritesheet(spritesheet, unicorn);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'unicorn-option';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', 'false');
        btn.dataset.unicornId = unicorn.id;

        const preview = document.createElement('canvas');
        preview.className = 'unicorn-preview';
        preview.dataset.cssWidth = '48';
        preview.dataset.cssHeight = '42';
        preview.setAttribute('aria-hidden', 'true');
        renderUnicornPreview(preview, sheet, previewFrame);

        const label = document.createElement('span');
        label.textContent = unicorn.name;

        btn.append(preview, label);
        btn.addEventListener('click', (event) => {
          event.stopPropagation();
          selectUnicorn(unicorn.id, { playSound: true });
        });
        btn.addEventListener('pointerdown', (event) => {
          event.stopPropagation();
        });

        unicornPickerEl.append(btn);
        optionButtons.set(unicorn.id, btn);
      }

      selectUnicorn(loadSavedUnicornId());

      changeUnicornBtn.addEventListener('click', () => {
        game.returnToReady();
      });

      dashBtn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        event.stopPropagation();
        game.handleDashDown();
      });

      const handleStartClick = () => {
        game.start();
      };
      startBtn.addEventListener('click', handleStartClick);
      restartBtn.addEventListener('click', handleStartClick);

      new InputController(stage, {
        onActionDown: () => game.handleActionDown(),
        onActionUp: () => game.handleActionUp(),
        onDashDown: () => game.handleDashDown(),
        onRestartKey: () => game.handleRestartKey(),
        onMuteKey: () => {
          sound.toggleMute();
          updateMuteUI();
        },
      });

      const onResize = () => {
        renderer.resize();
        game.render();
      };
      window.addEventListener('resize', onResize);
      if (typeof ResizeObserver === 'function') {
        const resizeObserver = new ResizeObserver(onResize);
        resizeObserver.observe(stage);
      }

      document.addEventListener('visibilitychange', () => {
        game.setPaused(document.hidden);
        sound.setPageHidden(document.hidden);
        if (!document.hidden) {
          lastTimestamp = performance.now();
        }
      });

      let lastTimestamp = performance.now();
      const loop = (timestamp) => {
        const rawDt = (timestamp - lastTimestamp) / 1000;
        lastTimestamp = timestamp;
        game.update(rawDt);
        game.render();
        requestAnimationFrame(loop);
      };

      game.render();
      requestAnimationFrame(loop);
    })
    .catch((err) => {
      console.error(err);
      loadingBadge.textContent = 'Nem sikerült betölteni a grafikát.';
    });
}

init();
