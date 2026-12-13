import { memo } from 'react';
import { Music } from 'lucide-react';
import { SONG_PLAYLIST, type PlaylistSelection } from '../game/playlist';
import {
  PHYSICS_PRESETS,
  type CameraMode,
  type PhysicsConfig,
  type PhysicsPresetId,
  type SkyTheme,
} from '../game/types';

interface PhysicsControlsProps {
  config: PhysicsConfig;
  activePreset: PhysicsPresetId;
  theme: SkyTheme;
  cameraMode: CameraMode;
  playlistSelection: PlaylistSelection;
  currentLevel: number;
  showHitboxes: boolean;
  onSelectPreset: (presetId: Exclude<PhysicsPresetId, 'custom'>) => void;
  onChangeConfig: (next: PhysicsConfig) => void;
  onChangeTheme: (theme: SkyTheme) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangePlaylist: (selection: PlaylistSelection) => void;
  onToggleHitboxes: () => void;
}

export const PhysicsControls = memo(function PhysicsControls({
  config,
  activePreset,
  theme,
  cameraMode,
  playlistSelection,
  currentLevel,
  showHitboxes,
  onSelectPreset,
  onChangeConfig,
  onChangeTheme,
  onChangeCameraMode,
  onChangePlaylist,
  onToggleHitboxes,
}: PhysicsControlsProps) {
  const autoTrackIndex = Math.max(0, currentLevel - 1) % SONG_PLAYLIST.length;

  return (
    <div className="space-y-5">
      {/* Physics Presets */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-zinc-200 tracking-wide">
            Physics Preset
          </span>
          <span className="text-xs text-zinc-400">Matter.js Engine</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
          {PHYSICS_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-red-700 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Musical Flap Playlist */}
      <div className="pt-3 border-t border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-zinc-200 tracking-wide inline-flex items-center gap-1.5">
            <Music className="w-3.5 h-3.5 text-red-400" />
            <span>Flap Melody Playlist</span>
          </span>
          <span className="text-[11px] text-zinc-400">Plays on every flap</span>
        </div>

        <button
          type="button"
          onClick={() => onChangePlaylist('auto')}
          className={`w-full mb-2 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors text-left flex items-center justify-between cursor-pointer ${
            playlistSelection === 'auto'
              ? 'bg-red-700 text-white border-red-500/70'
              : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:text-white'
          }`}
        >
          <span>Auto by Level (Lv {currentLevel})</span>
          <span className="text-[11px] opacity-85 truncate max-w-[140px]">
            {SONG_PLAYLIST[autoTrackIndex].title}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          {SONG_PLAYLIST.map((track, idx) => {
            const isSelected = playlistSelection === track.id;
            const isAutoPlaying = playlistSelection === 'auto' && idx === autoTrackIndex;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onChangePlaylist(track.id)}
                className={`min-h-[44px] px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-red-700 text-white border-red-500/70'
                    : isAutoPlaying
                      ? 'bg-zinc-900 text-zinc-100 border-red-500/50'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-100'
                }`}
              >
                <div className="text-[11px] font-semibold truncate leading-tight">
                  {track.title}
                </div>
                <div className="text-[10px] opacity-75 truncate mt-0.5">
                  Lv {idx + 1} · {track.composer}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fine-Tune Sliders */}
      <div className="space-y-3.5 pt-3 border-t border-zinc-800">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-gravity" className="font-medium text-zinc-200">
              Gravity
            </label>
            <span className="font-mono tabular-nums text-zinc-400">
              {config.gravity.toFixed(2)} g
            </span>
          </div>
          <input
            id="slider-gravity"
            type="range"
            min={0.5}
            max={1.7}
            step={0.05}
            value={config.gravity}
            onChange={(e) =>
              onChangeConfig({ ...config, gravity: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-impulse" className="font-medium text-zinc-200">
              Wing Impulse
            </label>
            <span className="font-mono tabular-nums text-zinc-400">
              {config.flapImpulse.toFixed(1)} v
            </span>
          </div>
          <input
            id="slider-impulse"
            type="range"
            min={4.5}
            max={10.0}
            step={0.2}
            value={config.flapImpulse}
            onChange={(e) =>
              onChangeConfig({ ...config, flapImpulse: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-speed" className="font-medium text-zinc-200">
              Scroll Speed
            </label>
            <span className="font-mono tabular-nums text-zinc-400">
              {config.pipeSpeed.toFixed(1)} px
            </span>
          </div>
          <input
            id="slider-speed"
            type="range"
            min={1.8}
            max={5.0}
            step={0.1}
            value={config.pipeSpeed}
            onChange={(e) =>
              onChangeConfig({ ...config, pipeSpeed: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label htmlFor="slider-gap" className="font-medium text-zinc-200">
              Gate Gap
            </label>
            <span className="font-mono tabular-nums text-zinc-400">
              {Math.round(config.pipeGap)} px
            </span>
          </div>
          <input
            id="slider-gap"
            type="range"
            min={112}
            max={190}
            step={2}
            value={config.pipeGap}
            onChange={(e) =>
              onChangeConfig({ ...config, pipeGap: parseFloat(e.target.value) })
            }
            className="w-full physics-slider"
          />
        </div>
      </div>

      {/* Camera Perspective */}
      <div className="pt-3 border-t border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-zinc-200 tracking-wide">
            Camera View
          </span>
          <span className="text-xs text-zinc-400">Shortcut: V</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
          {(
            [
              { id: 'third-person', label: 'Side View' },
              { id: 'first-person', label: '1st Person' },
            ] as const
          ).map((option) => {
            const isSelected = cameraMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeCameraMode(option.id)}
                className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-red-700 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horror Realm Backdrop */}
      <div className="pt-3 border-t border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-zinc-200 tracking-wide">
            Haunted Realm
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
          {(['crypt', 'bloodmoon', 'spectral'] as SkyTheme[]).map((item) => {
            const isSelected = theme === item;
            const label =
              item === 'crypt'
                ? 'Crypt'
                : item === 'bloodmoon'
                  ? 'Blood Moon'
                  : 'Spectral';
            return (
              <button
                key={item}
                type="button"
                onClick={() => onChangeTheme(item)}
                className={`min-h-[40px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-red-700 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Moving Bars Toggle */}
      <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-zinc-200">Moving Bars</div>
          <div className="text-xs text-zinc-400">
            Oscillating and jaw-clamping pillar bars
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={config.movingObstacles}
          onClick={() =>
            onChangeConfig({ ...config, movingObstacles: !config.movingObstacles })
          }
          className={`min-h-[44px] min-w-[56px] shrink-0 flex items-center justify-end px-1 rounded-full transition-colors cursor-pointer ${
            config.movingObstacles ? 'bg-red-700' : 'bg-zinc-800'
          }`}
          aria-label="Toggle moving pillar bars"
        >
          <span
            className={`w-7 h-7 rounded-full bg-zinc-100 shadow-sm transition-transform ${
              config.movingObstacles ? 'translate-x-0' : '-translate-x-4'
            }`}
          />
        </button>
      </div>

      {/* Physics Wireframes Toggle */}
      <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-zinc-200">Physics Colliders</div>
          <div className="text-xs text-zinc-400">Show Matter.js bounds and sensors</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showHitboxes}
          onClick={onToggleHitboxes}
          className={`min-h-[44px] min-w-[56px] shrink-0 flex items-center justify-end px-1 rounded-full transition-colors cursor-pointer ${
            showHitboxes ? 'bg-red-700' : 'bg-zinc-800'
          }`}
          aria-label="Toggle Matter.js physics collider wireframes"
        >
          <span
            className={`w-7 h-7 rounded-full bg-zinc-100 shadow-sm transition-transform ${
              showHitboxes ? 'translate-x-0' : '-translate-x-4'
            }`}
          />
        </button>
      </div>
    </div>
  );
});
