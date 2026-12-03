export type TermCategory =
  | 'Transport'
  | 'Beatmatching'
  | 'EQ & Mixer'
  | 'Looping'
  | 'FX & Sampler'
  | 'Harmonic';

export interface DJTerm {
  id: string;
  number: string;
  term: string;
  category: TermCategory;
  shortDef: string;
  inPractice: string;
  whereInApp: string;
  relatedModuleIndex: number; // 0..7
}

export interface ChapterGuide {
  moduleId: string;
  number: string;
  title: string;
  tier: 'Zero' | 'Beginner' | 'Intermediate' | 'Pro' | 'Hero';
  whyItMatters: string;
  listenFor: string;
  numberedChecklist: string[];
  termIds: string[];
}

export const DJ_GLOSSARY: DJTerm[] = [
  {
    id: 'deck',
    number: '01',
    term: 'Deck (Deck A & Deck B)',
    category: 'Transport',
    shortDef: 'An individual music player—modeled after a vinyl turntable or club CDJ—that plays one track at a time.',
    inPractice: 'DJs alternate between Deck A and Deck B so one song is always playing to the crowd while the next song is cued up silently.',
    whereInApp: 'Left panel (Deck A, sky blue) and right panel (Deck B, amber), or Deck A / Deck B tabs on mobile.',
    relatedModuleIndex: 0
  },
  {
    id: 'transport',
    number: '02',
    term: 'Transport (Play / Pause)',
    category: 'Transport',
    shortDef: 'The core start/stop controls that launch or freeze audio playback on a deck.',
    inPractice: 'Pro DJs tap Play precisely on Beat 1 of a bar so both tracks start counting together cleanly.',
    whereInApp: 'Bottom-left Play/Pause button on each deck (Space for Deck A, Enter for Deck B).',
    relatedModuleIndex: 0
  },
  {
    id: 'cue-point',
    number: '03',
    term: 'Cue Point',
    category: 'Transport',
    shortDef: 'A bookmarked starting marker inside a track—usually right on the very first kick drum (Beat 1).',
    inPractice: 'Tapping Cue snaps the track straight back to your saved starting beat so you can practice launching it right on time.',
    whereInApp: 'Amber Cue button next to Play (Shift+Q on Deck A, Shift+P on Deck B).',
    relatedModuleIndex: 0
  },
  {
    id: 'downbeat',
    number: '04',
    term: 'Downbeat (Beat 1)',
    category: 'Transport',
    shortDef: 'The first, strongest beat of a 4-beat musical bar ("ONE-two-three-four").',
    inPractice: 'Almost all club mixes begin by dropping the incoming track’s Beat 1 directly onto the outgoing track’s Beat 1.',
    whereInApp: 'Tall bright white/colored marker ticks on the top stacked waveforms and Bar:Beat readout.',
    relatedModuleIndex: 0
  },
  {
    id: 'crossfader',
    number: '05',
    term: 'Crossfader',
    category: 'EQ & Mixer',
    shortDef: 'The horizontal slider at the bottom of the mixer that blends audio from Deck A (left) to Deck B (right).',
    inPractice: 'All the way left = 100% Deck A, center (50%) = both decks playing evenly, all the way right = 100% Deck B.',
    whereInApp: 'Bottom of the center Mixer (or the Quick Bar right under the waveforms on mobile). Keys: ← / → and C.',
    relatedModuleIndex: 0
  },
  {
    id: 'bpm',
    number: '06',
    term: 'BPM (Beats Per Minute)',
    category: 'Beatmatching',
    shortDef: 'The speed or tempo of a song, measured by how many quarter-note beats happen in one minute.',
    inPractice: 'House sits around 120–128 BPM, Techno 130–140 BPM, Hip-Hop 85–100 BPM, and Drum & Bass 170–175 BPM.',
    whereInApp: 'Displayed live on the top waveform overlay and above each deck’s vertical Tempo fader.',
    relatedModuleIndex: 1
  },
  {
    id: 'tempo-fader',
    number: '07',
    term: 'Tempo / Pitch Fader',
    category: 'Beatmatching',
    shortDef: 'The vertical slider on each deck that speeds up (+) or slows down (−) playback to match another track’s BPM.',
    inPractice: 'Always adjust the incoming track’s Tempo fader to match the track already playing to the room so the dancefloor never notices a sudden speed jump.',
    whereInApp: 'Vertical slider beside the vinyl platter on each deck (R/T on Deck A, [/] on Deck B).',
    relatedModuleIndex: 1
  },
  {
    id: 'beatmatching',
    number: '08',
    term: 'Beatmatching',
    category: 'Beatmatching',
    shortDef: 'The foundational DJ craft of matching two songs to the exact same BPM and aligning their kicks in time.',
    inPractice: 'Good beatmatching has two halves: first match the speed (Tempo fader), then line up the timing (Phase alignment).',
    whereInApp: 'Modules 02 and 03 teach both halves step by step with live visual telemetry.',
    relatedModuleIndex: 1
  },
  {
    id: 'beatgrid',
    number: '09',
    term: 'Beatgrid',
    category: 'Beatmatching',
    shortDef: 'Vertical tick lines mapped onto a track’s waveform showing the exact timing of every kick and bar.',
    inPractice: 'When Deck A’s beatgrid ticks line up vertically with Deck B’s ticks, your beats are synchronized.',
    whereInApp: 'Stacked moving Dual Waveform display at the top of the console.',
    relatedModuleIndex: 2
  },
  {
    id: 'phase',
    number: '10',
    term: 'Phase & Phase Alignment',
    category: 'Beatmatching',
    shortDef: 'Whether two tracks playing at the same BPM actually hit their beats at the exact same millisecond.',
    inPractice: 'Two cars driving 60 mph aren’t side-by-side if one started half a block behind—nudging fixes phase so both kicks hit as one punch.',
    whereInApp: 'Center Phase Meter between Deck A and Deck B waveforms (under 14% error = locked).',
    relatedModuleIndex: 2
  },
  {
    id: 'jog-wheel',
    number: '11',
    term: 'Jog Wheel / Platter',
    category: 'Beatmatching',
    shortDef: 'The spinning circular turntable surface used to scrub through a paused track or nudge a playing track’s timing.',
    inPractice: 'Drag clockwise while playing to briefly speed up and catch up; drag counter-clockwise to slow down and let the other deck catch up.',
    whereInApp: 'Large spinning vinyl platter in the center of Deck A and Deck B.',
    relatedModuleIndex: 2
  },
  {
    id: 'pitch-bend',
    number: '12',
    term: 'Pitch Bend (Nudge − / +)',
    category: 'Beatmatching',
    shortDef: 'Momentary speed boosts or slowdowns that shift beat phase without changing your saved Tempo BPM.',
    inPractice: 'Tap or hold Nudge briefly until double-hitting kicks merge into a single tight thump, then release.',
    whereInApp: '− Nudge and + Nudge buttons under each platter (W/E on Deck A, U/I on Deck B).',
    relatedModuleIndex: 2
  },
  {
    id: 'beat-sync',
    number: '13',
    term: 'Beat Sync',
    category: 'Beatmatching',
    shortDef: 'An automated assist that instantaneously matches a deck’s BPM and beat phase to the opposite deck.',
    inPractice: 'Great for fast creative sets or looping experiments—learning manual matching first guarantees you can still play if a beatgrid is ever slightly off.',
    whereInApp: 'Sync button in each deck’s transport row (X for Deck A, N for Deck B).',
    relatedModuleIndex: 2
  },
  {
    id: 'trainwreck',
    number: '14',
    term: 'Trainwrecking',
    category: 'Beatmatching',
    shortDef: 'DJ slang for two tracks drifting out of sync so their kick drums clash like sneakers in a dryer.',
    inPractice: 'If you hear clashing kicks, immediately cut the incoming deck’s Low EQ or pull its fader down, nudge back into phase, and re-enter cleanly.',
    whereInApp: 'Shown as high Phase Error % in amber/red on the Phase Meter.',
    relatedModuleIndex: 2
  },
  {
    id: 'three-band-eq',
    number: '15',
    term: '3-Band EQ (High / Mid / Low)',
    category: 'EQ & Mixer',
    shortDef: 'Three frequency tone knobs per channel: High (hi-hats & air), Mid (vocals, snares & synths), and Low (kick & sub-bass).',
    inPractice: 'Think of EQ like carving puzzle pieces: when two songs play together, cut frequencies on one track so the other track has room to shine.',
    whereInApp: 'Three vertical rotary knobs per deck inside the center Mixer (double-click any knob to reset to 0 dB).',
    relatedModuleIndex: 3
  },
  {
    id: 'bass-swap',
    number: '16',
    term: 'Bass Swap',
    category: 'EQ & Mixer',
    shortDef: 'The signature club mixing move: bringing in a new track with its Low EQ cut, then swapping the basslines on Beat 1 of a new phrase.',
    inPractice: 'Playing two full sub-basslines simultaneously causes muddy distortion. Cut Deck B’s Low first, blend in, then cut Deck A’s Low while restoring Deck B’s Low.',
    whereInApp: 'Low EQ knobs & Low Kill buttons in the center Mixer (keys A & J).',
    relatedModuleIndex: 3
  },
  {
    id: 'eq-kill',
    number: '17',
    term: 'EQ Kill Switch',
    category: 'EQ & Mixer',
    shortDef: 'An instant toggle that drops a specific frequency band (Low, Mid, or High) all the way down to −26 dB in a single tap.',
    inPractice: 'Perfect for razor-sharp 1-beat bass swaps or dropping out the drums right before a vocal hook.',
    whereInApp: 'Kill buttons beside each EQ knob (A/S/D for Deck A, J/K/L for Deck B).',
    relatedModuleIndex: 3
  },
  {
    id: 'color-filter',
    number: '18',
    term: 'Color FX Filter (LPF / HPF)',
    category: 'EQ & Mixer',
    shortDef: 'A single bi-directional resonant filter knob: turning left removes highs (Low-Pass / muffled underwater), turning right removes lows (High-Pass / airy sweep).',
    inPractice: 'Sweep the High-Pass filter clockwise right before a transition to make the outgoing track dissolve smoothly into thin air.',
    whereInApp: 'Filter knob below the Low EQ on each Mixer channel.',
    relatedModuleIndex: 3
  },
  {
    id: 'channel-fader',
    number: '19',
    term: 'Channel Volume Fader',
    category: 'EQ & Mixer',
    shortDef: 'The vertical loudness slider for each individual deck independent of the crossfader.',
    inPractice: 'Many club DJs leave the crossfader centered and blend exclusively with the two vertical Channel Faders for finer volume control.',
    whereInApp: 'Vertical Channel A and Channel B faders inside the center Mixer.',
    relatedModuleIndex: 3
  },
  {
    id: 'bar-and-phrase',
    number: '20',
    term: 'Bar & Musical Phrase',
    category: 'Looping',
    shortDef: 'A bar is 4 beats; a phrase is a musical sentence made of 4, 8, or 16 bars where new instruments enter or drop out.',
    inPractice: 'Starting transitions at the beginning of a new 8- or 16-bar phrase makes mixes feel effortless and musical instead of abrupt.',
    whereInApp: 'Tracked live as Bar : Beat inside the waveform telemetry.',
    relatedModuleIndex: 4
  },
  {
    id: 'auto-loop',
    number: '21',
    term: 'Auto-Loop (1 / 2 / 4 / 8 Beats)',
    category: 'Looping',
    shortDef: 'A seamless, beat-locked repeat section that cycles continuously until you exit it.',
    inPractice: 'Loop an outro beat for 4 or 8 beats to buy unlimited mixing time, or layer a vocal phrase over the next track’s intro.',
    whereInApp: 'Loop 1 / 2 / 4 / 8 pads on each deck (keys 1–4 & Z on Deck A; 7–0 & M on Deck B).',
    relatedModuleIndex: 4
  },
  {
    id: 'loop-halving',
    number: '22',
    term: 'Loop Halving (Build-Up Roll)',
    category: 'Looping',
    shortDef: 'Shrinking an active loop from 4 beats → 2 beats → 1 beat to accelerate rhythmic energy before a drop.',
    inPractice: 'Combine loop halving with a slight High-Pass filter sweep, then exit the loop or slam the crossfader right on Beat 1.',
    whereInApp: 'Tap 4, then 2, then 1 on the active deck’s Loop bar.',
    relatedModuleIndex: 4
  },
  {
    id: 'hot-cue',
    number: '23',
    term: 'Hot Cue',
    category: 'Looping',
    shortDef: 'Instant-jump markers (Cue 1–4) saved anywhere inside a track that play immediately the moment you tap them.',
    inPractice: 'Mark the intro, drop, breakdown, and outro so you can skip slow sections or live-remix vocals on the fly.',
    whereInApp: 'Cue 1–4 pad row above Play/Cue/Sync on each deck (Shift+click clears a saved pad).',
    relatedModuleIndex: 4
  },
  {
    id: 'beat-fx',
    number: '24',
    term: 'Beat FX (Echo / Reverb / Gate)',
    category: 'FX & Sampler',
    shortDef: 'Real-time audio effects synced to the track’s tempo: Echo creates rhythmic repeats, Reverb adds club room space, and Gate chops rhythmically.',
    inPractice: 'An "Echo-Out" applies 1/2-beat or 3/4-beat Echo to the outgoing deck before pulling it out, leaving a smooth trail instead of a sudden silence.',
    whereInApp: 'Beat FX XY Touch Pad below the mixer (or FX & Pads tab on mobile).',
    relatedModuleIndex: 5
  },
  {
    id: 'wet-dry',
    number: '25',
    term: 'Wet / Dry Mix',
    category: 'FX & Sampler',
    shortDef: 'The balance between the original unaffected track ("Dry") and the processed effect signal ("Wet").',
    inPractice: 'Keep Wet around 30%–50% for subtle space while mixing, or push it up to 75%+ right before fading out a track.',
    whereInApp: 'Vertical Y-axis on the Beat FX XY Touch Pad (higher = wetter effect).',
    relatedModuleIndex: 5
  },
  {
    id: 'sampler-pads',
    number: '26',
    term: 'Performance Sampler (One-Shots)',
    category: 'FX & Sampler',
    shortDef: 'Instant sound-effect pads—like Noise Risers, 808 Sub Drops, Sirens, and Spinbacks—layered directly into the master output.',
    inPractice: 'Trigger a Noise Riser 2 bars before a transition, then hit 808 Sub Drop right on Beat 1 as the new groove lands.',
    whereInApp: '6 Performance Sampler Pads in the FX & Pads section (Shift+1 through Shift+6).',
    relatedModuleIndex: 6
  },
  {
    id: 'camelot-wheel',
    number: '27',
    term: 'Harmonic Mixing & Camelot Wheel',
    category: 'Harmonic',
    shortDef: 'A simple clock-like numbering system (1A–12A Minor, 1B–12B Major) that shows which musical keys sound great mixed together.',
    inPractice: 'Tracks in the same key (8A + 8A), ±1 hour (8A + 7A or 9A), or inner/outer pair (8A + 8B) blend smoothly without clashing notes.',
    whereInApp: 'Displayed live on the top Waveform overlay and as an interactive wheel inside the Track Crate.',
    relatedModuleIndex: 7
  },
  {
    id: 'gain-staging',
    number: '28',
    term: 'Gain Staging & Headroom (VU Meters)',
    category: 'EQ & Mixer',
    shortDef: 'Keeping your channel and master levels strong in the green/amber zone without pushing into red distortion ("clipping").',
    inPractice: 'Redlining doesn’t make a club louder—it crushes punch and clarity. Watch the VU meters and balance both decks cleanly.',
    whereInApp: 'Live animated LED VU meters on Channel A, Channel B, and Master Output.',
    relatedModuleIndex: 7
  }
];

