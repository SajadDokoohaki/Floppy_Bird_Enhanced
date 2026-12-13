export interface SongNote {
  midi: number;
  label: string;
  durationSec: number;
}

export interface SongTrack {
  id: string;
  title: string;
  composer: string;
  bpm: number;
  notes: SongNote[];
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

const PITCH_TO_SEMITONE: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function parseNotes(tokens: string[], baseDurationSec = 0.22): SongNote[] {
  return tokens.map((token) => {
    const [rawNote, lenRaw] = token.split(':');
    const match = /^([A-G](?:#|b)?)(-?\d)$/.exec(rawNote);
    if (!match) {
      return { midi: 69, label: rawNote, durationSec: baseDurationSec };
    }
    const [, pitch, octStr] = match;
    const semitone = PITCH_TO_SEMITONE[pitch] ?? 0;
    const octave = parseInt(octStr, 10);
    const midi = (octave + 1) * 12 + semitone;
    const mult = lenRaw ? parseFloat(lenRaw) || 1 : 1;
    const normalizedName = NOTE_NAMES[((midi % 12) + 12) % 12];
    return {
      midi,
      label: `${normalizedName}${octave}`,
      durationSec: Math.min(0.45, Math.max(0.14, baseDurationSec * mult)),
    };
  });
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const SONG_PLAYLIST: SongTrack[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'Beethoven',
    bpm: 116,
    notes: parseNotes([
      'E4', 'E4', 'F4', 'G4', 'G4', 'F4', 'E4', 'D4',
      'C4', 'C4', 'D4', 'E4', 'E4:1.3', 'D4:0.7', 'D4:1.6',
      'E4', 'E4', 'F4', 'G4', 'G4', 'F4', 'E4', 'D4',
      'C4', 'C4', 'D4', 'E4', 'D4:1.3', 'C4:0.7', 'C4:1.6',
    ], 0.23),
  },
  {
    id: 'fur-elise',
    title: 'Für Elise',
    composer: 'Beethoven',
    bpm: 124,
    notes: parseNotes([
      'E5', 'D#5', 'E5', 'D#5', 'E5', 'B4', 'D5', 'C5', 'A4:1.5',
      'C4', 'E4', 'A4', 'B4:1.5',
      'E4', 'G#4', 'B4', 'C5:1.5',
      'E4', 'E5', 'D#5', 'E5', 'D#5', 'E5', 'B4', 'D5', 'C5', 'A4:1.5',
      'C4', 'E4', 'A4', 'B4:1.5',
      'E4', 'C5', 'B4', 'A4:1.8',
    ], 0.21),
  },
  {
    id: 'mountain-king',
    title: 'Hall of the Mountain King',
    composer: 'Grieg',
    bpm: 132,
    notes: parseNotes([
      'B3', 'C#4', 'D4', 'E4', 'F#4', 'D4', 'F#4:1.5',
      'F4', 'C#4', 'F4:1.5',
      'E4', 'C4', 'E4:1.5',
      'B3', 'C#4', 'D4', 'E4', 'F#4', 'D4', 'F#4', 'B4', 'A4', 'F#4', 'D4', 'F#4', 'A4:1.6',
    ], 0.21),
  },
  {
    id: 'toccata',
    title: 'Toccata in D Minor',
    composer: 'Bach',
    bpm: 120,
    notes: parseNotes([
      'A4:0.8', 'G4:0.8', 'A4:1.7',
      'G4:0.8', 'F4:0.8', 'E4:0.8', 'D4:0.9', 'C#4:1.0', 'D4:1.7',
      'A4:0.8', 'G4:0.8', 'A4:1.6',
      'E4:0.8', 'F4:0.8', 'C#4:0.9', 'D4:1.6',
      'D4', 'F4', 'A4', 'D5', 'C#5', 'D5', 'A4', 'F4', 'D4:1.7',
    ], 0.22),
  },
  {
    id: 'korobeiniki',
    title: 'Korobeiniki',
    composer: 'Russian Folk',
    bpm: 140,
    notes: parseNotes([
      'E5:1.3', 'B4', 'C5', 'D5:1.3', 'C5', 'B4',
      'A4:1.3', 'A4', 'C5', 'E5:1.3', 'D5', 'C5',
      'B4:1.4', 'C5', 'D5:1.3', 'E5:1.3',
      'C5:1.3', 'A4:1.3', 'A4:1.6',
      'D5:1.3', 'F5', 'A5:1.3', 'G5', 'F5',
      'E5:1.4', 'C5', 'E5:1.3', 'D5', 'C5',
      'B4:1.3', 'B4', 'C5', 'D5:1.3', 'E5:1.3',
      'C5:1.3', 'A4:1.3', 'A4:1.6',
    ], 0.2),
  },
  {
    id: 'turkish-march',
    title: 'Turkish March',
    composer: 'Mozart',
    bpm: 136,
    notes: parseNotes([
      'B4', 'A4', 'G#4', 'A4', 'C5:1.5',
      'D5', 'C5', 'B4', 'C5', 'E5:1.5',
      'F5', 'E5', 'D#5', 'E5', 'B5', 'A5', 'G#5', 'A5', 'B5', 'A5', 'G#5', 'A5',
      'C6:1.4', 'A5', 'C6', 'G5', 'A5', 'B5', 'A5', 'G5', 'A5:1.5',
    ], 0.19),
  },
];

export type PlaylistSelection = 'auto' | string;

export function getSongForLevel(level: number, selection: PlaylistSelection = 'auto'): SongTrack {
  if (selection !== 'auto') {
    const custom = SONG_PLAYLIST.find((track) => track.id === selection);
    if (custom) return custom;
  }
  const idx = Math.max(0, level - 1) % SONG_PLAYLIST.length;
  return SONG_PLAYLIST[idx];
}
