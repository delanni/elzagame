export const CONFIG = {
  WORLD_HEIGHT: 450,
  MIN_WORLD_WIDTH: 640,
  PLAYER_SCREEN_X_RATIO: 0.22,
  PLAYER_SCREEN_X_MIN: 120,
  PLAYER_SCREEN_X_MAX: 210,

  SPRITE_SCALE: 0.56,
  TREE_SCALE_MIN: 0.82,
  TREE_SCALE_MAX: 1.15,
  TREE_BASE_SCALE: 0.65,

  PHYSICS: {
    gravity: 1950,
    jumpVelocity: -690,
    doubleJumpVelocity: -610,
    maxJumps: 2,
    jumpCutGravityMult: 2.1,
    coyoteTime: 0.1,
    jumpBufferTime: 0.12,
    maxFallSpeed: 1250,
  },

  SPEED: {
    initial: 320,
    max: 620,
    accelPerSecond: 6.5,
  },

  COLLIDER: {
    leftOffset: 26,
    rightOffset: 32,
    height: 56,
    landingTolerance: 14,
  },

  TERRAIN: {
    startBlockWidth: 920,
    startTopY: 325,
    minTopY: 190,
    maxTopY: 365,
    maxStepUp: 82,
    maxStepDown: 110,
    minBlockWidth: 230,
    maxBlockWidth: 620,
    treeEdgeMargin: 48,
    treeMinSpacing: 86,
    treeChancePerSlot: 0.58,
    spawnAhead: 560,
    pruneBehind: 420,
  },

  ANIM: {
    runFpsBase: 10,
    runFpsMax: 16,
    idleFps: 4.5,
    jumpTakeoffDuration: 0.065,
    jumpFallVyThreshold: 130,
  },

  SCORE: {
    metersPerWorldUnit: 0.04,
    storageKey: 'elzagame:highScore',
  },

  COLLECTIBLE: {
    width: 28,
    height: 36,
    pixelSize: 2.5,
    blockChance: 0.7,
    maxPerBlock: 2,
    gapChance: 0.32,
    groundOffsetY: 30,
    highOffsetY: 82,
    gapOffsetY: 66,
    pickupPadding: 8,
  },

  DASH: {
    unlockDistanceMeters: 200,
    duration: 0.28,
    cooldown: 0.5,
    speedMultiplier: 1.75,
    runFrameIndex: 1,
  },

  OBSTACLE: {
    unlockDistanceMeters: 300,
    width: 36,
    height: 54,
    blockChance: 0.65,
    edgeMarginLeft: 115,
    edgeMarginRight: 80,
    minSpacing: 280,
    collisionInset: 4,
  },

  PARTICLES: {
    pixieDustRateRun: 24,
    pixieDustRateAir: 8,
    pixieDustRateDash: 48,
    pixieDustMinLife: 1.0,
    pixieDustMaxLife: 2.0,
    pixieDustGravity: 28,
    pixieDustDrag: 1.15,
    explosionCount: 22,
    explosionMinSpeed: 75,
    explosionMaxSpeed: 210,
    explosionGravity: 290,
    explosionMinLife: 0.45,
    explosionMaxLife: 0.9,
    terracottaCount: 28,
    terracottaGravity: 620,
    terracottaMinLife: 0.55,
    terracottaMaxLife: 1.15,
  },
};
