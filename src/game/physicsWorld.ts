import Matter from 'matter-js';
import {
  getLevelDifficulty,
  type ObstacleMotion,
  type ObstacleShatterEvent,
  type ObstacleStyle,
  type PhysicsConfig,
} from './types';

export const BIRD_RADIUS = 16;
export const SUPER_BIRD_SMASH_RADIUS = 25;
export const PIPE_WIDTH = 64;
export const GROUND_HEIGHT = 84;
export const PIPE_SPAWN_SPACING = 248;
export const PIPE_LOOKAHEAD_MIN_X = 1900;
export const WRAITH_RADIUS = 15;

const PILLAR_OVERSHOOT = 160;

export interface PipeObstacle {
  id: number;
  topPipe: Matter.Body;
  bottomPipe: Matter.Body;
  scoreSensor: Matter.Body;
  topHeight: number;
  bottomHeight: number;
  scored: boolean;
  baseGapCenterY: number;
  gapCenterY: number;
  baseGapHeight: number;
  gapHeight: number;
  prevX: number;
  prevTopLipY: number;
  prevBottomLipY: number;
  topBroken: boolean;
  bottomBroken: boolean;
  style: ObstacleStyle;
  motion: ObstacleMotion;
  phase: number;
  bobAmplitude: number;
  bobSpeed: number;
}

export interface RoamingHazard {
  id: number;
  body: Matter.Body;
  baseY: number;
  prevX: number;
  prevY: number;
  amplitude: number;
  speed: number;
  phase: number;
  kind: 'wraith' | 'bat';
}

export interface PhysicsWorldCallbacks {
  onScore: () => void;
  onCrash: (hitGround: boolean) => void;
  onGroundSplat?: () => void;
  onGodGroundBounce?: () => void;
  onObstacleShatter?: (event: ObstacleShatterEvent) => void;
}

const OBSTACLE_STYLES: ObstacleStyle[] = ['iron_gate', 'bone_totem', 'thorn_monolith'];

export class FloppyPhysicsWorld {
  public engine: Matter.Engine;
  public bird: Matter.Body;
  public ground: Matter.Body;
  public ceiling: Matter.Body;
  public pipes: PipeObstacle[] = [];
  public hazards: RoamingHazard[] = [];

  public width: number;
  public height: number;
  public config: PhysicsConfig;

  private nextPipeId = 1;
  private nextHazardId = 1;
  private isCrashed = false;
  public hasHitGround = false;
  public isIdle = true;
  public godMode = false;
  public score = 0;
  private graceRemainingMs = 0;
  public prevBirdPos: { x: number; y: number };
  private simTimeMs = 0;
  private idleTimeMs = 0;
  private callbacks: PhysicsWorldCallbacks;

