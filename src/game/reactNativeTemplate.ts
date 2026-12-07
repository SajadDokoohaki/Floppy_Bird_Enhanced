import type { PhysicsConfig } from './types';

export type RnFileKey = 'App.tsx' | 'physics.ts' | 'package.json';

export function getReactNativeFiles(config: PhysicsConfig): Record<RnFileKey, string> {
  return {
    'App.tsx': `import React, { useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { GameEngine } from 'react-native-game-engine';
import { createEntities, physicsSystem } from './physics';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  const handleEvent = (event: { type: string }) => {
    if (event.type === 'score') {
      setScore((prev) => prev + 1);
    } else if (event.type === 'game-over') {
      setRunning(false);
      setGameOver(true);
    }
  };

  const handleRestart = () => {
    setScore(0);
    setGameOver(false);
    setRunning(true);
    engineRef.current?.swap(createEntities(SCREEN_W, SCREEN_H));
  };

  return (
    <View style={styles.container}>
      <GameEngine
        ref={engineRef}
        style={styles.gameContainer}
        systems={[physicsSystem]}
        entities={createEntities(SCREEN_W, SCREEN_H)}
        running={running}
        onEvent={handleEvent}
      />

      <Text style={styles.scoreText}>{score}</Text>

      {!running && !gameOver && (
        <Pressable style={styles.overlay} onPress={() => setRunning(true)}>
          <Text style={styles.title}>Floppy Bird</Text>
          <Text style={styles.subtitle}>Tap anywhere to escape the crypt</Text>
        </Pressable>
      )}

      {gameOver && (
        <View style={styles.overlay}>
          <Text style={styles.title}>Claimed by the Dark</Text>
          <Text style={styles.subtitle}>Score: {score}</Text>
          <Pressable style={styles.button} onPress={handleRestart}>
            <Text style={styles.buttonText}>Try Again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05070D' },
  gameContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scoreText: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    fontSize: 48,
    fontWeight: '700',
    color: '#F4F4F5',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 7, 13, 0.72)',
  },
  title: { fontSize: 34, fontWeight: '700', color: '#F4F4F5', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#A1A1AA', marginBottom: 24 },
  button: {
    backgroundColor: '#B91C1C',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FCA5A5',
  },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
});
`,
    'physics.ts': `import React from 'react';
import { View } from 'react-native';
import Matter from 'matter-js';

export const PHYSICS_CONFIG = {
  gravity: ${config.gravity.toFixed(2)},
  flapImpulse: ${config.flapImpulse.toFixed(2)},
  pipeSpeed: ${config.pipeSpeed.toFixed(2)},
  pipeGap: ${Math.round(config.pipeGap)},
  movingObstacles: ${String(config.movingObstacles)},
};

const BIRD_SIZE = 32;
const PILLAR_WIDTH = 64;

const RavenView = ({ body }: { body: Matter.Body }) => {
  const x = body.position.x - BIRD_SIZE / 2;
  const y = body.position.y - BIRD_SIZE / 2;
  return (
    <View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: BIRD_SIZE,
        height: BIRD_SIZE,
        borderRadius: BIRD_SIZE / 2,
        backgroundColor: '#18181B',
        borderWidth: 2,
        borderColor: '#DC2626',
      }}
    />
  );
};

const PillarView = ({
  body,
  color,
}: {
  body: Matter.Body;
  color: string;
}) => {
  const width = body.bounds.max.x - body.bounds.min.x;
  const height = body.bounds.max.y - body.bounds.min.y;
  return (
    <View
      style={{
        position: 'absolute',
        left: body.position.x - width / 2,
        top: body.position.y - height / 2,
        width,
        height,
        backgroundColor: color,
        borderWidth: 2,
        borderColor: '#09090B',
      }}
    />
  );
};

export function createEntities(width: number, height: number) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = PHYSICS_CONFIG.gravity;

  const bird = Matter.Bodies.circle(width * 0.28, height * 0.45, BIRD_SIZE / 2, {
    label: 'bird',
  });
  const floor = Matter.Bodies.rectangle(width / 2, height - 42, width, 84, {
    label: 'floor',
    isStatic: true,
  });

  const gapY = height * 0.45;
  const pillarH = height + 140;
  const pipeTop = Matter.Bodies.rectangle(
    width + 60,
    gapY - PHYSICS_CONFIG.pipeGap / 2 - pillarH / 2,
    PILLAR_WIDTH,
    pillarH,
    { label: 'pipe', isStatic: true },
  );
  const pipeBottom = Matter.Bodies.rectangle(
    width + 60,
    gapY + PHYSICS_CONFIG.pipeGap / 2 + pillarH / 2,
    PILLAR_WIDTH,
    pillarH,
    { label: 'pipe', isStatic: true },
  );

  Matter.World.add(engine.world, [bird, floor, pipeTop, pipeBottom]);

  return {
    physics: {
      engine,
      world: engine.world,
      screenW: width,
      screenH: height,
      scored: false,
      baseGapY: gapY,
      pillarH,
      elapsed: 0,
    },
    bird: { body: bird, renderer: RavenView },
    floor: { body: floor, color: '#1C1917', renderer: PillarView },
    pipeTop: { body: pipeTop, color: '#1E2028', renderer: PillarView },
    pipeBottom: { body: pipeBottom, color: '#1E2028', renderer: PillarView },
  };
}

export function physicsSystem(
  entities: Record<string, any>,
  { touches, time, dispatch }: { touches: Array<{ type: string }>; time: { delta: number }; dispatch: (e: { type: string }) => void },
) {
  const { engine, screenW, pillarH } = entities.physics;
  const bird: Matter.Body = entities.bird.body;
  entities.physics.elapsed += time.delta * 0.001;

  touches
    .filter((t) => t.type === 'press')
    .forEach(() => {
      Matter.Body.setVelocity(bird, { x: 0, y: -PHYSICS_CONFIG.flapImpulse });
    });

  const dtScale = Math.min(time.delta, 32) / (1000 / 60);
  const nextX = entities.pipeTop.body.position.x - PHYSICS_CONFIG.pipeSpeed * dtScale;
  const bobOffset = PHYSICS_CONFIG.movingObstacles
    ? Math.sin(entities.physics.elapsed * 2.1) * 38
    : 0;
  const gapCenter = entities.physics.baseGapY + bobOffset;

  Matter.Body.setPosition(entities.pipeTop.body, {
    x: nextX,
    y: gapCenter - PHYSICS_CONFIG.pipeGap / 2 - pillarH / 2,
  });
  Matter.Body.setPosition(entities.pipeBottom.body, {
    x: nextX,
    y: gapCenter + PHYSICS_CONFIG.pipeGap / 2 + pillarH / 2,
  });

  if (!entities.physics.scored && entities.pipeTop.body.position.x < bird.position.x) {
    entities.physics.scored = true;
    dispatch({ type: 'score' });
  }

  if (entities.pipeTop.body.position.x < -PILLAR_WIDTH) {
    entities.physics.scored = false;
    Matter.Body.setPosition(entities.pipeTop.body, {
      x: screenW + PILLAR_WIDTH,
      y: entities.pipeTop.body.position.y,
    });
    Matter.Body.setPosition(entities.pipeBottom.body, {
      x: screenW + PILLAR_WIDTH,
      y: entities.pipeBottom.body.position.y,
    });
  }

  Matter.Engine.update(engine, Math.min(time.delta, 16.666));

  if (Matter.Collision.collides(bird, entities.pipeTop.body) ||
      Matter.Collision.collides(bird, entities.pipeBottom.body) ||
      Matter.Collision.collides(bird, entities.floor.body)) {
    dispatch({ type: 'game-over' });
  }

  return entities;
}
`,
    'package.json': `{
  "name": "floppy-bird-horror-mobile",
  "version": "1.0.0",
  "main": "node_modules/expo/AppEntry.js",
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios"
  },
  "dependencies": {
    "expo": "~52.0.0",
    "matter-js": "^0.20.0",
    "react": "18.3.1",
    "react-native": "0.76.5",
    "react-native-game-engine": "^1.2.0"
  },
  "devDependencies": {
    "@types/matter-js": "^0.19.6",
    "@types/react": "~18.3.12",
    "typescript": "^5.3.3"
  }
}
`,
  };
}
