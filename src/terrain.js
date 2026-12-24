import { CONFIG } from './config.js';
import { GROUND_SPRITES } from './sprites.js';

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function snapBlockWidth(rawWidth) {
  const { capWidth, tileSize } = GROUND_SPRITES;
  const centerCount = Math.max(
    3,
    Math.round((rawWidth - 2 * capWidth) / tileSize),
  );
  return Math.round(2 * capWidth + centerCount * tileSize);
}

export class TerrainGenerator {
  constructor() {
    this.blocks = [];
    this.nextId = 1;
    this.nextCollectibleId = 1;
    this.nextObstacleId = 1;
    this.startX = 110;
  }

  reset() {
    this.blocks = [];
    this.nextId = 1;
    this.nextCollectibleId = 1;
    this.nextObstacleId = 1;

    const startWidth = snapBlockWidth(CONFIG.TERRAIN.startBlockWidth);
    const startBlock = {
      id: this.nextId++,
      x: -100,
      width: startWidth,
      topY: CONFIG.TERRAIN.startTopY,
      trees: this.#createStartTrees(startWidth),
      obstacles: [],
      collectibles: [
        {
          id: this.nextCollectibleId++,
          x: 340,
          y: CONFIG.TERRAIN.startTopY - CONFIG.COLLECTIBLE.groundOffsetY,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        },
      ],
      seed: Math.random() * 1000,
    };
    this.blocks.push(startBlock);
    return startBlock;
  }

