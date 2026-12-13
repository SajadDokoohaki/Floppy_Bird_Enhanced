import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2,
  Eye,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { PhysicsControls } from './components/PhysicsControls';
import { ReactNativeDrawer } from './components/ReactNativeDrawer';
import { FloppyPhysicsWorld } from './game/physicsWorld';
import { arcadeAudio } from './game/sound';
import { FloppyThreeScene } from './game/threeScene';
import {
  getLevelDifficulty,
  getMedalForScore,
  GOD_MODE_DURATION_SEC,
  GOD_MODE_INTERVAL_STEPS,
  PHYSICS_PRESETS,
  type CameraMode,
  type GameState,
  type ObstacleShatterEvent,
  type Particle,
  type PhysicsConfig,
  type PhysicsPresetId,
  type SkyTheme,
} from './game/types';

const BEST_SCORE_STORAGE_KEY = 'floppy_bird_best_score_v1';
const MUTE_STORAGE_KEY = 'floppy_bird_muted_v1';
const CAMERA_MODE_STORAGE_KEY = 'floppy_bird_camera_mode_v1';

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<FloppyPhysicsWorld | null>(null);
  const threeSceneRef = useRef<FloppyThreeScene | null>(null);

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const gameStateRef = useRef<GameState>('TITLE_MENU');

  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);

  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const bestScoreRef = useRef(bestScore);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activePreset, setActivePreset] = useState<PhysicsPresetId>('classic');
  const [physicsConfig, setPhysicsConfig] = useState<PhysicsConfig>(
    PHYSICS_PRESETS[0].config,
  );
  const [theme, setTheme] = useState<SkyTheme>('crypt');
  const [cameraMode, setCameraMode] = useState<CameraMode>(() => {
    try {
      const saved = localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
      return saved === 'first-person' ? 'first-person' : 'third-person';
    } catch {
      return 'third-person';
    }
  });
  const [manualGodMode, setManualGodMode] = useState(false);
  const manualGodModeRef = useRef(false);
  const [autoGodSeconds, setAutoGodSeconds] = useState(0);
  const autoGodTimerRef = useRef(0);
  const lastAutoMilestoneRef = useRef(0);
  const [levelBanner, setLevelBanner] = useState<{
    level: number;
    title: string;
    subtitle: string;
  } | null>(null);
  const levelBannerTimerRef = useRef<number | null>(null);

  const effectiveGodMode = manualGodMode || autoGodSeconds > 0;

  const [showHitboxes, setShowHitboxes] = useState(false);

  const [sideTab, setSideTab] = useState<'physics' | 'react-native'>('physics');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const telemetryVelRef = useRef<HTMLSpanElement | null>(null);

  // Mutable animation state inside render loop
  const themeRef = useRef(theme);
  const physicsConfigRef = useRef(physicsConfig);
  const cameraModeRef = useRef(cameraMode);
  const godModeRef = useRef(effectiveGodMode);
  const showHitboxesRef = useRef(showHitboxes);
  const particlesRef = useRef<Particle[]>([]);
  const scrollOffsetRef = useRef(0);
  const prevScrollOffsetRef = useRef(0);
  const flapIntensityRef = useRef(0);
  const flashAlphaRef = useRef(0);
  const lightningAlphaRef = useRef(0);
  const nextLightningAtRef = useRef(performance.now() + 4500);
  const shakeTimerRef = useRef(0);
  const crashTimestampRef = useRef(0);
  const groundSplatTimestampRef = useRef(0);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    physicsConfigRef.current = physicsConfig;
  }, [physicsConfig]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
    try {
      localStorage.setItem(CAMERA_MODE_STORAGE_KEY, cameraMode);
    } catch {
      // Ignore storage errors
    }
  }, [cameraMode]);

  useEffect(() => {
    manualGodModeRef.current = manualGodMode;
  }, [manualGodMode]);

  useEffect(() => {
    godModeRef.current = effectiveGodMode;
    worldRef.current?.setGodMode(effectiveGodMode);
  }, [effectiveGodMode]);

  useEffect(() => {
    showHitboxesRef.current = showHitboxes;
  }, [showHitboxes]);

  useEffect(() => {
    arcadeAudio.setMuted(muted);
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
    } catch {
      // Ignore storage errors
    }
  }, [muted]);

  const spawnFeatherBurst = useCallback((x: number, y: number, count: number, crash = false) => {
    const colors = crash
      ? ['#dc2626', '#991b1b', '#27272a', '#e4e4e7']
      : ['#27272a', '#52525b', '#dc2626'];

    for (let i = 0; i < count; i++) {
      const angle = crash
        ? Math.random() * Math.PI * 2
        : Math.PI * 0.65 + (Math.random() - 0.5) * 1.1;
      const speed = crash ? 1.5 + Math.random() * 4.8 : 1 + Math.random() * 2.2;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: crash ? 2.5 + Math.random() * 3.5 : 2 + Math.random() * 2.5,
        alpha: 1,
        color: colors[i % colors.length],
        life: 0,
        maxLife: crash ? 36 : 22,
      });
    }
  }, []);

  const spawnGroundSplash = useCallback((x: number, y: number) => {
    const colors = ['#dc2626', '#991b1b', '#e4e4e7', '#3f3f46'];
    for (let i = 0; i < 24; i++) {
      // Fan upward & outward across the cobblestone floor
      const angle = -Math.PI * 0.1 - Math.random() * (Math.PI * 0.8);
      const speed = 2.4 + Math.random() * 5.2;
      particlesRef.current.push({
        x,
        y: y - 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.8 + Math.random() * 3.8,
        alpha: 1,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 38,
      });
    }
  }, []);

  const showLevelBanner = useCallback((level: number, title: string, subtitle: string) => {
    if (levelBannerTimerRef.current !== null) {
      window.clearTimeout(levelBannerTimerRef.current);
    }
    setLevelBanner({ level, title, subtitle });
    levelBannerTimerRef.current = window.setTimeout(() => {
      setLevelBanner(null);
      levelBannerTimerRef.current = null;
    }, 2800);
  }, []);

  const handleScoreIncrement = useCallback(() => {
    const next = scoreRef.current + 1;
    scoreRef.current = next;
    setScore(next);

    const nextMilestone =
      Math.floor(next / GOD_MODE_INTERVAL_STEPS) * GOD_MODE_INTERVAL_STEPS;
    if (next >= GOD_MODE_INTERVAL_STEPS && nextMilestone > lastAutoMilestoneRef.current) {
      lastAutoMilestoneRef.current = nextMilestone;
      autoGodTimerRef.current = GOD_MODE_DURATION_SEC;
      setAutoGodSeconds(GOD_MODE_DURATION_SEC);
      godModeRef.current = true;
      worldRef.current?.setGodMode(true);
      arcadeAudio.playPowerUp();
      flashAlphaRef.current = Math.max(flashAlphaRef.current, 0.42);
      shakeTimerRef.current = Math.max(shakeTimerRef.current, 8);
      const diff = getLevelDifficulty(next, physicsConfigRef.current);
      showLevelBanner(
        diff.level,
        diff.title,
        `Super-Bird God Mode · ${GOD_MODE_DURATION_SEC}s`,
      );
    } else {
      arcadeAudio.playScore(godModeRef.current);
    }

    if (next > bestScoreRef.current) {
      bestScoreRef.current = next;
      setBestScore(next);
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
    }
  }, [showLevelBanner]);

  const handleCrash = useCallback(
    (hitGround: boolean) => {
      if (gameStateRef.current === 'GAME_OVER') return;
      const now = performance.now();
      gameStateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
      autoGodTimerRef.current = 0;
      setAutoGodSeconds(0);
      setLevelBanner(null);
      crashTimestampRef.current = now;
      flashAlphaRef.current = 0.7;
      shakeTimerRef.current = 18;
      arcadeAudio.playHit();

      const world = worldRef.current;
      if (world) {
        if (hitGround) {
          groundSplatTimestampRef.current = now;
          arcadeAudio.playSplat();
          spawnGroundSplash(world.bird.position.x, world.bird.position.y);
        } else {
          groundSplatTimestampRef.current = 0;
          spawnFeatherBurst(world.bird.position.x, world.bird.position.y, 22, true);
        }
      }
    },
    [spawnFeatherBurst, spawnGroundSplash],
  );

  const handleGroundSplat = useCallback(() => {
    groundSplatTimestampRef.current = performance.now();
    shakeTimerRef.current = Math.max(shakeTimerRef.current, 12);
    arcadeAudio.playSplat();
    const world = worldRef.current;
    if (world) {
      spawnGroundSplash(world.bird.position.x, world.bird.position.y);
    }
  }, [spawnGroundSplash]);

  const handleGodGroundBounce = useCallback(() => {
    arcadeAudio.playGodBounce();
    shakeTimerRef.current = Math.max(shakeTimerRef.current, 5);
    const world = worldRef.current;
    if (world) {
      spawnFeatherBurst(world.bird.position.x, world.bird.position.y + 12, 8, false);
    }
  }, [spawnFeatherBurst]);

  const handleObstacleShatter = useCallback((event: ObstacleShatterEvent) => {
    threeSceneRef.current?.spawnShatterBurst(
      event.x,
      event.y,
      event.style,
      event.hazardKind,
    );
    shakeTimerRef.current = Math.max(shakeTimerRef.current, 10);
    flashAlphaRef.current = Math.max(flashAlphaRef.current, 0.25);
    arcadeAudio.playSmash();

    const colors = ['#fbbf24', '#f59e0b', '#dc2626', '#e4e4e7'];
    for (let i = 0; i < 16; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.4;
      const speed = 2.8 + Math.random() * 5.2;
      particlesRef.current.push({
        x: event.x,
        y: event.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 3 + Math.random() * 3.8,
        alpha: 1,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 28,
      });
    }
  }, []);

  // Initialize Matter.js physics world + Three.js 3D WebGL scene
  useEffect(() => {
    const container = containerRef.current;
    const mount = threeMountRef.current;
    if (!container || !mount) return;

    const initialRect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(initialRect.width));
    const height = Math.max(420, Math.floor(initialRect.height));

    const world = new FloppyPhysicsWorld(width, height, physicsConfig, {
      onScore: handleScoreIncrement,
      onCrash: handleCrash,
      onGroundSplat: handleGroundSplat,
      onGodGroundBounce: handleGodGroundBounce,
      onObstacleShatter: handleObstacleShatter,
    });
    world.setGodMode(godModeRef.current);
    worldRef.current = world;

    const threeScene = new FloppyThreeScene(mount);
    threeSceneRef.current = threeScene;
    threeScene.resize(width, height);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextW = Math.max(320, Math.floor(entry.contentRect.width));
        const nextH = Math.max(420, Math.floor(entry.contentRect.height));
        world.resize(nextW, nextH);
        threeScene.resize(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let accumulator = 0;
    let frameCount = 0;
    const FIXED_STEP = 1000 / 60;

    function afterDraw(cb: () => void) {
      const gl = threeScene.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = now - lastTime;
      lastTime = now;
      const clampedDt = Math.min(rawDt, 80);
      const dtSec = Math.min(Math.max(rawDt * 0.001, 0.001), 0.05);
      const frameScale = dtSec * 60;

      const currentState = gameStateRef.current;

      if (currentState !== 'PAUSED') {
        accumulator += clampedDt;

        // Occasional atmospheric lightning storm flash
        if (now >= nextLightningAtRef.current) {
          lightningAlphaRef.current = 0.9;
          nextLightningAtRef.current = now + 7000 + Math.random() * 8500;
          if (currentState === 'PLAYING') {
            arcadeAudio.playThunder();
          }
        }

        while (accumulator >= FIXED_STEP) {
          world.capturePrevState();
          prevScrollOffsetRef.current = scrollOffsetRef.current;

          if (currentState === 'TITLE_MENU') {
            world.hoverIdle(FIXED_STEP);
            scrollOffsetRef.current += world.config.pipeSpeed * 0.55;
          } else if (currentState === 'PLAYING') {
            world.step(FIXED_STEP, true);
            scrollOffsetRef.current += world.getEffectivePipeSpeed();
          } else if (currentState === 'GAME_OVER') {
            world.step(FIXED_STEP, false);
          }

          accumulator -= FIXED_STEP;
        }

        // Countdown automatic 15-second God Mode earned every 10 steps
        if (currentState === 'PLAYING' && autoGodTimerRef.current > 0) {
          const prevCeil = Math.ceil(autoGodTimerRef.current);
          autoGodTimerRef.current = Math.max(0, autoGodTimerRef.current - dtSec);
          const nextCeil = Math.ceil(autoGodTimerRef.current);
          if (nextCeil !== prevCeil) {
            setAutoGodSeconds(nextCeil);
            if (nextCeil > 0 && nextCeil <= 3 && !manualGodModeRef.current) {
              arcadeAudio.playGodTick();
            }
            if (nextCeil === 0 && !manualGodModeRef.current) {
              godModeRef.current = false;
              world.setGodMode(false, true);
              arcadeAudio.playPowerDown();
            }
          }
        }

        // Smooth native-rate updates for visual FX, particles, and camera shake
        flapIntensityRef.current = Math.max(0, flapIntensityRef.current - 2.6 * dtSec);

        const activeParticles: Particle[] = [];
        for (const p of particlesRef.current) {
          p.life += frameScale;
          if (p.life < p.maxLife) {
            p.x += p.vx * frameScale;
            p.y += p.vy * frameScale;
            p.vy += 0.12 * frameScale;
            p.alpha = 1 - p.life / p.maxLife;
            activeParticles.push(p);
          }
        }
        particlesRef.current = activeParticles;

        if (flashAlphaRef.current > 0) {
          flashAlphaRef.current = Math.max(0, flashAlphaRef.current - 3.3 * dtSec);
        }
        if (lightningAlphaRef.current > 0) {
          lightningAlphaRef.current = Math.max(0, lightningAlphaRef.current - 4.5 * dtSec);
        }
        if (shakeTimerRef.current > 0) {
          shakeTimerRef.current = Math.max(0, shakeTimerRef.current - frameScale);
        }
      }

      const interpAlpha =
        currentState === 'PAUSED' ? 1 : Math.max(0, Math.min(1, accumulator / FIXED_STEP));
      const interpScrollOffset =
        prevScrollOffsetRef.current +
        (scrollOffsetRef.current - prevScrollOffsetRef.current) * interpAlpha;

      const shakeAmp = shakeTimerRef.current > 0 ? shakeTimerRef.current * 0.55 : 0;
      const shakeOffset =
        shakeAmp > 0
          ? {
              x: (Math.random() - 0.5) * shakeAmp * 2,
              y: (Math.random() - 0.5) * shakeAmp * 2,
            }
          : { x: 0, y: 0 };

      const crashMode =
        currentState !== 'GAME_OVER'
          ? 'none'
          : world.hasHitGround
            ? 'splat'
            : 'spin';
      const crashElapsedSec =
        currentState === 'GAME_OVER'
          ? Math.max(0, (now - crashTimestampRef.current) * 0.001)
          : 0;
      const splatElapsedSec =
        world.hasHitGround && groundSplatTimestampRef.current > 0
          ? Math.max(0, (now - groundSplatTimestampRef.current) * 0.001)
          : 0;

      threeScene.render(world, {
        theme: themeRef.current,
        cameraMode: cameraModeRef.current,
        showHitboxes: showHitboxesRef.current,
        godMode: godModeRef.current,
        level: world.getCurrentLevel(),
        scrollOffset: interpScrollOffset,
        interpAlpha,
        elapsedMs: now,
        dtSec,
        flapIntensity: flapIntensityRef.current,
        lightningAlpha: lightningAlphaRef.current,
        flashAlpha: flashAlphaRef.current,
        shakeOffset,
        particles: particlesRef.current,
        crashMode,
        crashElapsedSec,
        splatElapsedSec,
      });

      // Update sidebar velocity readout directly without triggering React re-renders
      frameCount += 1;
      if (frameCount % 6 === 0 && telemetryVelRef.current) {
        telemetryVelRef.current.textContent = `vy ${world.bird.velocity.y.toFixed(1)}`;
      }

      if (threeScene.isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (threeScene.isSoftwareGl) {
      frameId = requestAnimationFrame(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (levelBannerTimerRef.current !== null) {
        window.clearTimeout(levelBannerTimerRef.current);
      }
      resizeObserver.disconnect();
      threeScene.dispose();
      threeSceneRef.current = null;
      world.destroy();
      worldRef.current = null;
    };
    // Run once on mount; live config updates go through worldRef.current.updateConfig
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCrash, handleObstacleShatter, handleScoreIncrement]);

  // Sync physics config updates into live Matter.js engine
  useEffect(() => {
    worldRef.current?.updateConfig(physicsConfig);
  }, [physicsConfig]);

  const startNewRun = useCallback(() => {
    const world = worldRef.current;
    if (!world) return;
    scoreRef.current = 0;
    setScore(0);
    lastAutoMilestoneRef.current = 0;
    autoGodTimerRef.current = 0;
    setAutoGodSeconds(0);
    setLevelBanner(null);
    godModeRef.current = manualGodModeRef.current;
    world.setGodMode(manualGodModeRef.current);
    particlesRef.current = [];
    flashAlphaRef.current = 0;
    shakeTimerRef.current = 0;
    flapIntensityRef.current = 1;
    world.startPlay();
    world.flap();
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');
    arcadeAudio.playFlap(godModeRef.current);
    spawnFeatherBurst(world.bird.position.x - 8, world.bird.position.y + 4, 6, false);
  }, [spawnFeatherBurst]);

  const triggerFlapOrStart = useCallback(() => {
    if (mobileSheetOpen) return;
    const state = gameStateRef.current;

    if (state === 'TITLE_MENU') {
      startNewRun();
      return;
    }

    if (state === 'PLAYING') {
      const world = worldRef.current;
      if (!world) return;
      flapIntensityRef.current = 1;
      world.flap();
      arcadeAudio.playFlap(godModeRef.current);
      spawnFeatherBurst(world.bird.position.x - 8, world.bird.position.y + 4, 4, false);
      return;
    }

    if (state === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      arcadeAudio.playTap();
      return;
    }

    if (state === 'GAME_OVER') {
      if (performance.now() - crashTimestampRef.current > 380) {
        startNewRun();
      }
    }
  }, [mobileSheetOpen, spawnFeatherBurst, startNewRun]);

  const handleToggleGodMode = useCallback(() => {
    const currentlyActive = manualGodModeRef.current || autoGodTimerRef.current > 0;
    if (currentlyActive) {
      manualGodModeRef.current = false;
      setManualGodMode(false);
      autoGodTimerRef.current = 0;
      setAutoGodSeconds(0);
      godModeRef.current = false;
      worldRef.current?.setGodMode(false, gameStateRef.current === 'PLAYING');
      arcadeAudio.playPowerDown();
    } else {
      manualGodModeRef.current = true;
      setManualGodMode(true);
      godModeRef.current = true;
      worldRef.current?.setGodMode(true);
      arcadeAudio.playPowerUp();
      flashAlphaRef.current = Math.max(flashAlphaRef.current, 0.35);
    }
  }, []);

  // Keyboard controls (Space / ArrowUp / W to flap, V for camera, G for God Mode, P / Esc to pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerFlapOrStart();
      } else if (e.code === 'KeyV') {
        setCameraMode((prev) => (prev === 'first-person' ? 'third-person' : 'first-person'));
        arcadeAudio.playTap();
      } else if (e.code === 'KeyG') {
        handleToggleGodMode();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING') {
          gameStateRef.current = 'PAUSED';
          setGameState('PAUSED');
          arcadeAudio.playTap();
        } else if (gameStateRef.current === 'PAUSED') {
          gameStateRef.current = 'PLAYING';
          setGameState('PLAYING');
          arcadeAudio.playTap();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleGodMode, triggerFlapOrStart]);

  const handleTogglePause = () => {
    if (gameState === 'PLAYING') {
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
      arcadeAudio.playTap();
    } else if (gameState === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      arcadeAudio.playTap();
    }
  };

  const handleReturnToTitle = () => {
    worldRef.current?.resetToTitle();
    scoreRef.current = 0;
    setScore(0);
    lastAutoMilestoneRef.current = 0;
    autoGodTimerRef.current = 0;
    setAutoGodSeconds(0);
    setLevelBanner(null);
    godModeRef.current = manualGodModeRef.current;
    worldRef.current?.setGodMode(manualGodModeRef.current);
    particlesRef.current = [];
    gameStateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');
    arcadeAudio.playTap();
  };

  const handleSelectPreset = (presetId: Exclude<PhysicsPresetId, 'custom'>) => {
    const found = PHYSICS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    setPhysicsConfig({ ...found.config });
    arcadeAudio.playTap();
  };

  const handleCustomConfig = (next: PhysicsConfig) => {
    setActivePreset('custom');
    setPhysicsConfig(next);
  };

  const medal = getMedalForScore(score);
  const bestMedal = getMedalForScore(bestScore);
  const levelInfo = getLevelDifficulty(score, physicsConfig);

  return (
    <div className="h-[100dvh] w-full flex flex-col lg:flex-row bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Primary Interactive 3D Game Arena */}
      <main className="relative flex-1 h-full min-h-0 overflow-hidden">
        <div
          ref={containerRef}
          onPointerDown={triggerFlapOrStart}
          className="relative w-full h-full game-touch-surface cursor-pointer"
          role="application"
          aria-label="Floppy Bird 3D horror game canvas. Tap or press Space to fly."
        >
          {/* Isolated WebGL mount container */}
          <div ref={threeMountRef} className="absolute inset-0 w-full h-full" />

          {/* Unobtrusive Top HUD */}
          <div
            className="absolute top-0 left-0 right-0 z-20 flex items-start justify-between px-4 pt-3 sm:px-6 sm:pt-4 pointer-events-none"
            style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
          >
            {/* Left: Quiet Title, Best Score & Current Level */}
            <div className="flex flex-col pointer-events-auto">
              <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-zinc-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                Floppy Bird 3D
              </span>
              <span className="text-xs font-medium text-zinc-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
                Best {bestScore}
                {gameState !== 'TITLE_MENU' && (
                  <>
                    {' '}
                    · Lv {levelInfo.level} ({levelInfo.speedMultiplier.toFixed(1)}×)
                  </>
                )}
              </span>
            </div>

            {/* Center: Live Arcade Score & Level-Up God Mode Banner */}
            {gameState !== 'TITLE_MENU' && (
              <div
                className="absolute left-1/2 -translate-x-1/2 top-16 sm:top-4 flex flex-col items-center select-none pointer-events-none"
                aria-live="polite"
              >
                <div className="font-display text-5xl sm:text-6xl font-bold text-zinc-100 tabular-nums leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
                  {score}
                </div>
                {levelBanner && (
                  <div className="mt-2 px-3.5 py-1.5 rounded-xl bg-amber-500 border border-amber-200 text-zinc-950 shadow-lg text-center">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide uppercase">
                      Level {levelBanner.level} · {levelBanner.title}
                    </div>
                    <div className="text-[11px] font-semibold">
                      {levelBanner.subtitle}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Right: Functional Touch Controls (>= 44x44px) */}
            <div
              className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                >
                  {gameState === 'PAUSED' ? (
                    <Play className="w-5 h-5 fill-current" />
                  ) : (
                    <Pause className="w-5 h-5" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleGodMode}
                className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border shadow-sm flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveGodMode
                    ? autoGodSeconds > 0 && autoGodSeconds <= 3 && !manualGodMode
                      ? 'bg-red-600 hover:bg-red-500 text-white border-amber-300 font-bold'
                      : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 border-amber-300 font-bold'
                    : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border-zinc-700'
                }`}
                aria-label={
                  effectiveGodMode
                    ? 'Disable Super-Bird God Mode'
                    : 'Enable Super-Bird God Mode'
                }
                aria-pressed={effectiveGodMode}
                title="Auto-activates 15s every 10 steps (Press G to toggle)"
              >
                <Zap className="w-4 h-4 shrink-0 fill-current" />
                {autoGodSeconds > 0 && !manualGodMode ? (
                  <span className="tabular-nums">{autoGodSeconds}s</span>
                ) : (
                  <span className="hidden sm:inline">God Mode</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCameraMode((prev) =>
                    prev === 'first-person' ? 'third-person' : 'first-person',
                  );
                  arcadeAudio.playTap();
                }}
                className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-xl border shadow-sm flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'first-person'
                    ? 'bg-red-700 hover:bg-red-600 text-white border-red-500/70'
                    : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border-zinc-700'
                }`}
                aria-label={
                  cameraMode === 'first-person'
                    ? 'Switch to side view camera'
                    : 'Switch to first-person raven camera'
                }
                aria-pressed={cameraMode === 'first-person'}
                title="Toggle camera perspective (V)"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">
                  {cameraMode === 'first-person' ? '1st Person' : 'Side View'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMuted((prev) => !prev);
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              >
                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>

              {/* Mobile-only sheet trigger for Physics & React Native code */}
              <button
                type="button"
                onClick={() => {
                  if (gameStateRef.current === 'PLAYING') {
                    gameStateRef.current = 'PAUSED';
                    setGameState('PAUSED');
                  }
                  setMobileSheetOpen(true);
                }}
                className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Open physics tuning and React Native code"
              >
                <SlidersHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* TITLE_MENU Overlay (solid/rgba surface over WebGL, no backdrop-filter) */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 pointer-events-none">
              <div
                className="w-full max-w-xs bg-zinc-950/92 rounded-2xl border border-zinc-800 shadow-2xl p-6 text-center pointer-events-auto"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-100 tracking-wide">
                  Floppy Bird
                </h1>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  Fly through 3D gothic gates, skull totems, and roaming wraiths.
                </p>

                <div className="mt-4 flex items-center justify-center gap-3 text-xs text-zinc-400 tabular-nums">
                  <span>Best {bestScore}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {physicsConfig.movingObstacles ? 'Moving Hazards On' : 'Static Gates'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={startNewRun}
                  className="mt-5 w-full min-h-[48px] px-5 py-3 rounded-xl bg-red-700 hover:bg-red-600 active:translate-y-0.5 text-white font-display text-base font-bold tracking-wide border border-red-500/60 shadow-lg transition-all cursor-pointer whitespace-nowrap"
                >
                  Start Game
                </button>
              </div>
            </div>
          )}

          {/* PAUSED Overlay */}
          {gameState === 'PAUSED' && !mobileSheetOpen && (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/65 px-6"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="w-full max-w-xs bg-zinc-950 rounded-2xl border border-zinc-800 shadow-2xl p-6 text-center">
                <h2 className="font-display text-2xl font-bold text-zinc-100 tracking-wide">
                  Game Paused
                </h2>
                <p className="mt-1 text-sm text-zinc-400 tabular-nums">
                  Current score: {score}
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-600 text-white font-display text-base font-bold border border-red-500/60 transition-colors cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToTitle}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-sm font-semibold border border-zinc-800 transition-colors cursor-pointer"
                  >
                    Back to Title
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* GAME_OVER Overlay */}
          {gameState === 'GAME_OVER' && !mobileSheetOpen && (
            <div
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 px-6"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="w-full max-w-xs bg-zinc-950 rounded-2xl border border-zinc-800 shadow-2xl p-6 text-center">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-red-400 tracking-wide">
                  Claimed by the Dark
                </h2>

                <div className="mt-4 grid grid-cols-2 gap-3 py-3.5 px-3 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Score</div>
                    <div className="font-display text-3xl font-bold text-zinc-100 tabular-nums">
                      {score}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-400">Best</div>
                    <div className="font-display text-3xl font-bold text-zinc-100 tabular-nums">
                      {bestScore}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <span>Rank</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${medal.colorClass}`}>{medal.label}</span>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={startNewRun}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-red-700 hover:bg-red-600 active:translate-y-0.5 text-white font-display text-base font-bold tracking-wide border border-red-500/60 shadow-lg inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToTitle}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-sm font-semibold border border-zinc-800 transition-colors cursor-pointer"
                  >
                    Title Screen
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Desktop Studio Sidebar (Physics Tuning & React Native Source Export) */}
      <aside className="hidden lg:flex w-[380px] xl:w-[410px] shrink-0 h-full bg-zinc-900 border-l border-zinc-800 flex-col">
        <div className="px-6 py-5 border-b border-zinc-800">
          <h2 className="font-display text-lg font-bold text-zinc-100 tracking-wide">
            Crypt Physics Studio
          </h2>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
            <span>Best {bestScore}</span>
            <span aria-hidden="true">·</span>
            <span className={bestMedal.colorClass}>{bestMedal.label}</span>
            <span aria-hidden="true">·</span>
            <span ref={telemetryVelRef} className="font-mono">
              vy 0.0
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
            <button
              type="button"
              onClick={() => setSideTab('physics')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sideTab === 'physics'
                  ? 'bg-red-700 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Physics</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('react-native')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sideTab === 'react-native'
                  ? 'bg-red-700 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>React Native</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          {sideTab === 'physics' ? (
            <PhysicsControls
              config={physicsConfig}
              activePreset={activePreset}
              theme={theme}
              cameraMode={cameraMode}
              godMode={effectiveGodMode}
              showHitboxes={showHitboxes}
              onSelectPreset={handleSelectPreset}
              onChangeConfig={handleCustomConfig}
              onChangeTheme={setTheme}
              onChangeCameraMode={(mode) => {
                setCameraMode(mode);
                arcadeAudio.playTap();
              }}
              onToggleGodMode={handleToggleGodMode}
              onToggleHitboxes={() => setShowHitboxes((prev) => !prev)}
            />
          ) : (
            <ReactNativeDrawer config={physicsConfig} />
          )}
        </div>
      </aside>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/75"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="bg-zinc-900 border-t border-zinc-800 rounded-t-3xl max-h-[82dvh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-2 px-5 border-b border-zinc-800">
              <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-zinc-100 tracking-wide">
                  Physics & React Native
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  aria-label="Close panel"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSideTab('physics')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sideTab === 'physics'
                      ? 'bg-red-700 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Physics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('react-native')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sideTab === 'react-native'
                      ? 'bg-red-700 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>React Native</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 pb-8">
              {sideTab === 'physics' ? (
                <PhysicsControls
                  config={physicsConfig}
                  activePreset={activePreset}
                  theme={theme}
                  cameraMode={cameraMode}
                  godMode={effectiveGodMode}
                  showHitboxes={showHitboxes}
                  onSelectPreset={handleSelectPreset}
                  onChangeConfig={handleCustomConfig}
                  onChangeTheme={setTheme}
                  onChangeCameraMode={(mode) => {
                    setCameraMode(mode);
                    arcadeAudio.playTap();
                  }}
                  onToggleGodMode={handleToggleGodMode}
                  onToggleHitboxes={() => setShowHitboxes((prev) => !prev)}
                />
              ) : (
                <ReactNativeDrawer config={physicsConfig} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
