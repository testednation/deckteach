import { TrackMeta } from '../types/dj';

export const BUILT_IN_TRACKS: TrackMeta[] = [
  {
    id: 'midnight_pulse',
    title: 'Midnight Pulse',
    artist: 'Koda & Vance',
    genre: 'Deep House',
    bpm: 122,
    camelotKey: '8A',
    musicalKey: 'A Minor',
    bars: 16,
    accentColor: '#38BDF8',
    coverImage: '/src/assets/images/vinyl_midnight_pulse_1796097698326.jpg',
    description: 'Warm sub-bass groove with lush minor-9th electric keys and crisp off-beat hats. Ideal foundation track for beatmatching.',
    synthPreset: 'midnight_pulse'
  },
  {
    id: 'solar_drift',
    title: 'Solar Drift',
    artist: 'Maren Sol',
    genre: 'Melodic Techno',
    bpm: 126,
    camelotKey: '8A',
    musicalKey: 'A Minor',
    bars: 16,
    accentColor: '#F59E0B',
    coverImage: '/src/assets/images/vinyl_solar_drift_1796097698282.jpg',
    description: 'Rolling 16th-note analog bassline with shimmering resonant arpeggio and crisp claps. Harmonically locked to 8A.',
    synthPreset: 'solar_drift'
  },
  {
    id: 'velvet_groove',
    title: 'Velvet Groove',
    artist: 'Studio 78',
    genre: 'Nu-Disco',
    bpm: 118,
    camelotKey: '9A',
    musicalKey: 'E Minor',
    bars: 16,
    accentColor: '#FB923C',
    coverImage: '/src/assets/images/vinyl_velvet_groove_1796097700163.jpg',
    description: 'Bouncy octave disco bassline, funky chord stabs, and open hi-hat pocket for upbeat crossfader blends.',
    synthPreset: 'velvet_groove'
  },
  {
    id: 'warehouse_94',
    title: 'Warehouse 94',
    artist: 'Kraftwerk District',
    genre: 'Acid House',
    bpm: 128,
    camelotKey: '7A',
    musicalKey: 'D Minor',
    bars: 16,
    accentColor: '#A3E635',
    coverImage: '/src/assets/images/vinyl_warehouse_acid_1796097700036.jpg',
    description: 'Punchy 909 club kick paired with a squelchy resonant 303 bass riff and snappy ride percussion.',
    synthPreset: 'warehouse_94'
  },
  {
    id: 'afterhours_haze',
    title: 'Afterhours Haze',
    artist: 'Nora Lind',
    genre: 'Minimal Tech',
    bpm: 124,
    camelotKey: '8A',
    musicalKey: 'A Minor',
    bars: 16,
    accentColor: '#22D3EE',
    svgPattern: 'rings',
    description: 'Hypnotic stripped-back sub pocket with dub chord echoes and crisp rim syncopation. Built for 4-beat looping.',
    synthPreset: 'afterhours_haze'
  },
  {
    id: 'daybreak_horizon',
    title: 'Daybreak Horizon',
    artist: 'Soren & Hale',
    genre: 'Progressive House',
    bpm: 125,
    camelotKey: '9A',
    musicalKey: 'E Minor',
    bars: 16,
    accentColor: '#FBBF24',
    svgPattern: 'horizon',
    description: 'Uplifting chord lift, driving pulse bass, and bright top-end energy designed for peak-time bass-swap transitions.',
    synthPreset: 'daybreak_horizon'
  },
  {
    id: 'sunset_breeze',
    title: 'Sunset Breeze',
    artist: 'Solara Collective',
    genre: 'Afro House',
    bpm: 120,
    camelotKey: '9A',
    musicalKey: 'E Minor',
    bars: 16,
    accentColor: '#34D399',
    svgPattern: 'waves',
    description: 'Organic tribal percussion, warm marimba plucks, and deep rolling sub pulse. Seamless harmonic bridge at 120 BPM.',
    synthPreset: 'sunset_breeze'
  },
  {
    id: 'neon_rush',
    title: 'Neon Rush',
    artist: 'Vektor Berlin',
    genre: 'Peak Techno',
    bpm: 132,
    camelotKey: '6A',
    musicalKey: 'G Minor',
    bars: 16,
    accentColor: '#F43F5E',
    svgPattern: 'grid',
    description: 'Warehouse rumble kick, driving 16th-note ride shimmer, and raw industrial stabs built for high-energy sets.',
    synthPreset: 'neon_rush'
  },
  {
    id: 'midnight_808',
    title: 'Midnight 808',
    artist: 'Tape Deck Nine',
    genre: 'Lo-Fi Hip-Hop',
    bpm: 96,
    camelotKey: '8A',
    musicalKey: 'A Minor',
    bars: 16,
    accentColor: '#A78BFA',
    svgPattern: 'prism',
    description: 'Swung boom-bap pocket with warm 808 sub slides and dusty jazzy electric piano chords for sharp crossfader cuts.',
    synthPreset: 'midnight_808'
  },
  {
    id: 'concrete_jungle',
    title: 'Concrete Jungle',
    artist: 'Subsurface',
    genre: 'Liquid DnB',
    bpm: 172,
    camelotKey: '7A',
    musicalKey: 'D Minor',
    bars: 16,
    accentColor: '#2DD4BF',
    svgPattern: 'pulse',
    description: 'Fast two-step breakbeat drums paired with a warm liquid Reese bassline and floating minor-7th pads.',
    synthPreset: 'concrete_jungle'
  }
];