  #createStartTrees(blockWidth) {
    // Keep the immediate spawn spot clear while framing the opening scene.
    const candidates = [110, 445, 650, 790].filter(
      (offset) => offset <= blockWidth - CONFIG.TERRAIN.treeEdgeMargin,
    );
    const chosen = candidates.slice(0, 3);
    return chosen.map((offsetX, index) => ({
      offsetX: offsetX + randomRange(-18, 18),
      type: index % 2,
      scale: randomRange(
        CONFIG.TREE_SCALE_MIN,
        CONFIG.TREE_SCALE_MAX,
      ),
      flipX: Math.random() < 0.5,
    }));
  }

  #scatterTrees(blockWidth) {
    const {
      treeEdgeMargin,
      treeMinSpacing,
      treeChancePerSlot,
    } = CONFIG.TERRAIN;

    const minX = treeEdgeMargin;
    const maxX = blockWidth - treeEdgeMargin;
    if (maxX <= minX) {
      return [];
    }

    const trees = [];
    let cursor = minX + randomRange(0, treeMinSpacing * 0.4);

    while (cursor <= maxX) {
      if (Math.random() < treeChancePerSlot) {
        const jitter = randomRange(-16, 16);
        const offsetX = clamp(cursor + jitter, minX, maxX);
        trees.push({
          offsetX,
          type: Math.random() < 0.5 ? 0 : 1,
          scale: randomRange(CONFIG.TREE_SCALE_MIN, CONFIG.TREE_SCALE_MAX),
          flipX: Math.random() < 0.5,
        });
        cursor += treeMinSpacing + randomRange(10, 52);
      } else {
        cursor += treeMinSpacing * 0.75;
      }
    }

    return trees;
  }

  #createBlockObstacles(block) {
    const {
      width,
      height,
      blockChance,
      edgeMarginLeft,
      edgeMarginRight,
      minSpacing,
    } = CONFIG.OBSTACLE;

    if (
      block.width < edgeMarginLeft + edgeMarginRight + width ||
      Math.random() >= blockChance
    ) {
      return [];
    }

    const minX = block.x + edgeMarginLeft;
    const maxX = block.x + block.width - edgeMarginRight;
    const obstacles = [];

    if (block.width >= 560 && maxX - minX >= minSpacing) {
      const firstMax = (minX + maxX) * 0.5 - minSpacing * 0.5;
      const firstX = randomRange(minX, Math.max(minX, firstMax));
      const secondMin = Math.min(maxX, firstX + minSpacing);
      const secondX = randomRange(secondMin, maxX);
      obstacles.push(
        {
          id: this.nextObstacleId++,
          x: firstX,
          y: block.topY,
          width,
          height,
          broken: false,
        },
        {
          id: this.nextObstacleId++,
          x: secondX,
          y: block.topY,
          width,
          height,
          broken: false,
        },
      );
    } else {
      obstacles.push({
        id: this.nextObstacleId++,
        x: randomRange(minX, maxX),
        y: block.topY,
        width,
        height,
        broken: false,
      });
    }

    return obstacles;
  }

  #createBlockCollectibles(prev, block, gap, obstacles = []) {
    const {
      blockChance,
      maxPerBlock,
      gapChance,
      groundOffsetY,
      highOffsetY,
      gapOffsetY,
    } = CONFIG.COLLECTIBLE;

    const resolveOffsetY = (x, isHigh) => {
      if (isHigh) {
        return highOffsetY;
      }
      for (let i = 0; i < obstacles.length; i += 1) {
        if (Math.abs(x - obstacles[i].x) < 46) {
          return highOffsetY;
        }
      }
      return groundOffsetY;
    };

    const collectibles = [];

    if (gap >= 85 && Math.random() < gapChance) {
      collectibles.push({
        id: this.nextCollectibleId++,
        x: prev.x + prev.width + gap * 0.5,
        y: Math.min(prev.topY, block.topY) - gapOffsetY,
        collected: false,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const minX = block.x + 64;
    const maxX = block.x + block.width - 64;
    if (maxX > minX && Math.random() < blockChance) {
      const canFitTwo = maxX - minX >= 120;
      const count =
        canFitTwo && Math.random() < 0.45 ? maxPerBlock : 1;

      if (count === 1) {
        const cx = randomRange(minX, maxX);
        const isHigh = Math.random() < 0.4;
        collectibles.push({
          id: this.nextCollectibleId++,
          x: cx,
          y: block.topY - resolveOffsetY(cx, isHigh),
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      } else {
        const firstMax = (minX + maxX) * 0.5 - 60;
        const firstX = randomRange(minX, Math.max(minX, firstMax));
        const secondMin = Math.min(maxX, firstX + 120);
        const secondX = randomRange(secondMin, maxX);
        const positions = [firstX, secondX];
        for (let i = 0; i < positions.length; i += 1) {
          const cx = positions[i];
          const isHigh = Math.random() < 0.4;
          collectibles.push({
            id: this.nextCollectibleId++,
            x: cx,
            y: block.topY - resolveOffsetY(cx, isHigh),
            collected: false,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }
    }

    return collectibles;
  }

  /**
   * Computes the horizontal distance covered during a single jump from prevTopY
   * to nextTopY (deltaY = nextTopY - prevTopY; positive when landing lower,
   * negative when jumping up).
   */
  computeMaxSafeGap(speed, deltaY) {
    const g = CONFIG.PHYSICS.gravity;
    const v0 = Math.abs(CONFIG.PHYSICS.jumpVelocity);
    const discriminant = v0 * v0 + 2 * g * deltaY;
    if (discriminant <= 0) {
      return 0;
    }
    const flightTime = (v0 + Math.sqrt(discriminant)) / g;
    return flightTime * speed;
  }

  #spawnNextBlock(currentSpeed) {
    const prev = this.blocks[this.blocks.length - 1];
    const {
      minTopY,
      maxTopY,
      maxStepUp,
      maxStepDown,
      minBlockWidth,
      maxBlockWidth,
    } = CONFIG.TERRAIN;

    let deltaY = randomRange(-maxStepUp, maxStepDown);
    if (Math.abs(deltaY) < 16) {
      deltaY = 0;
    }

    let nextTopY = clamp(prev.topY + deltaY, minTopY, maxTopY);
    deltaY = nextTopY - prev.topY;

    // Ensure deltaY stays comfortably within single-jump reach even with rounding.
    if (deltaY < -maxStepUp) {
      nextTopY = prev.topY - maxStepUp;
      deltaY = nextTopY - prev.topY;
    }

    const maxSafeGap = this.computeMaxSafeGap(currentSpeed, deltaY);
    const upperGap = Math.max(0, maxSafeGap * 0.66);
    const speedFactor = clamp(
      (currentSpeed - CONFIG.SPEED.initial) /
        (CONFIG.SPEED.max - CONFIG.SPEED.initial),
      0,
      1,
    );
    const minGap = Math.min(upperGap, 108 + speedFactor * 55);
    const gap = Math.min(randomRange(minGap, upperGap), upperGap);

    const width = snapBlockWidth(randomRange(minBlockWidth, maxBlockWidth));
    const block = {
      id: this.nextId++,
      x: prev.x + prev.width + gap,
      width,
      topY: Math.round(nextTopY),
      trees: this.#scatterTrees(width),
      obstacles: [],
      collectibles: [],
      seed: Math.random() * 1000,
    };
    const blockStartMeters =
      (block.x - this.startX) * CONFIG.SCORE.metersPerWorldUnit;
    if (blockStartMeters >= CONFIG.OBSTACLE.unlockDistanceMeters) {
      block.obstacles = this.#createBlockObstacles(block);
    }
    block.collectibles = this.#createBlockCollectibles(
      prev,
      block,
      gap,
      block.obstacles,
    );

    this.blocks.push(block);
    return block;
  }

  update(cameraX, worldWidth, currentSpeed) {
    if (this.blocks.length === 0) {
      this.reset();
    }

    const targetRight = cameraX + worldWidth + CONFIG.TERRAIN.spawnAhead;
    while (true) {
      const last = this.blocks[this.blocks.length - 1];
      if (last.x + last.width >= targetRight) {
        break;
      }
      this.#spawnNextBlock(currentSpeed);
    }

    const pruneX = cameraX - CONFIG.TERRAIN.pruneBehind;
    while (
      this.blocks.length > 1 &&
      this.blocks[0].x + this.blocks[0].width < pruneX
    ) {
      this.blocks.shift();
    }
  }

  getBlocks() {
    return this.blocks;
  }

  getGroundYAt(x) {
    for (let i = 0; i < this.blocks.length; i += 1) {
      const block = this.blocks[i];
      if (x >= block.x && x <= block.x + block.width) {
        return block.topY;
      }
    }
    return null;
  }
}
