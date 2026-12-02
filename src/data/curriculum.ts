import { LessonModule } from '../types/dj';

export const CURRICULUM: LessonModule[] = [
  {
    id: 'mod-1-fundamentals',
    number: '01',
    title: 'Deck Basics & Transport',
    skillArea: 'Fundamentals',
    difficulty: 'Zero',
    summary: 'Master Play, Cue, and Crossfader routing to command both decks smoothly.',
    xpReward: 150,
    setup: {
      trackA: 'midnight_pulse',
      trackB: 'afterhours_haze',
      deckAPlaying: false,
      deckBPlaying: false,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 1.0,
      crossfader: 0,
      deckALow: 0,
      deckBLow: 0,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm1-s1',
        title: 'Drop Deck A into the room',
        instruction: 'Start playback on Deck A by clicking its Play button or pressing Space.',
        hint: 'Look at the bottom-left transport section of Deck A, or press the Spacebar on your keyboard.',
        highlightControls: ['playA'],
        evaluate: (decks) => ({
          completed: decks.A.isPlaying,
          progressLabel: decks.A.isPlaying ? 'Deck A Running' : 'Deck A Paused',
          statusText: decks.A.isPlaying ? 'PLAYING' : 'WAITING',
          progressPct: decks.A.isPlaying ? 100 : 0
        })
      },
      {
        id: 'm1-s2',
        title: 'Test the Crossfader blend',
        instruction: 'Glide the Crossfader to the center (40%–60%) using drag or Left/Right arrow keys, then return it back to Deck A (under 15%).',
        hint: 'Press C to center the crossfader, then hold the Left Arrow key (←) to slide it back to Deck A.',
        highlightControls: ['crossfader'],
        evaluate: (_decks, mixer, _tel, history) => {
          const pct = Math.round(mixer.crossfader * 100);
          const done = history.movedCrossfaderCenter && history.returnedCrossfaderA;
          return {
            completed: done,
            progressLabel: `Crossfader: ${pct}%`,
            statusText: done
              ? 'VERIFIED'
              : history.movedCrossfaderCenter
              ? 'RETURN TO A'
              : 'MOVE TO CENTER',
            progressPct: done ? 100 : history.movedCrossfaderCenter ? 55 : Math.min(45, pct)
          };
        }
      },
      {
        id: 'm1-s3',
        title: 'Practice a clean Cue reset',
        instruction: 'Press Cue on Deck A (or Shift + Q) to snap back to Beat 1, then press Play (Space) again to re-launch cleanly.',
        hint: 'Click the amber CUE button on Deck A to reset to Beat 1, then hit PLAY to launch right on the downbeat.',
        highlightControls: ['cueA', 'playA'],
        evaluate: (decks, _mixer, _tel, history) => {
          const done = history.usedCueA && decks.A.isPlaying;
          return {
            completed: done,
            progressLabel: history.usedCueA ? 'Cue triggered · Ready to launch' : 'Waiting for Cue press',
            statusText: done ? 'CLEAN DROP' : history.usedCueA ? 'PRESS PLAY' : 'PRESS CUE',
            progressPct: done ? 100 : history.usedCueA ? 55 : 0
          };
        }
      },
      {
        id: 'm1-s4',
        title: 'Bring Deck B online',
        instruction: 'Start Deck B (Enter or Play B) and move the crossfader to the center (35%–65%) so both grooves play together.',
        hint: 'Press Enter to start Deck B, then press C to center the Crossfader.',
        highlightControls: ['playB', 'crossfader'],
        evaluate: (decks, mixer) => {
          const centered = mixer.crossfader >= 0.35 && mixer.crossfader <= 0.65;
          const bothPlaying = decks.A.isPlaying && decks.B.isPlaying;
          const done = bothPlaying && centered;
          return {
            completed: done,
            progressLabel: `Deck B: ${decks.B.isPlaying ? 'Playing' : 'Paused'} · Fader: ${Math.round(mixer.crossfader * 100)}%`,
            statusText: done ? 'DUAL MIX LIVE' : bothPlaying ? 'CENTER FADER' : 'START DECK B',
            progressPct: (bothPlaying ? 50 : 0) + (centered ? 50 : 0)
          };
        }
      }
    ]
  },
  {
    id: 'mod-2-tempo',
    number: '02',
    title: 'Tempo & BPM Matching',
    skillArea: 'Beatmatching',
    difficulty: 'Beginner',
    summary: 'Match two tracks running at different tempos using the Pitch/Tempo fader.',
    xpReward: 200,
    setup: {
      trackA: 'midnight_pulse', // 122 BPM
      trackB: 'solar_drift', // 126 BPM
      deckAPlaying: true,
      deckBPlaying: true,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 1.0,
      crossfader: 0.5,
      deckALow: 0,
      deckBLow: -12,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm2-s1',
        title: 'Hear the tempo drift',
        instruction: 'Deck A is at 122.0 BPM while Deck B is faster at 126.0 BPM. Make sure both decks are playing with the crossfader near center.',
        hint: 'Both decks start playing automatically — if either is paused, press Space (Deck A) or Enter (Deck B).',
        highlightControls: ['phaseMeter'],
        evaluate: (decks, mixer) => {
          const ok = decks.A.isPlaying && decks.B.isPlaying && mixer.crossfader >= 0.25 && mixer.crossfader <= 0.75;
          return {
            completed: ok,
            progressLabel: `Deck A: ${decks.A.effectiveBpm.toFixed(1)} BPM vs Deck B: ${decks.B.effectiveBpm.toFixed(1)} BPM`,
            statusText: ok ? 'CLASH AUDIBLE' : 'PLAY BOTH DECKS',
            progressPct: ok ? 100 : 30
          };
        }
      },
      {
        id: 'm2-s2',
        title: 'Slow Deck B down to match Deck A',
        instruction: 'Adjust Deck B’s Tempo fader (drag or press [ repeatedly) until Deck B matches Deck A within ±0.4 BPM.',
        hint: 'Deck B starts at 126.0 BPM. Pull Deck B’s Tempo slider toward −3.2% (or tap the [ key) until it reads ~122.0 BPM.',
        highlightControls: ['tempoB'],
        holdSeconds: 1.5,
        evaluate: (decks, _mixer, telemetry) => {
          const delta = telemetry.bpmDelta;
          const matched = decks.A.isPlaying && decks.B.isPlaying && delta <= 0.4;
          const closeness = Math.max(0, Math.min(100, Math.round((1 - delta / 4.5) * 100)));
          return {
            completed: matched,
            progressLabel: `Deck B: ${decks.B.effectiveBpm.toFixed(1)} BPM · Target: ${decks.A.effectiveBpm.toFixed(1)} BPM (Δ ${delta.toFixed(1)})`,
            statusText: matched ? 'TEMPO LOCKED' : decks.B.effectiveBpm > decks.A.effectiveBpm ? 'TOO FAST (SLOW DOWN)' : 'TOO SLOW (SPEED UP)',
            progressPct: matched ? 100 : closeness
          };
        }
      }
    ]
  },
  {
    id: 'mod-3-phase',
    number: '03',
    title: 'Phase Alignment & Beatmatching',
    skillArea: 'Beatmatching',
    difficulty: 'Intermediate',
    summary: 'Align off-beat kicks into a single locked groove using Jog Wheel nudging.',
    xpReward: 250,
    setup: {
      trackA: 'midnight_pulse', // 122 BPM
      trackB: 'solar_drift', // pitched to 122 BPM exactly!
      deckAPlaying: true,
      deckBPlaying: true,
      deckAPosition: 0,
      // Deliberately offset by half a beat at 126 native (~0.238s) so kicks double-hit!
      deckBPosition: 0.238,
      deckATempoRate: 1.0,
      deckBTempoRate: 122 / 126,
      crossfader: 0.5,
      deckALow: 0,
      deckBLow: -8,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm3-s1',
        title: 'Nudge Deck B’s beat grid into phase',
        instruction: 'Both decks share 122.0 BPM, but their kicks are out of sync! Hold Deck B’s Nudge − / + buttons (keys U or I) or drag Deck B’s platter until the Phase Meter locks under 14% error.',
        hint: 'Watch the stacked waveforms at the top: hold I (faster) or U (slower) briefly until Deck B’s beat ticks stack right underneath Deck A’s ticks.',
        highlightControls: ['nudgeB', 'platterB', 'phaseMeter'],
        holdSeconds: 2.0,
        evaluate: (decks, _mixer, telemetry) => {
          const locked =
            decks.A.isPlaying &&
            decks.B.isPlaying &&
            telemetry.bpmDelta <= 0.5 &&
            telemetry.phaseErrorPct <= 14;
          const pct = Math.max(0, Math.min(100, Math.round(100 - telemetry.phaseErrorPct)));
          return {
            completed: locked,
            progressLabel: `Phase Error: ${Math.round(telemetry.phaseErrorPct)}% · Target: <14%`,
            statusText: locked
              ? 'PHASE LOCKED'
              : telemetry.phaseOffset > 0
              ? 'NUDGE SLOWER (U)'
              : 'NUDGE FASTER (I)',
            progressPct: locked ? 100 : pct
          };
        }
      }
    ]
  },
  {
    id: 'mod-4-eq',
    number: '04',
    title: 'EQ Control & The Bass Swap',
    skillArea: 'EQ Control',
    difficulty: 'Intermediate',
    summary: 'Eliminate low-end mud and perform the signature club Bass Swap transition.',
    xpReward: 250,
    setup: {
      trackA: 'midnight_pulse',
      trackB: 'afterhours_haze',
      deckAPlaying: true,
      deckBPlaying: true,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 122 / 124,
      crossfader: 0.5,
      deckALow: 0,
      deckBLow: 0,
      deckAMid: 0,
      deckBMid: 0,
      deckAHigh: 0,
      deckBHigh: 0,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm4-s1',
        title: 'Cut Deck B’s Low EQ to clear the bass',
        instruction: 'Turn Deck B’s LOW EQ knob down below −18 dB (or click its KILL button / press J) so only Deck A carries the sub-bass.',
        hint: 'Drag Deck B’s LOW knob downward in the center mixer, or press the J key to toggle Deck B Low Kill.',
        highlightControls: ['eqLowB'],
        evaluate: (decks) => {
          const effLowB = decks.B.killLow ? -26 : decks.B.eqLow;
          const done = effLowB <= -18;
          return {
            completed: done,
            progressLabel: `Deck B Low EQ: ${effLowB.toFixed(0)} dB · Target: ≤ −18 dB`,
            statusText: done ? 'BASS CLEARED' : 'CUT DECK B LOW',
            progressPct: Math.max(0, Math.min(100, Math.round((Math.abs(Math.min(0, effLowB)) / 18) * 100)))
          };
        }
      },
      {
        id: 'm4-s2',
        title: 'Carve space in Deck A’s Mids',
        instruction: 'Lower Deck A’s MID EQ knob to −6 dB or lower (or tap S) so Deck B’s chords and percussion breathe clearly.',
        hint: 'Drag Deck A’s MID knob downward past −6 dB in the mixer strip.',
        highlightControls: ['eqMidA'],
        evaluate: (decks) => {
          const effMidA = decks.A.killMid ? -26 : decks.A.eqMid;
          const done = effMidA <= -6;
          return {
            completed: done,
            progressLabel: `Deck A Mid EQ: ${effMidA.toFixed(0)} dB · Target: ≤ −6 dB`,
            statusText: done ? 'MIDS CARVED' : 'LOWER DECK A MID',
            progressPct: Math.max(0, Math.min(100, Math.round((Math.abs(Math.min(0, effMidA)) / 6) * 100)))
          };
        }
      },
      {
        id: 'm4-s3',
        title: 'Execute the Pro Bass Swap',
        instruction: 'Now swap the low end! Cut Deck A’s LOW EQ below −16 dB (key A or knob) AND restore Deck B’s LOW EQ back near 0 dB (between −3 and +3 dB, key J or double-click knob).',
        hint: 'Hit A to kill Deck A Low and J to un-kill Deck B Low (or double-click Deck B Low knob to snap to 0 dB).',
        highlightControls: ['eqLowA', 'eqLowB'],
        holdSeconds: 1.5,
        evaluate: (decks) => {
          const effLowA = decks.A.killLow ? -26 : decks.A.eqLow;
          const effLowB = decks.B.killLow ? -26 : decks.B.eqLow;
          const aCut = effLowA <= -16;
          const bFull = effLowB >= -3 && effLowB <= 3;
          const done = aCut && bFull;
          return {
            completed: done,
            progressLabel: `Deck A Low: ${effLowA.toFixed(0)} dB · Deck B Low: ${effLowB.toFixed(0)} dB`,
            statusText: done
              ? 'BASS SWAPPED'
              : !aCut && !bFull
              ? 'CUT A · RESTORE B'
              : !aCut
              ? 'CUT DECK A LOW'
              : 'RESTORE DECK B LOW',
            progressPct: (aCut ? 50 : 0) + (bFull ? 50 : 0)
          };
        }
      }
    ]
  },
  {
    id: 'mod-5-looping',
    number: '05',
    title: 'Seamless Beat Looping',
    skillArea: 'Looping',
    difficulty: 'Intermediate',
    summary: 'Extend grooves on the fly and build rhythmic tension with beat-locked loops.',
    xpReward: 250,
    setup: {
      trackA: 'afterhours_haze',
      trackB: 'daybreak_horizon',
      deckAPlaying: true,
      deckBPlaying: true,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 124 / 125,
      crossfader: 0.15,
      deckALow: 0,
      deckBLow: -18,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm5-s1',
        title: 'Capture a 4-Beat Loop on Deck A',
        instruction: 'Activate a 4-beat auto-loop on Deck A by clicking the "4" loop button or pressing key 3.',
        hint: 'Look for the Loop pads (1 · 2 · 4 · 8) on Deck A, or press 3 on your keyboard.',
        highlightControls: ['loopA'],
        evaluate: (decks) => {
          const done = decks.A.loopActive && decks.A.loopBeats === 4;
          return {
            completed: done,
            progressLabel: decks.A.loopActive ? `Deck A Loop: ${decks.A.loopBeats} Beats Active` : 'Loop Inactive',
            statusText: done ? '4-BEAT LOCKED' : 'PRESS 4-BEAT LOOP',
            progressPct: done ? 100 : decks.A.loopActive ? 50 : 0
          };
        }
      },
      {
        id: 'm5-s2',
        title: 'Tighten the loop for build-up energy',
        instruction: 'Shrink Deck A’s active loop down to 2 beats or 1 beat (click 2 / 1 or press key 2 or 1) to create classic DJ riser tension.',
        hint: 'Click the "2" or "1" loop pad on Deck A while the loop is running.',
        highlightControls: ['loopA'],
        holdSeconds: 1.5,
        evaluate: (decks) => {
          const done = decks.A.loopActive && (decks.A.loopBeats === 2 || decks.A.loopBeats === 1);
          return {
            completed: done,
            progressLabel: decks.A.loopActive ? `Deck A Loop: ${decks.A.loopBeats} Beat${decks.A.loopBeats > 1 ? 's' : ''}` : 'Loop Inactive',
            statusText: done ? 'TENSION BUILDING' : 'SELECT 2 OR 1 BEAT',
            progressPct: done ? 100 : 25
          };
        }
      },
      {
        id: 'm5-s3',
        title: 'Blend into Deck B and release the loop',
        instruction: 'Slide the Crossfader past 75% toward Deck B (Right Arrow →), then exit Deck A’s loop (click Exit Loop or press Z).',
        hint: 'Hold → until the crossfader passes 75% right, then press Z to turn off Deck A’s loop cleanly.',
        highlightControls: ['crossfader', 'loopA'],
        evaluate: (decks, mixer) => {
          const onB = mixer.crossfader >= 0.75;
          const loopOff = !decks.A.loopActive;
          const done = onB && loopOff;
          return {
            completed: done,
            progressLabel: `Crossfader: ${Math.round(mixer.crossfader * 100)}% · Loop A: ${decks.A.loopActive ? 'ON' : 'OFF'}`,
            statusText: done ? 'CLEAN EXIT' : !onB ? 'FADE TO DECK B' : 'EXIT LOOP A (Z)',
            progressPct: (onB ? 50 : Math.min(45, Math.round(mixer.crossfader * 60))) + (loopOff ? 50 : 0)
          };
        }
      }
    ]
  },
  {
    id: 'mod-6-beatfx',
    number: '06',
    title: 'Beat FX & Echo-Out Transitions',
    skillArea: 'Beat FX',
    difficulty: 'Pro',
    summary: 'Sculpt space and tension using the live XY Beat FX Touch Pad for club-grade echo outs.',
    xpReward: 300,
    setup: {
      trackA: 'sunset_breeze',
      trackB: 'midnight_pulse',
      deckAPlaying: true,
      deckBPlaying: true,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 120 / 122,
      crossfader: 0.2,
      deckALow: 0,
      deckBLow: -18,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm6fx-s1',
        title: 'Engage the live XY Beat FX Pad',
        instruction: 'Open the FX & Pads section and drag or activate the XY Beat FX Pad (Echo, Reverb, or Gate) to wash Deck A with tempo-synced atmosphere.',
        hint: 'On mobile, tap the FX & Pads tab in the bottom bar; on desktop, click or drag inside the Beat FX XY Pad below the mixer.',
        highlightControls: ['beatFxPad'],
        evaluate: (_decks, _mixer, _tel, history) => ({
          completed: history.usedBeatFx,
          progressLabel: history.usedBeatFx ? 'Live Beat FX Engaged' : 'Waiting for XY FX Pad',
          statusText: history.usedBeatFx ? 'FX ACTIVE' : 'DRAG XY PAD',
          progressPct: history.usedBeatFx ? 100 : 0
        })
      },
      {
        id: 'm6fx-s2',
        title: 'Echo-out transition to Deck B',
        instruction: 'With the FX tail ringing, sweep the Crossfader past 75% to Deck B so Deck B takes over cleanly from the echo trail.',
        hint: 'Slide the Crossfader right past 75% (or hold Right Arrow →) to let Deck B step forward cleanly.',
        highlightControls: ['crossfader'],
        evaluate: (_decks, mixer, _tel, history) => {
          const pct = Math.round(mixer.crossfader * 100);
          const done = history.usedBeatFx && mixer.crossfader >= 0.75;
          return {
            completed: done,
            progressLabel: `Crossfader: ${pct}% · Target: ≥ 75%`,
            statusText: done ? 'ECHO-OUT NAILED' : 'FADE TO DECK B',
            progressPct: Math.min(100, Math.round((mixer.crossfader / 0.75) * 100))
          };
        }
      }
    ]
  },
  {
    id: 'mod-7-sampler',
    number: '07',
    title: 'Performance Sampler & Drop Impact',
    skillArea: 'Sampler',
    difficulty: 'Pro',
    summary: 'Layer risers, 808 sub drops, and snare builds live on the beat for peak-time club energy.',
    xpReward: 300,
    setup: {
      trackA: 'neon_rush',
      trackB: 'warehouse_94',
      deckAPlaying: true,
      deckBPlaying: false,
      deckAPosition: 0,
      deckBPosition: 0,
      deckATempoRate: 1.0,
      deckBTempoRate: 132 / 128,
      crossfader: 0.1,
      deckALow: 0,
      deckBLow: 0,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm7smp-s1',
        title: 'Fire a Performance Sampler Pad',
        instruction: 'Trigger any live Sampler Pad (Noise Riser, 808 Sub Drop, Club Horn, or Snare Build) by tapping a pad or pressing Shift+1 through Shift+6.',
        hint: 'Tap one of the 6 colorful Sampler Pads in the FX & Pads panel to punch an effect live into the mix.',
        highlightControls: ['samplerPads'],
        evaluate: (_decks, _mixer, _tel, history) => ({
          completed: history.triggeredSampler,
          progressLabel: history.triggeredSampler ? 'One-Shot Sample Fired' : 'Tap any Sampler Pad',
          statusText: history.triggeredSampler ? 'DROP IMPACT' : 'TAP A PAD',
          progressPct: history.triggeredSampler ? 100 : 0
        })
      },
      {
        id: 'm7smp-s2',
        title: 'Launch Deck B on the drop',
        instruction: 'Start Deck B (Play B / Enter) and bring the Crossfader into the center zone (40%–65%) to slam both techno grooves together.',
        hint: 'Hit Play on Deck B, then slide the Crossfader to Center (50%).',
        highlightControls: ['playB', 'crossfader'],
        evaluate: (decks, mixer) => {
          const playingB = decks.B.isPlaying;
          const centered = mixer.crossfader >= 0.4 && mixer.crossfader <= 0.65;
          const done = playingB && centered;
          return {
            completed: done,
            progressLabel: `Deck B: ${playingB ? 'Live' : 'Paused'} · Fader: ${Math.round(mixer.crossfader * 100)}%`,
            statusText: done ? 'CLUB DROP LIVE' : !playingB ? 'START DECK B' : 'CENTER FADER',
            progressPct: (playingB ? 50 : 0) + (centered ? 50 : 0)
          };
        }
      }
    ]
  },
  {
    id: 'mod-8-hero',
    number: '08',
    title: 'Hero Challenge: Full Club Transition',
    skillArea: 'Full Mix',
    difficulty: 'Hero',
    summary: 'Combine EQ prep, tempo matching, phase lock, bass swap, and crossfade to earn Hero rank.',
    xpReward: 400,
    setup: {
      trackA: 'midnight_pulse', // 122 BPM
      trackB: 'solar_drift', // 126 BPM
      deckAPlaying: true,
      deckBPlaying: false,
      deckAPosition: 0,
      deckBPosition: 0.2,
      deckATempoRate: 1.0,
      deckBTempoRate: 1.0,
      crossfader: 0,
      deckALow: 0,
      deckBLow: 0,
      deckAMid: 0,
      deckBMid: 0,
      deckAHigh: 0,
      deckBHigh: 0,
      deckAVolume: 0.9,
      deckBVolume: 0.9
    },
    steps: [
      {
        id: 'm6-s1',
        title: 'Prep Deck B: Cut Low EQ before mixing in',
        instruction: 'Before bringing Deck B into the room, cut Deck B’s LOW EQ below −16 dB (drag knob or press J).',
        hint: 'Always prep your incoming channel EQ while the crossfader is still on Deck A.',
        highlightControls: ['eqLowB'],
        evaluate: (decks) => {
          const effLowB = decks.B.killLow ? -26 : decks.B.eqLow;
          const done = effLowB <= -16;
          return {
            completed: done,
            progressLabel: `Deck B Low EQ: ${effLowB.toFixed(0)} dB`,
            statusText: done ? 'PREPPED' : 'CUT DECK B LOW',
            progressPct: done ? 100 : Math.min(90, Math.round((Math.abs(Math.min(0, effLowB)) / 16) * 100))
          };
        }
      },
      {
        id: 'm6-s2',
        title: 'Start & Beatmatch Deck B to Deck A',
        instruction: 'Start Deck B (Enter), match its BPM to Deck A (±0.5 BPM), and align its phase (<15% error). You can do this manually via Tempo + Nudge, or tap Sync B (N).',
        hint: 'Start Deck B (Enter), pull its Tempo to 122.0 BPM ([), then nudge with U/I — or press N to Sync cleanly.',
        highlightControls: ['playB', 'tempoB', 'nudgeB', 'syncB'],
        evaluate: (decks, _mixer, telemetry) => {
          const playing = decks.A.isPlaying && decks.B.isPlaying;
          const bpmOk = telemetry.bpmDelta <= 0.5;
          const phaseOk = telemetry.phaseErrorPct <= 15;
          const done = playing && bpmOk && phaseOk;
          const score = (playing ? 34 : 0) + (bpmOk ? 33 : 0) + (phaseOk ? 33 : 0);
          return {
            completed: done,
            progressLabel: `Δ BPM: ${telemetry.bpmDelta.toFixed(1)} · Phase Error: ${Math.round(telemetry.phaseErrorPct)}%`,
            statusText: done
              ? 'LOCKED IN'
              : !playing
              ? 'START DECK B'
              : !bpmOk
              ? 'MATCH BPM'
              : 'ALIGN PHASE',
            progressPct: score
          };
        }
      },
      {
        id: 'm6-s3',
        title: 'Blend both tracks at Center Crossfader',
        instruction: 'Bring the Crossfader smoothly into the center blend zone (35%–65%) while both decks stay locked.',
        hint: 'Tap Right Arrow (→) or press C to bring both tracks together in the center.',
        highlightControls: ['crossfader'],
        holdSeconds: 1.5,
        evaluate: (decks, mixer, telemetry) => {
          const centered = mixer.crossfader >= 0.35 && mixer.crossfader <= 0.65;
          const locked = decks.A.isPlaying && decks.B.isPlaying && telemetry.bpmDelta <= 0.6;
          const done = centered && locked;
          return {
            completed: done,
            progressLabel: `Crossfader: ${Math.round(mixer.crossfader * 100)}%`,
            statusText: done ? 'BLENDING' : 'MOVE TO CENTER',
            progressPct: done ? 100 : Math.min(90, Math.round(mixer.crossfader * 180))
          };
        }
      },
      {
        id: 'm6-s4',
        title: 'Bass Swap & Complete Transition to Deck B',
        instruction: 'Swap the bass (cut Deck A LOW ≤ −16 dB, restore Deck B LOW to ~0 dB) and sweep the Crossfader past 90% to Deck B!',
        hint: 'Press A (cut Deck A Low), press J / double-click Deck B Low back to 0 dB, and glide Crossfader all the way right (→).',
        highlightControls: ['eqLowA', 'eqLowB', 'crossfader'],
        evaluate: (decks, mixer) => {
          const effLowA = decks.A.killLow ? -26 : decks.A.eqLow;
          const effLowB = decks.B.killLow ? -26 : decks.B.eqLow;
          const bassSwapped = effLowA <= -16 && effLowB >= -3 && effLowB <= 3;
          const fadedToB = mixer.crossfader >= 0.9;
          const done = bassSwapped && fadedToB && decks.B.isPlaying;
          return {
            completed: done,
            progressLabel: `Fader: ${Math.round(mixer.crossfader * 100)}% · Bass B: ${effLowB.toFixed(0)} dB`,
            statusText: done
              ? 'HERO MIX COMPLETE'
              : !bassSwapped
              ? 'SWAP LOW EQ'
              : 'FADE TO DECK B (>90%)',
            progressPct: (bassSwapped ? 50 : 10) + (fadedToB ? 50 : Math.round(mixer.crossfader * 45))
          };
        }
      }
    ]
  }
];