export const CHAPTER_GUIDES: ChapterGuide[] = [
  {
    moduleId: 'mod-1-fundamentals',
    number: '01',
    title: 'Deck Basics & Transport',
    tier: 'Zero',
    whyItMatters: 'Before touching tempo or EQ, you need total muscle memory for starting, resetting, and routing sound between two independent decks.',
    listenFor: 'Listen to how cleanly Deck A snaps back to Beat 1 when you hit Cue, and how the center crossfader lets both tracks share the room.',
    numberedChecklist: [
      'Start Deck A with Play (or Space) to send audio into the room.',
      'Sweep the Crossfader to Center (50%) to hear the blend zone, then return left to Deck A.',
      'Tap Cue to snap back to Beat 1, then hit Play to drop in cleanly.',
      'Launch Deck B (Enter) and center the Crossfader to run your first dual-deck mix.'
    ],
    termIds: ['deck', 'transport', 'cue-point', 'downbeat', 'crossfader']
  },
  {
    moduleId: 'mod-2-tempo',
    number: '02',
    title: 'Tempo & BPM Matching',
    tier: 'Beginner',
    whyItMatters: 'Every song has its own speed (BPM). If Deck A runs at 122 BPM and Deck B runs at 126 BPM, their beats will drift apart every second.',
    listenFor: 'Hear the rapid galloping clash at 122 vs 126 BPM gradually settle into a steady parallel pulse as you pull Deck B’s Tempo down.',
    numberedChecklist: [
      'Compare Deck A’s BPM against Deck B’s BPM on the top waveform overlay.',
      'Keep the outgoing deck (Deck A) steady so the crowd feels zero speed change.',
      'Slide Deck B’s vertical Tempo fader downward (or tap [) until both read within ±0.4 BPM.'
    ],
    termIds: ['bpm', 'tempo-fader', 'beatmatching']
  },
  {
    moduleId: 'mod-3-phase',
    number: '03',
    title: 'Phase Alignment & Beatmatching',
    tier: 'Intermediate',
    whyItMatters: 'Matching BPM only solves half the puzzle—if Deck B’s kick hits a split-second early or late, you still hear double-kicks ("trainwrecking").',
    listenFor: 'Focus on the low kick drum: as you nudge Deck B, two separate thuds ("ba-dum") lock into one punchy kick ("BOOM").',
    numberedChecklist: [
      'Check the stacked beatgrids at the top to see whether Deck B’s ticks sit ahead or behind Deck A.',
      'Tap or hold Nudge − / + (keys U / I) or drag the vinyl platter rim to slide Deck B’s kicks into place.',
      'Watch the Phase Meter turn green below 14% error and hold the groove steady.'
    ],
    termIds: ['beatgrid', 'phase', 'jog-wheel', 'pitch-bend', 'beat-sync', 'trainwreck']
  },
  {
    moduleId: 'mod-4-eq',
    number: '04',
    title: 'EQ Control & The Bass Swap',
    tier: 'Intermediate',
    whyItMatters: 'Even perfectly beatmatched tracks sound muddy if two heavy basslines play at once. The Bass Swap keeps club low-end tight and powerful.',
    listenFor: 'Notice how much cleaner and wider the mix opens up when Deck B’s Low is cut, and feel the energy shift when you swap the basslines.',
    numberedChecklist: [
      'Cut the incoming track’s Low EQ below −18 dB (or tap Low Kill / key J) before blending.',
      'Dip Deck A’s Mid EQ slightly so melodies and vocals don’t fight for attention.',
      'On Beat 1 of a fresh bar, cut Deck A’s Low (key A) and restore Deck B’s Low to 0 dB simultaneously.'
    ],
    termIds: ['three-band-eq', 'bass-swap', 'eq-kill', 'color-filter', 'channel-fader']
  },
  {
    moduleId: 'mod-5-looping',
    number: '05',
    title: 'Seamless Beat Looping',
    tier: 'Intermediate',
    whyItMatters: 'Loops let you freeze a great drum groove forever—giving you stress-free time to transition or build dramatic snare-roll tension.',
    listenFor: 'Hear how halving a 4-beat loop down to 2 beats and 1 beat creates rising club anticipation right before releasing into Deck B.',
    numberedChecklist: [
      'Lock a 4-beat Auto-Loop on Deck A (pad 4 or key 3) to hold a steady groove.',
      'Halve the loop to 2 beats or 1 beat to build tension as you prepare to switch decks.',
      'Sweep the Crossfader across to Deck B (≥ 75%) and hit Exit Loop (Z) for a spotless handoff.'
    ],
    termIds: ['bar-and-phrase', 'auto-loop', 'loop-halving', 'hot-cue']
  },
  {
    moduleId: 'mod-6-beatfx',
    number: '06',
    title: 'Beat FX & Echo-Out Transitions',
    tier: 'Pro',
    whyItMatters: 'Tempo-synced Echo, Reverb, and Beat Gate turn sharp cuts into hypnotic, spacious club transitions—even between very different genres.',
    listenFor: 'Listen for the rhythmic echo tail continuing smoothly over Deck B after you sweep the crossfader across.',
    numberedChecklist: [
      'Route the Beat FX XY Pad to Deck A and pick Echo, Reverb, or Gate.',
      'Drag across the XY Pad (X = rhythm/tone, Y = Wet depth) to coat the outgoing track.',
      'Sweep the Crossfader past 75% into Deck B while the echo tail lingers cleanly.'
    ],
    termIds: ['beat-fx', 'wet-dry']
  },
  {
    moduleId: 'mod-7-sampler',
    number: '07',
    title: 'Performance Sampler & Drop Impact',
    tier: 'Pro',
    whyItMatters: 'Risers, 808 Sub Drops, and Spinbacks punctuate key transition moments and signal to the crowd that a new track is about to hit.',
    listenFor: 'Time a Noise Riser or Snare Build into Beat 1, then punch an 808 Sub Drop right as Deck B enters the mix.',
    numberedChecklist: [
      'Fire a live one-shot from the 6 Performance Sampler Pads (or press Shift+1 through Shift+6).',
      'Launch Deck B right on the downbeat and blend to the Center Crossfader zone.',
      'Use Vinyl Spinback when jumping sharply between different BPM genres like House and DnB.'
    ],
    termIds: ['sampler-pads']
  },
  {
    moduleId: 'mod-8-hero',
    number: '08',
    title: 'Hero Challenge: Full Club Transition',
    tier: 'Hero',
    whyItMatters: 'Real DJing weaves every skill together in one fluid sequence: harmonic key selection, EQ prep, beatmatching, phrasing, and clean gain staging.',
    listenFor: 'A Hero transition sounds like one continuous, unbroken record—listeners feel the vibe evolve without ever hearing a seam.',
    numberedChecklist: [
      'Prep Deck B silently by cutting its Low EQ before the audience hears it.',
      'Start Deck B, match BPM to Deck A, and lock Phase under 15% error (manually or via Sync).',
      'Bring the Crossfader to Center (50%) and let both grooves interlock cleanly.',
      'Execute the Bass Swap on Beat 1 and glide the Crossfader past 90% to Deck B.'
    ],
    termIds: ['camelot-wheel', 'gain-staging', 'bass-swap', 'beatmatching']
  }
];

export function getTermById(id: string): DJTerm | undefined {
  return DJ_GLOSSARY.find((t) => t.id === id);
}

export function getChapterGuideByModuleId(moduleId: string): ChapterGuide | undefined {
  return CHAPTER_GUIDES.find((g) => g.moduleId === moduleId);
}