export const SAMPLER_PADS: import('../types/dj').SamplerPadMeta[] = [
  {
    id: 'riser',
    label: 'Noise Riser',
    shortLabel: 'Riser',
    shortcut: 'Shift+1',
    accent: '#38BDF8',
    description: 'Swept white-noise tension riser to build anticipation before a beat drop.'
  },
  {
    id: 'subdrop',
    label: '808 Sub Drop',
    shortLabel: 'Sub Drop',
    shortcut: 'Shift+2',
    accent: '#10B981',
    description: 'Deep cinematic bass impact to punch right on Beat 1 of a transition.'
  },
  {
    id: 'airhorn',
    label: 'Club Horn',
    shortLabel: 'Airhorn',
    shortcut: 'Shift+3',
    accent: '#F59E0B',
    description: 'Classic pitched sound-system horn stab for hype callouts and reloads.'
  },
  {
    id: 'siren',
    label: 'Dub Siren',
    shortLabel: 'Siren',
    shortcut: 'Shift+4',
    accent: '#A855F7',
    description: 'Analog LFO dub siren sweep inspired by classic UK & Jamaican sound systems.'
  },
  {
    id: 'spinback',
    label: 'Vinyl Spinback',
    shortLabel: 'Spinback',
    shortcut: 'Shift+5',
    accent: '#FB7185',
    description: 'Rapid turntable rewind swoosh to abruptly switch genres or tempo zones.'
  },
  {
    id: 'claproll',
    label: 'Snare Build',
    shortLabel: 'Build Roll',
    shortcut: 'Shift+6',
    accent: '#FBBF24',
    description: 'Accelerating 16th-to-32nd snare/clap roll for instant festival drop energy.'
  }
];

/** Returns true when two Camelot keys are harmonically compatible (same or +/-1 on the wheel) */
export function areKeysCompatible(keyA: string, keyB: string): boolean {
  if (!keyA || !keyB || keyA === '—' || keyB === '—') return false;
  if (keyA === keyB) return true;
  const numA = parseInt(keyA, 10);
  const numB = parseInt(keyB, 10);
  const modeA = keyA.slice(-1);
  const modeB = keyB.slice(-1);
  if (Number.isNaN(numA) || Number.isNaN(numB)) return false;
  if (modeA === modeB) {
    const diff = Math.abs(numA - numB);
    return diff === 1 || diff === 11;
  }
  return numA === numB;
}

/** Shifts a Camelot key by N semitones using exact Circle-of-Fifths math (+7 steps per semitone) */
export function shiftCamelotKey(camelotKey: string, semitones: number): string {
  if (!camelotKey || camelotKey === '—' || semitones === 0) return camelotKey;
  const num = parseInt(camelotKey, 10);
  const mode = camelotKey.slice(-1);
  if (Number.isNaN(num) || (mode !== 'A' && mode !== 'B')) return camelotKey;
  const shifted = ((((num - 1 + semitones * 7) % 12) + 12) % 12) + 1;
  return `${shifted}${mode}`;
}