  constructor(
    width: number,
    height: number,
    config: PhysicsConfig,
    callbacks: PhysicsWorldCallbacks,
  ) {
    this.width = width;
    this.height = height;
    this.config = { ...config };
    this.callbacks = callbacks;

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: config.gravity, scale: 0.001 },
    });

    const birdX = this.getBirdStartX();
    const birdY = this.getBirdStartY();

    // Always create bird as a dynamic body so Matter.js initializes finite mass/inertia
    this.bird = Matter.Bodies.circle(birdX, birdY, BIRD_RADIUS, {
      label: 'bird',
      restitution: 0.45,
      frictionAir: 0.012,
      density: 0.004,
      isStatic: false,
    });
    this.prevBirdPos = { x: birdX, y: birdY };

    this.ground = Matter.Bodies.rectangle(
      width / 2,
      height - GROUND_HEIGHT / 2,
      width * 2,
      GROUND_HEIGHT,
      {
        label: 'ground',
        isStatic: true,
        friction: 0.9,
      },
    );

    this.ceiling = Matter.Bodies.rectangle(width / 2, -24, width * 2, 48, {
      label: 'ceiling',
      isStatic: true,
    });

    Matter.World.add(this.engine.world, [this.bird, this.ground, this.ceiling]);
    this.attachCollisionHandlers();
  }

  private getBirdStartX(): number {
    return Math.max(88, Math.min(this.width * 0.28, 160));
  }

  private getBirdStartY(): number {
    return (this.height - GROUND_HEIGHT) * 0.44;
  }

  private attachCollisionHandlers(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) {
        const labels = [pair.bodyA.label, pair.bodyB.label];
        if (!labels.includes('bird')) continue;

        const otherBody = pair.bodyA.label === 'bird' ? pair.bodyB : pair.bodyA;

        if (otherBody.label === 'score_sensor') {
          const obstacle = this.pipes.find((p) => p.scoreSensor.id === otherBody.id);
          if (obstacle && !obstacle.scored && !this.isCrashed) {
            obstacle.scored = true;
            this.score += 1;
            this.callbacks.onScore();
          }
          continue;
        }

        if (otherBody.label === 'ground') {
          if (this.godMode && !this.isCrashed) {
            if (this.bird.velocity.y > 0.5) {
              this.callbacks.onGodGroundBounce?.();
            }
            Matter.Body.setVelocity(this.bird, {
              x: 0,
              y: -Math.max(4.8, this.config.flapImpulse * 0.72),
            });
            continue;
          }

          const firstGroundHit = !this.hasHitGround;
          this.hasHitGround = true;
          Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
          Matter.Body.setAngularVelocity(this.bird, 0);

          if (!this.isCrashed) {
            this.isCrashed = true;
            this.callbacks.onCrash(true);
          } else if (firstGroundHit) {
            this.callbacks.onGroundSplat?.();
          }
          continue;
        }

        if (otherBody.label === 'pipe') {
          if (this.godMode && !this.isCrashed) {
            const obstacle = this.pipes.find(
              (p) => p.topPipe.id === otherBody.id || p.bottomPipe.id === otherBody.id,
            );
            if (obstacle) {
              this.smashPillar(obstacle, obstacle.topPipe.id === otherBody.id);
            }
            continue;
          }
          if (this.graceRemainingMs > 0) {
            continue;
          }

          if (!this.isCrashed) {
            this.isCrashed = true;
            // Comical backward/upward bonk rebound + wild spin
            Matter.Body.setVelocity(this.bird, { x: -2.2, y: -4.4 });
            Matter.Body.setAngularVelocity(this.bird, 0.36);
            this.callbacks.onCrash(false);
          }
          continue;
        }

        if (otherBody.label === 'hazard') {
          if (this.godMode && !this.isCrashed) {
            this.smashHazardByBodyId(otherBody.id);
            continue;
          }
          if (this.graceRemainingMs > 0) {
            continue;
          }

          if (!this.isCrashed) {
            this.isCrashed = true;
            Matter.Body.setVelocity(this.bird, { x: -2.2, y: -4.4 });
            Matter.Body.setAngularVelocity(this.bird, 0.36);
            this.callbacks.onCrash(false);
          }
        }
      }
    });
  }

  private smashPillar(obstacle: PipeObstacle, isTop: boolean): void {
    if (isTop) {
      if (obstacle.topBroken) return;
      obstacle.topBroken = true;
      obstacle.topPipe.isSensor = true;
      const hitY = Math.min(
        this.bird.position.y,
        obstacle.gapCenterY - obstacle.gapHeight * 0.5 - 24,
      );
      this.callbacks.onObstacleShatter?.({
        kind: 'top_pillar',
        x: obstacle.topPipe.position.x,
        y: Math.max(40, hitY),
        style: obstacle.style,
      });
    } else {
      if (obstacle.bottomBroken) return;
      obstacle.bottomBroken = true;
      obstacle.bottomPipe.isSensor = true;
      const hitY = Math.max(
        this.bird.position.y,
        obstacle.gapCenterY + obstacle.gapHeight * 0.5 + 24,
      );
      this.callbacks.onObstacleShatter?.({
        kind: 'bottom_pillar',
        x: obstacle.bottomPipe.position.x,
        y: Math.min(this.height - GROUND_HEIGHT - 24, hitY),
        style: obstacle.style,
      });
    }

    if (!obstacle.scored) {
      obstacle.scored = true;
      this.score += 1;
      this.callbacks.onScore();
    }
  }

  private smashHazardByBodyId(bodyId: number): void {
    const idx = this.hazards.findIndex((h) => h.body.id === bodyId);
    if (idx === -1) return;
    const [removed] = this.hazards.splice(idx, 1);
    Matter.World.remove(this.engine.world, removed.body);
    this.callbacks.onObstacleShatter?.({
      kind: 'hazard',
      x: removed.body.position.x,
      y: removed.body.position.y,
      hazardKind: removed.kind,
    });
    this.score += 1;
    this.callbacks.onScore();
  }

  public setGodMode(enabled: boolean, grantGrace = false): void {
    this.godMode = enabled;
    if (!enabled && grantGrace) {
      this.graceRemainingMs = 650;
    } else if (enabled) {
      this.graceRemainingMs = 0;
    }
    const sensorMode = enabled || this.graceRemainingMs > 0;
    for (const obs of this.pipes) {
      obs.topPipe.isSensor = sensorMode || obs.topBroken;
      obs.bottomPipe.isSensor = sensorMode || obs.bottomBroken;
    }
    for (const h of this.hazards) {
      h.body.isSensor = sensorMode;
    }
  }

  public getEffectivePipeSpeed(): number {
    return getLevelDifficulty(this.score, this.config).effectiveSpeed;
  }

  public getCurrentLevel(): number {
    return getLevelDifficulty(this.score, this.config).level;
  }

  public updateConfig(nextConfig: PhysicsConfig): void {
    this.config = { ...nextConfig };
    this.engine.gravity.y = nextConfig.gravity;
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;

    Matter.Body.setPosition(this.ground, {
      x: width / 2,
      y: height - GROUND_HEIGHT / 2,
    });
    Matter.Body.setPosition(this.ceiling, {
      x: width / 2,
      y: -24,
    });

    if (this.isIdle) {
      const bx = this.getBirdStartX();
      const by = this.getBirdStartY();
      Matter.Body.setPosition(this.bird, { x: bx, y: by });
      Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
      this.prevBirdPos.x = bx;
      this.prevBirdPos.y = by;
    }
  }

  public startPlay(): void {
    this.isIdle = false;
    this.isCrashed = false;
    this.hasHitGround = false;
    this.score = 0;
    this.graceRemainingMs = 0;
    this.simTimeMs = 0;
    this.nextPipeId = 1;
    this.nextHazardId = 1;

    const bx = this.getBirdStartX();
    const by = this.getBirdStartY();
    Matter.Body.setPosition(this.bird, { x: bx, y: by });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
    Matter.Body.setAngle(this.bird, 0);
    Matter.Body.setAngularVelocity(this.bird, 0);
    this.prevBirdPos.x = bx;
    this.prevBirdPos.y = by;

    this.clearObstacles();
    const firstPipeX = Math.max(bx + 360, Math.min(this.width * 0.78, 520));
    const lookaheadLimit = Math.max(this.width + 1350, PIPE_LOOKAHEAD_MIN_X);
    for (let sx = firstPipeX; sx <= lookaheadLimit; sx += PIPE_SPAWN_SPACING) {
      this.spawnPipe(sx);
    }
  }

  public resetToTitle(): void {
    this.isIdle = true;
    this.isCrashed = false;
    this.hasHitGround = false;
    this.score = 0;
    this.graceRemainingMs = 0;
    this.simTimeMs = 0;
    this.idleTimeMs = 0;
    this.clearObstacles();
    const bx = this.getBirdStartX();
    const by = this.getBirdStartY();
    Matter.Body.setPosition(this.bird, { x: bx, y: by });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
    Matter.Body.setAngle(this.bird, 0);
    Matter.Body.setAngularVelocity(this.bird, 0);
    this.prevBirdPos.x = bx;
    this.prevBirdPos.y = by;
  }

  public capturePrevState(): void {
    this.prevBirdPos.x = this.bird.position.x;
    this.prevBirdPos.y = this.bird.position.y;

    for (const obs of this.pipes) {
      obs.prevX = obs.topPipe.position.x;
      obs.prevTopLipY = obs.gapCenterY - obs.gapHeight * 0.5;
      obs.prevBottomLipY = obs.gapCenterY + obs.gapHeight * 0.5;
    }

    for (const h of this.hazards) {
      h.prevX = h.body.position.x;
      h.prevY = h.body.position.y;
    }
  }

  public hoverIdle(fixedDeltaMs: number): void {
    if (!this.isIdle) return;
    this.idleTimeMs += fixedDeltaMs;
    const baseY = this.getBirdStartY();
    const bobOffset = Math.sin(this.idleTimeMs * 0.0055) * 9;
    Matter.Body.setPosition(this.bird, {
      x: this.getBirdStartX(),
      y: baseY + bobOffset,
    });
    Matter.Body.setVelocity(this.bird, { x: 0, y: 0 });
  }

  public flap(): void {
    if (this.isCrashed) return;
    this.isIdle = false;
    Matter.Body.setVelocity(this.bird, {
      x: 0,
      y: -this.config.flapImpulse,
    });
  }

  public step(fixedDeltaMs: number, scrollPipes: boolean): void {
    const dtScale = fixedDeltaMs / (1000 / 60);
    this.simTimeMs += fixedDeltaMs;
    const tSec = this.simTimeMs * 0.001;
    const diff = getLevelDifficulty(this.score, this.config);

    if (this.graceRemainingMs > 0) {
      this.graceRemainingMs = Math.max(0, this.graceRemainingMs - fixedDeltaMs);
      if (this.graceRemainingMs === 0 && !this.godMode) {
        for (const obs of this.pipes) {
          obs.topPipe.isSensor = obs.topBroken;
          obs.bottomPipe.isSensor = obs.bottomBroken;
        }
        for (const h of this.hazards) {
          h.body.isSensor = false;
        }
      }
    }

    if (scrollPipes && !this.isCrashed) {
      const dx = -diff.effectiveSpeed * dtScale;
      const playableHeight = this.height - GROUND_HEIGHT;

      for (const obstacle of this.pipes) {
        const nextX = obstacle.topPipe.position.x + dx;

        // Apply moving gate physics if enabled
        let targetCenterY = obstacle.baseGapCenterY;
        let targetGap = obstacle.baseGapHeight;

        if (this.config.movingObstacles) {
          if (obstacle.motion === 'vertical_bob') {
            targetCenterY =
              obstacle.baseGapCenterY +
              Math.sin(tSec * obstacle.bobSpeed + obstacle.phase) * obstacle.bobAmplitude;
          } else if (obstacle.motion === 'jaw_clamp') {
            const clampDelta = Math.sin(tSec * (obstacle.bobSpeed * 1.25) + obstacle.phase) * 18;
            targetGap = Math.max(94, obstacle.baseGapHeight + clampDelta);
          }
        }

        // Clamp gap center safely inside playable bounds
        const minC = 58 + targetGap / 2;
        const maxC = Math.max(minC + 10, playableHeight - 58 - targetGap / 2);
        targetCenterY = Math.max(minC, Math.min(maxC, targetCenterY));

        obstacle.gapCenterY = targetCenterY;
        obstacle.gapHeight = targetGap;

        const topLipY = targetCenterY - targetGap / 2;
        const bottomLipY = targetCenterY + targetGap / 2;

        Matter.Body.setPosition(obstacle.topPipe, {
          x: nextX,
          y: topLipY - obstacle.topHeight / 2,
        });
        Matter.Body.setPosition(obstacle.bottomPipe, {
          x: nextX,
          y: bottomLipY + obstacle.bottomHeight / 2,
        });
        Matter.Body.setPosition(obstacle.scoreSensor, {
          x: nextX + PIPE_WIDTH * 0.25,
          y: targetCenterY,
        });
      }

      // Move and bob roaming phantom hazards
      for (const hazard of this.hazards) {
        const nextX = hazard.body.position.x + dx * 1.08;
        const nextY =
          hazard.baseY + Math.sin(tSec * hazard.speed + hazard.phase) * hazard.amplitude;
        Matter.Body.setPosition(hazard.body, { x: nextX, y: nextY });
      }

      // Remove off-screen pipes
      while (this.pipes.length > 0 && this.pipes[0].topPipe.position.x < -PIPE_WIDTH) {
        const removed = this.pipes.shift()!;
        Matter.World.remove(this.engine.world, [
          removed.topPipe,
          removed.bottomPipe,
          removed.scoreSensor,
        ]);
      }

      // Remove off-screen roaming hazards
      while (this.hazards.length > 0 && this.hazards[0].body.position.x < -50) {
        const removed = this.hazards.shift()!;
        Matter.World.remove(this.engine.world, removed.body);
      }

      // Keep a full horizon of upcoming obstacles queued ahead for panoramic & 1st-person visibility
      const lookaheadLimit = Math.max(this.width + 1350, PIPE_LOOKAHEAD_MIN_X);
      let lastPipe = this.pipes[this.pipes.length - 1];
      while (!lastPipe || lastPipe.topPipe.position.x < lookaheadLimit) {
        const spawnX = lastPipe
          ? lastPipe.topPipe.position.x + diff.effectiveSpacing
          : Math.max(this.getBirdStartX() + 360, Math.min(this.width * 0.78, 520));
        this.spawnPipe(spawnX);
        lastPipe = this.pipes[this.pipes.length - 1];
      }
    }

    // Keep bird horizontally locked to its anchor X unless bouncing post-crash
    if (!this.isIdle && !this.isCrashed) {
      const targetX = this.getBirdStartX();
      if (Math.abs(this.bird.position.x - targetX) > 0.01) {
        Matter.Body.setPosition(this.bird, {
          x: targetX,
          y: this.bird.position.y,
        });
      }
      if (this.bird.velocity.x !== 0) {
        Matter.Body.setVelocity(this.bird, { x: 0, y: this.bird.velocity.y });
      }
      Matter.Body.setAngle(this.bird, 0);
      Matter.Body.setAngularVelocity(this.bird, 0);

      // In God Mode, muscular super-bird shoulders shatter nearby obstacles and skim-bounce off ground
      if (this.godMode) {
        const bx = this.bird.position.x;
        const by = this.bird.position.y;
        const halfW = PIPE_WIDTH * 0.5 + SUPER_BIRD_SMASH_RADIUS;

        for (const obstacle of this.pipes) {
          if (Math.abs(obstacle.topPipe.position.x - bx) <= halfW) {
            const topLipY = obstacle.gapCenterY - obstacle.gapHeight * 0.5;
            const bottomLipY = obstacle.gapCenterY + obstacle.gapHeight * 0.5;
            if (!obstacle.topBroken && by - SUPER_BIRD_SMASH_RADIUS < topLipY) {
              this.smashPillar(obstacle, true);
            }
            if (!obstacle.bottomBroken && by + SUPER_BIRD_SMASH_RADIUS > bottomLipY) {
              this.smashPillar(obstacle, false);
            }
          }
        }

        for (let i = this.hazards.length - 1; i >= 0; i--) {
          const h = this.hazards[i];
          const dx = h.body.position.x - bx;
          const dy = h.body.position.y - by;
          const reach = SUPER_BIRD_SMASH_RADIUS + WRAITH_RADIUS;
          if (dx * dx + dy * dy <= reach * reach) {
            this.smashHazardByBodyId(h.body.id);
          }
        }

        const groundFloor = this.height - GROUND_HEIGHT - SUPER_BIRD_SMASH_RADIUS;
        if (by >= groundFloor && this.bird.velocity.y > 0) {
          Matter.Body.setPosition(this.bird, { x: targetX, y: groundFloor });
          Matter.Body.setVelocity(this.bird, {
            x: 0,
            y: -Math.max(4.8, this.config.flapImpulse * 0.72),
          });
          this.callbacks.onGodGroundBounce?.();
        }
      }
    }

    Matter.Engine.update(this.engine, fixedDeltaMs);
  }

  private spawnPipe(spawnX: number): void {
    const playableHeight = this.height - GROUND_HEIGHT;
    const diff = getLevelDifficulty(this.score, this.config);
    const gap = Math.max(96, Math.min(diff.effectiveGap, playableHeight * 0.45));
    const minMargin = 72;
    const minCenter = minMargin + gap / 2;
    const maxCenter = Math.max(minCenter + 20, playableHeight - minMargin - gap / 2);
    const baseGapCenterY = minCenter + Math.random() * (maxCenter - minCenter);

    const pipeNumber = this.nextPipeId++;
    const style = OBSTACLE_STYLES[(pipeNumber - 1) % OBSTACLE_STYLES.length];

    // Assign moving obstacle behavior scaling with current level when moving obstacles are active
    let motion: ObstacleMotion = 'static';
    if (this.config.movingObstacles && pipeNumber >= 2) {
      const roll = Math.random();
      if (roll < diff.motionChance * 0.62) {
        motion = 'vertical_bob';
      } else if (roll < diff.motionChance) {
        motion = 'jaw_clamp';
      }
    }

    const topHeight = playableHeight + PILLAR_OVERSHOOT;
    const bottomHeight = playableHeight + PILLAR_OVERSHOOT;

    const topLipY = baseGapCenterY - gap / 2;
    const bottomLipY = baseGapCenterY + gap / 2;
    const sensorActive = this.godMode || this.graceRemainingMs > 0;

    const topPipe = Matter.Bodies.rectangle(
      spawnX,
      topLipY - topHeight / 2,
      PIPE_WIDTH,
      topHeight,
      {
        label: 'pipe',
        isStatic: true,
        isSensor: sensorActive,
        friction: 0,
      },
    );

    const bottomPipe = Matter.Bodies.rectangle(
      spawnX,
      bottomLipY + bottomHeight / 2,
      PIPE_WIDTH,
      bottomHeight,
      {
        label: 'pipe',
        isStatic: true,
        isSensor: sensorActive,
        friction: 0,
      },
    );

    const scoreSensor = Matter.Bodies.rectangle(
      spawnX + PIPE_WIDTH * 0.25,
      baseGapCenterY,
      10,
      gap + 40,
      {
        label: 'score_sensor',
        isStatic: true,
        isSensor: true,
      },
    );

    Matter.World.add(this.engine.world, [topPipe, bottomPipe, scoreSensor]);

    this.pipes.push({
      id: pipeNumber,
      topPipe,
      bottomPipe,
      scoreSensor,
      topHeight,
      bottomHeight,
      scored: false,
      baseGapCenterY,
      gapCenterY: baseGapCenterY,
      baseGapHeight: gap,
      gapHeight: gap,
      prevX: spawnX,
      prevTopLipY: topLipY,
      prevBottomLipY: bottomLipY,
      topBroken: false,
      bottomBroken: false,
      style,
      motion,
      phase: Math.random() * Math.PI * 2,
      bobAmplitude: (28 + Math.random() * 20) * Math.min(1.45, 1 + (diff.level - 1) * 0.07),
      bobSpeed: (1.65 + Math.random() * 0.85) * diff.motionSpeedMult,
    });

    // Spawn roaming spectral bats/wraiths more frequently on higher levels
    if (this.config.movingObstacles && pipeNumber >= 2 && pipeNumber % diff.hazardEveryN === 0) {
      const hazardX = spawnX + diff.effectiveSpacing * 0.5;
      const midY = playableHeight * (0.3 + Math.random() * 0.4);
      const hazardBody = Matter.Bodies.circle(hazardX, midY, WRAITH_RADIUS, {
        label: 'hazard',
        isStatic: true,
        isSensor: sensorActive,
      });
      Matter.World.add(this.engine.world, hazardBody);
      this.hazards.push({
        id: this.nextHazardId++,
        body: hazardBody,
        baseY: midY,
        prevX: hazardX,
        prevY: midY,
        amplitude: Math.min(64, playableHeight * 0.14 * diff.hazardAmplitudeScale),
        speed: (2.2 + Math.random() * 0.9) * diff.hazardSpeedMult,
        phase: Math.random() * Math.PI * 2,
        kind: pipeNumber % 2 === 0 ? 'wraith' : 'bat',
      });
    }
  }

  private clearObstacles(): void {
    for (const obstacle of this.pipes) {
      Matter.World.remove(this.engine.world, [
        obstacle.topPipe,
        obstacle.bottomPipe,
        obstacle.scoreSensor,
      ]);
    }
    this.pipes = [];

    for (const hazard of this.hazards) {
      Matter.World.remove(this.engine.world, hazard.body);
    }
    this.hazards = [];
  }

  public destroy(): void {
    this.clearObstacles();
    Matter.Events.off(this.engine, 'collisionStart');
    Matter.World.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
}
