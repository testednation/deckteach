import { InfotipData } from '../types/dj';

export const INFOTIPS: Record<string, InfotipData> = {
  playA: {
    id: 'playA',
    title: 'Deck A Play / Pause',
    shortcut: 'Space / Q',
    summary: 'Starts or pauses playback on Deck A immediately from the current playhead position.',
    proTip: 'Drop Play right on beat 1 of a 4-bar phrase so the incoming track locks into the crowd’s rhythm.'
  },
  playB: {
    id: 'playB',
    title: 'Deck B Play / Pause',
    shortcut: 'Enter / P',
    summary: 'Starts or pauses playback on Deck B immediately from the current playhead position.',
    proTip: 'Keep the crossfader on Deck A while practicing your start timing, then blend Deck B in smoothly.'
  },
  cueA: {
    id: 'cueA',
    title: 'Deck A Cue Point',
    shortcut: 'Shift + Q',
    summary: 'Returns instantly to your saved Cue Point and pauses. When paused at a new spot, sets a fresh Cue Point.',
    proTip: 'Tap Cue rhythmically on the beat to preview your drop-in timing before committing with Play.'
  },
  cueB: {
    id: 'cueB',
    title: 'Deck B Cue Point',
    shortcut: 'Shift + P',
    summary: 'Returns instantly to your saved Cue Point on Deck B. When paused elsewhere, saves that spot as your Cue.',
    proTip: 'Set your Cue on the very first kick drum (Beat 1.1) for clean, predictable beatmatching.'
  },
  syncA: {
    id: 'syncA',
    title: 'Deck A Beat Sync',
    shortcut: 'X',
    summary: 'Automatically matches Deck A’s BPM and snaps its beat grid phase to Deck B.',
    proTip: 'Great for live emergencies or creative 4-deck layering — learn manual beatmatching first so you never rely on it blindly.'
  },
  syncB: {
    id: 'syncB',
    title: 'Deck B Beat Sync',
    shortcut: 'N',
    summary: 'Automatically matches Deck B’s BPM and snaps its beat grid phase to Deck A.',
    proTip: 'Use Sync after matching manually to verify how close your ear got to exact phase lock.'
  },
  platterA: {
    id: 'platterA',
    title: 'Deck A Vinyl Jog Platter',
    shortcut: 'Drag · W / E',
    summary: 'Drag while playing to temporarily nudge the track faster or slower (pitch bend). Drag while paused to scrub/cue precisely.',
    proTip: 'Clockwise pushes the beat forward; counter-clockwise pulls it back to align drifting kicks.'
  },
  platterB: {
    id: 'platterB',
    title: 'Deck B Vinyl Jog Platter',
    shortcut: 'Drag · U / I',
    summary: 'Drag while playing to nudge Deck B into phase alignment with Deck A. Drag while paused to scrub to beat 1.',
    proTip: 'Make small, gentle rim nudges rather than big spins so listeners never hear pitch wobble.'
  },
  nudgeA: {
    id: 'nudgeA',
    title: 'Deck A Pitch Bend Nudge',
    shortcut: 'W (−) / E (+)',
    summary: 'Temporarily slows down (−) or speeds up (+) Deck A while held, returning to its set BPM upon release.',
    proTip: 'Use nudge buttons to align the red downbeat markers on the stacked waveforms when BPMs match.'
  },
  nudgeB: {
    id: 'nudgeB',
    title: 'Deck B Pitch Bend Nudge',
    shortcut: 'U (−) / I (+)',
    summary: 'Temporarily slows down (−) or speeds up (+) Deck B while held to snap its beat grid onto Deck A.',
    proTip: 'If Deck B’s beat ticks are to the right of Deck A’s playhead, nudge faster (+); if ahead, nudge slower (−).'
  },
  tempoA: {
    id: 'tempoA',
    title: 'Deck A Tempo / Pitch Fader',
    shortcut: 'R (−) / T (+)',
    summary: 'Adjusts Deck A’s playback speed (±10%) to raise or lower its BPM. Click 0% to reset to native tempo.',
    proTip: 'Usually keep the outgoing track steady and adjust the incoming deck’s tempo fader to match it.'
  },
  tempoB: {
    id: 'tempoB',
    title: 'Deck B Tempo / Pitch Fader',
    shortcut: '[ (−) / ] (+)',
    summary: 'Adjusts Deck B’s playback speed (±10%) to match Deck A’s BPM before blending them together.',
    proTip: 'Dial in the exact BPM to within ±0.2 BPM first — otherwise the two tracks will drift apart after 4 bars.'
  },
  loopA: {
    id: 'loopA',
    title: 'Deck A Auto-Loop Section',
    shortcut: '1–4 · Z (Exit)',
    summary: 'Locks playback into a seamless 1, 2, 4, or 8 beat repeating loop aligned to the beat grid.',
    proTip: 'Loop a clean 4-beat outro drum section on Deck A to give yourself unlimited time to bring Deck B in.'
  },
  loopB: {
    id: 'loopB',
    title: 'Deck B Auto-Loop Section',
    shortcut: '7–0 · M (Exit)',
    summary: 'Captures a beat-locked 1, 2, 4, or 8 beat loop on Deck B. Press again or hit Exit to release.',
    proTip: 'Halving a loop from 4 → 2 → 1 beats creates classic club build-up tension right before a drop.'
  },
  hotCuesA: {
    id: 'hotCuesA',
    title: 'Deck A Hot Cues (1–4)',
    shortcut: 'Click / Shift+Click',
    summary: 'Instant-jump memory markers along the track. Click an empty pad to save the current spot; click again to trigger.',
    proTip: 'Shift+Click any lit Hot Cue pad to clear it and store a new vocal stab or drop marker.'
  },
  hotCuesB: {
    id: 'hotCuesB',
    title: 'Deck B Hot Cues (1–4)',
    shortcut: 'Click / Shift+Click',
    summary: 'Store up to 4 jump points on Deck B for instant drop-ins, breakdowns, or rhythmic cue-juggling.',
    proTip: 'Save Beat 1 of the drop as Cue 1 so you can jump straight into the energy at any time.'
  },
  eqHighA: {
    id: 'eqHighA',
    title: 'Deck A High EQ (Treble)',
    shortcut: 'D (Kill) · Dbl-Click 0dB',
    summary: 'Controls crisp frequencies above 4 kHz: hi-hats, cymbals, shakers, and synth air (−26 dB to +6 dB).',
    proTip: 'Dip High EQ slightly on the outgoing track when two busy hi-hat patterns clash.'
  },
  eqMidA: {
    id: 'eqMidA',
    title: 'Deck A Mid EQ (Vocals & Chords)',
    shortcut: 'S (Kill) · Dbl-Click 0dB',
    summary: 'Controls core melodic frequencies around 1.1 kHz: vocals, piano chords, snares, and synth leads.',
    proTip: 'Never let two full vocals clash — scoop Mids by −8 dB on one deck during vocal transitions.'
  },
  eqLowA: {
    id: 'eqLowA',
    title: 'Deck A Low EQ (Bass & Kick)',
    shortcut: 'A (Kill) · Dbl-Click 0dB',
    summary: 'Controls sub-bass and kick drum punch below 250 Hz. Cutting Low removes bass mud instantly.',
    proTip: 'The Golden Rule of DJing: only one track should have full Low EQ at a time. Swap lows on a downbeat!'
  },
  eqHighB: {
    id: 'eqHighB',
    title: 'Deck B High EQ (Treble)',
    shortcut: 'L (Kill) · Dbl-Click 0dB',
    summary: 'Shapes Deck B’s hi-hats, percussion shimmer, and top-end clarity (−26 dB to +6 dB).',
    proTip: 'Introduce Deck B’s crisp highs smoothly before swapping the basslines for an invisible blend.'
  },
  eqMidB: {
    id: 'eqMidB',
    title: 'Deck B Mid EQ (Vocals & Chords)',
    shortcut: 'K (Kill) · Dbl-Click 0dB',
    summary: 'Shapes Deck B’s melodic body, chords, and snare crack around 1.1 kHz.',
    proTip: 'Bring Deck B’s Mids up gradually as you lower Deck A’s Mids so the groove morphs organically.'
  },
  eqLowB: {
    id: 'eqLowB',
    title: 'Deck B Low EQ (Bass & Kick)',
    shortcut: 'J (Kill) · Dbl-Click 0dB',
    summary: 'Controls Deck B’s sub-bass and kick drum weight below 250 Hz.',
    proTip: 'Start with Deck B’s Low EQ cut below −18 dB before raising the fader, then swap lows on Beat 1.'
  },
  filterA: {
    id: 'filterA',
    title: 'Deck A Color Filter (LPF / HPF)',
    shortcut: 'Drag · Dbl-Click Reset',
    summary: 'Bi-directional resonant studio filter. Turn left for warm Low-Pass underwater sweep; turn right for High-Pass tension.',
    proTip: 'Sweep High-Pass gently clockwise on Deck A right as you fade it out for a clean, airy exit.'
  },
  filterB: {
    id: 'filterB',
    title: 'Deck B Color Filter (LPF / HPF)',
    shortcut: 'Drag · Dbl-Click Reset',
    summary: 'Bi-directional resonant studio filter. Left cuts treble (LPF); right strips bass (HPF); center is clean bypass.',
    proTip: 'Sneak Deck B into the mix with a subtle High-Pass sweep, then snap back to center on the drop.'
  },
  volumeA: {
    id: 'volumeA',
    title: 'Deck A Channel Volume',
    shortcut: 'Drag Fader',
    summary: 'Sets Deck A’s channel loudness feeding into the crossfader and master bus.',
    proTip: 'Many pro club DJs leave the crossfader centered and mix exclusively using smooth channel volume faders.'
  },
  volumeB: {
    id: 'volumeB',
    title: 'Deck B Channel Volume',
    shortcut: 'Drag Fader',
    summary: 'Sets Deck B’s channel loudness feeding into the crossfader and master bus.',
    proTip: 'Watch the LED VU meters and keep both channels peaking around the same yellow-green zone.'
  },
  crossfader: {
    id: 'crossfader',
    title: 'Master Crossfader',
    shortcut: '← / → · C (Center)',
    summary: 'Blends smoothly between Deck A (left), both decks equally (center), and Deck B (right) using an equal-power curve.',
    proTip: 'Glide into the center for layered 8-bar blends, or flick sharply across for hip-hop and drop cuts.'
  },
  masterVolume: {
    id: 'masterVolume',
    title: 'Master Output & VU Meter',
    shortcut: 'Drag Knob',
    summary: 'Controls overall club speaker output loudness with built-in brickwall limiting to prevent harsh distortion.',
    proTip: 'Keep peaks hitting the upper green/amber LEDs without staying buried in the red Clip zone.'
  },
  waveforms: {
    id: 'waveforms',
    title: 'Dual Stacked Waveforms & Beat Grid',
    shortcut: 'Click / Drag to Scrub',
    summary: 'Real-time 3-band spectral waveforms for Deck A (top) and Deck B (bottom). Red ticks mark bar downbeats (Beat 1).',
    proTip: 'Line up the vertical beat ticks of Deck A and Deck B at the center playhead to confirm perfect beatmatching visually.'
  },
  phaseMeter: {
    id: 'phaseMeter',
    title: 'Live Beatmatch & Phase Alignment Meter',
    shortcut: 'Visual Sync Guide',
    summary: 'Measures exact BPM difference and beat phase offset between Deck A and Deck B in real time.',
    proTip: 'First match the BPM (Δ 0.0), then nudge Deck B until the phase indicator locks dead-center in Emerald.'
  },
  trackCrate: {
    id: 'trackCrate',
    title: 'Track Crate & Harmonic Keys',
    shortcut: 'Click Load A / B',
    summary: 'Browse 10 studio-synthesized grooves across House, Techno, Disco, Afro House, Hip-Hop & DnB — or upload your own MP3/WAV tracks.',
    proTip: 'Tracks sharing the same Camelot key (like 8A + 8A) or adjacent keys (8A + 9A) blend harmoniously without key clashes.'
  },
  beatFxPad: {
    id: 'beatFxPad',
    title: 'Live Beat FX XY Touch Pad',
    shortcut: 'Drag X / Y · Toggle On',
    summary: 'Drag your finger or mouse across the XY pad to modulate tempo-synced Dub Echo, Club Reverb, or Rhythmic Gate in real time.',
    proTip: 'Engage Echo at 60% wet right before pausing the outgoing deck for a seamless club echo-out tail!'
  },
  samplerPads: {
    id: 'samplerPads',
    title: 'Live Performance Sampler Pads',
    shortcut: 'Shift + 1–6 · Tap Pads',
    summary: 'Trigger 6 studio-synthesized DJ one-shots (Noise Riser, 808 Sub Drop, Club Horn, Dub Siren, Spinback, Snare Build) directly into the master mix.',
    proTip: 'Fire the Noise Riser two beats before Beat 1, then hit 808 Sub Drop right as you complete your Bass Swap!'
  },
  mixRecorder: {
    id: 'mixRecorder',
    title: 'Live Master Mix Recorder',
    shortcut: 'Rec / Stop / Download',
    summary: 'Records your live dual-deck mix, EQ moves, Beat FX, and sampler triggers directly from the Master output for instant playback and download.',
    proTip: 'Listen back to your own transitions critically — it is the single fastest way to sharpen your beatmatching and phrasing.'
  },
  stemsA: {
    id: 'stemsA',
    title: 'Deck A Live 4-Stem Separation',
    shortcut: 'Click Mute · Shift+Click Solo',
    summary: 'Isolate or mute Drums, Bass, Synth, and Hi-Hats in real time to create live mashups, acapella drops, and clean blends.',
    proTip: 'Mute Bass & Drums on the incoming track while keeping its Synth active to layer a melody over Deck B’s rhythm.'
  },
  stemsB: {
    id: 'stemsB',
    title: 'Deck B Live 4-Stem Separation',
    shortcut: 'Click Mute · Shift+Click Solo',
    summary: 'Mute or solo individual instrument stems (Drums, Bass, Synth, Hats) on Deck B without stopping the groove.',
    proTip: 'Solo Synth on Deck B during a breakdown, then bring Drums & Bass back in together on Beat 1 for massive impact.'
  },
  slipA: {
    id: 'slipA',
    title: 'Deck A Slip Mode',
    shortcut: 'Toggle Slip',
    summary: 'Keeps an invisible background playhead advancing while you hold tight loops — exiting jumps right back into the phrase.',
    proTip: 'Engage Slip Mode before triggering a 1-beat or 2-beat tension roll so you never lose your 8-bar club phrasing.'
  },
  slipB: {
    id: 'slipB',
    title: 'Deck B Slip Mode',
    shortcut: 'Toggle Slip',
    summary: 'Preserves Deck B’s original phrase timeline behind the scenes during loops, snapping seamlessly back into time on exit.',
    proTip: 'Great for stutters and build-ups that land right on the drop without knocking Deck B out of phrase with Deck A.'
  },
  brakeA: {
    id: 'brakeA',
    title: 'Deck A Vinyl Brake Stop',
    shortcut: 'Tap Brake',
    summary: 'Simulates cutting power to a direct-drive turntable motor — smoothly spinning the platter and audio down to a full halt.',
    proTip: 'Use Vinyl Brake right as you cut sharply to Deck B for a dramatic genre jump or hip-hop transition.'
  },
  brakeB: {
    id: 'brakeB',
    title: 'Deck B Vinyl Brake Stop',
    shortcut: 'Tap Brake',
    summary: 'Performs a 0.85-second turntable power-off deceleration on Deck B, pitching the audio smoothly down to silence.',
    proTip: 'Pair Vinyl Brake with a 1-shot Sub Drop or Airhorn on Deck A for an authentic live club rewind feel.'
  },
  keyShiftA: {
    id: 'keyShiftA',
    title: 'Deck A Harmonic Key Shift',
    shortcut: '−2 to +2 Semitones',
    summary: 'Shifts Deck A’s musical pitch up or down by semitones and automatically updates its Camelot Key on the waveform overlay.',
    proTip: 'Shift by ±1 semitone (+7/−7 on the Camelot Wheel) to turn a clashing key pair into a silky harmonic lock.'
  },
  keyShiftB: {
    id: 'keyShiftB',
    title: 'Deck B Harmonic Key Shift',
    shortcut: '−2 to +2 Semitones',
    summary: 'Transposes Deck B’s musical key in semitone steps while displaying the live shifted Camelot code for harmonic mixing.',
    proTip: 'Watch the right-edge Harmonic badge turn green ("HARMONIC" or "KEY LOCK") as you dial in a matching key.'
  },
  splitCue: {
    id: 'splitCue',
    title: 'PFL Cue & Stereo Split Headphone Mode',
    shortcut: 'Stereo / Split · Cue A / B',
    summary: 'Routes the Master crowd mix into your Left ear and any Cued PFL deck into your Right ear — just like real club DJ headphones.',
    proTip: 'Put on headphones, switch to Split Cue, and cue the silent incoming deck to beatmatch it privately before fading in.'
  },
  crossfaderCurve: {
    id: 'crossfaderCurve',
    title: 'Crossfader Curve & Auto-Fade',
    shortcut: 'Blend / Cut · Auto A↔B',
    summary: 'Switch between smooth Equal-Power Blend for long club mixes and razor-sharp Cut for quick hip-hop drops, or trigger a 4s Auto-Fade.',
    proTip: 'Use Blend for house/techno 8-bar overlaps and Cut when slamming directly into a new tempo or drum break.'
  },
  blindMode: {
    id: 'blindMode',
    title: 'Blind Ear-Training Mode',
    shortcut: 'Blind · Hold Peek',
    summary: 'Masks BPM numbers, phase bars, and waveforms so you can train your ears to hear beat drift and lock tempos like a pro.',
    proTip: 'Hold Peek anytime to verify how close your ear got — you will be amazed how fast your rhythmic intuition sharpens.'
  },
  stepSequencer: {
    id: 'stepSequencer',
    title: '8-Step Beat-Synced Drum Sequencer',
    shortcut: 'Tap Grid · Presets',
    summary: 'Program live Kick, Clap, Hi-Hat, and Rimshot patterns synced automatically to your active deck’s BPM.',
    proTip: 'Use the drum sequencer to bridge awkward transitions or add fresh percussion energy under stripped-back breakdowns.'
  },
  gigMode: {
    id: 'gigMode',
    title: 'Gig Mode Live Transition Grader & Drills',
    shortcut: '60s Gig · Timed Drills',
    summary: 'Evaluates your live mix in real time across BPM tightness, beat phase, bass-clash clarity, harmonic match, and crossfader arc.',
    proTip: 'Aim for an S or A grade by keeping both decks locked near center while cutting the outgoing Low EQ cleanly.'
  },
  midiControl: {
    id: 'midiControl',
    title: 'USB / Web MIDI Controller Bridge',
    shortcut: 'Connect · Click Learn',
    summary: 'Connect real USB DJ controllers or MIDI knob boxes via Web MIDI and map any physical fader or button with one-click MIDI Learn.',
    proTip: 'Click Learn next to Crossfader or Low EQ, then wiggle any knob or slider on your MIDI hardware to bind it instantly.'
  }
};
