export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type SkyTheme = 'crypt' | 'bloodmoon' | 'spectral';

export type CameraMode = 'third-person' | 'first-person';

export type PhysicsPresetId = 'classic' | 'floaty' | 'turbo' | 'custom';

export type ObstacleStyle = 'iron_gate' | 'bone_totem' | 'thorn_monolith';

export type ObstacleMotion = 'static' | 'vertical_bob' | 'jaw_clamp';

export interface ObstacleShatterEvent {
  kind: 'top_pillar' | 'bottom_pillar' | 'hazard';
  x: number;
  y: number;
  style?: ObstacleStyle;
  hazardKind?: 'wraith' | 'bat';
}

export interface PhysicsConfig {
  gravity: number;         // Matter.js world.gravity.y (0.5 - 1.7)
  flapImpulse: number;     // Upward velocity set on tap (4.5 - 10.0)
  pipeSpeed: number;       // Horizontal px per 60fps tick (1.8 - 5.0)
  pipeGap: number;         // Vertical gap between top and bottom pillars (112 - 190)
  movingObstacles: boolean; // Enable oscillating gates, jaw clamps, and roaming wraiths
}

export interface PhysicsPreset {
  id: Exclude<PhysicsPresetId, 'custom'>;
  label: string;
  description: string;
  config: PhysicsConfig;
}

export const PHYSICS_PRESETS: PhysicsPreset[] = [
  {
    id: 'classic',
    label: 'Haunted',
    description: 'Balanced dread with moving crypt gates and brisk wingbeats.',
    config: {
      gravity: 1.05,
      flapImpulse: 7.4,
      pipeSpeed: 2.9,
      pipeGap: 148,
      movingObstacles: true,
    },
  },
  {
    id: 'floaty',
    label: 'Spectral',
    description: 'Eerie low-gravity drift through wider cursed gates.',
    config: {
      gravity: 0.68,
      flapImpulse: 5.8,
      pipeSpeed: 2.5,
      pipeGap: 168,
      movingObstacles: true,
    },
  },
  {
    id: 'turbo',
    label: 'Nightmare',
    description: 'Relentless speed, tight clearances, and aggressive hazards.',
    config: {
      gravity: 1.4,
      flapImpulse: 8.6,
      pipeSpeed: 4.0,
      pipeGap: 134,
      movingObstacles: true,
    },
  },
];

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface TelemetrySnapshot {
  velocityY: number;
  altitudePercent: number;
  activePipes: number;
}

export function getMedalForScore(score: number): {
  label: string;
  tier: 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';
  colorClass: string;
} {
  if (score >= 100) {
    return { label: 'Phantom', tier: 'platinum', colorClass: 'text-emerald-400' };
  }
  if (score >= 50) {
    return { label: 'Blood Sovereign', tier: 'gold', colorClass: 'text-red-400' };
  }
  if (score >= 25) {
    return { label: 'Crypt Warden', tier: 'silver', colorClass: 'text-zinc-300' };
  }
  if (score >= 10) {
    return { label: 'Iron Raven', tier: 'bronze', colorClass: 'text-amber-400' };
  }
  return { label: 'Marked', tier: 'none', colorClass: 'text-zinc-400' };
}
