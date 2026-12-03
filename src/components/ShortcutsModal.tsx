import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  action: string;
}

const DECK_A_KEYS: ShortcutRow[] = [
  { keys: ['Space', 'Q'], action: 'Play / Pause Deck A' },
  { keys: ['Shift', 'Q'], action: 'Cue Reset / Set Deck A' },
  { keys: ['W', 'E'], action: 'Pitch Bend Nudge Slower / Faster' },
  { keys: ['R', 'T'], action: 'Tempo BPM Down / Up (±0.2 BPM)' },
  { keys: ['1', '2', '3', '4'], action: 'Auto-Loop 1 / 2 / 4 / 8 Beats' },
  { keys: ['Z'], action: 'Exit Active Loop on Deck A' },
  { keys: ['A', 'S', 'D'], action: 'Kill Toggle: Low / Mid / High EQ' },
  { keys: ['X'], action: 'Beat Sync Deck A to Deck B' }
];

const DECK_B_KEYS: ShortcutRow[] = [
  { keys: ['Enter', 'P'], action: 'Play / Pause Deck B' },
  { keys: ['Shift', 'P'], action: 'Cue Reset / Set Deck B' },
  { keys: ['U', 'I'], action: 'Pitch Bend Nudge Slower / Faster' },
  { keys: ['[', ']'], action: 'Tempo BPM Down / Up (±0.2 BPM)' },
  { keys: ['7', '8', '9', '0'], action: 'Auto-Loop 1 / 2 / 4 / 8 Beats' },
  { keys: ['M'], action: 'Exit Active Loop on Deck B' },
  { keys: ['J', 'K', 'L'], action: 'Kill Toggle: Low / Mid / High EQ' },
  { keys: ['N'], action: 'Beat Sync Deck B to Deck A' }
];

const MIXER_KEYS: ShortcutRow[] = [
  { keys: ['←', '→'], action: 'Glide Crossfader Left (Deck A) / Right (Deck B)' },
  { keys: ['C'], action: 'Snap Crossfader to Center (50/50 Blend)' },
  { keys: ['Shift', '1–6'], action: 'Trigger Performance Sampler Pads (Riser, Sub Drop, Horn, Siren, Spinback, Build)' },
  { keys: ['G'], action: 'Open / Close Zero-to-Hero Tutorial Guide & DJ Glossary' },
  { keys: ['H'], action: 'Toggle Feature Infotips & Shortcut Overlay' },
  { keys: ['?'], action: 'Open / Close This Keyboard Shortcuts Map' }
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  const renderSection = (title: string, colorClass: string, rows: ShortcutRow[]) => (
    <div className="flex flex-col gap-2">
      <h3 className={`font-display text-sm font-semibold pb-1.5 border-b border-[#1E2432] ${colorClass}`}>
        {title}
      </h3>
      <div className="space-y-1.5">
        {rows.map((row) => (
          <div key={row.action} className="flex items-center justify-between gap-3 py-1">
            <span className="text-xs text-slate-300">{row.action}</span>
            <div className="flex items-center gap-1 shrink-0">
              {row.keys.map((k) => (
                <kbd
                  key={k}
                  className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-[#0A0D13] border border-[#2A3347] text-slate-100 shadow-xs"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts Reference"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#283044] bg-[#11151E] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#0D1017]">
          <div className="w-10 h-1.5 rounded-full bg-slate-700" />
        </div>

        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#1E2432] bg-[#0D1017] shrink-0">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">Keyboard Shortcuts</h2>
              <p className="text-xs text-slate-400">
                Left hand commands Deck A, right hand commands Deck B, arrows steer the crossfader.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Keyboard Shortcuts"
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-2 rounded-xl sm:rounded-lg border border-[#262E42] text-slate-400 hover:text-white hover:border-slate-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
            {renderSection('Deck A (Left Hand)', 'text-sky-400', DECK_A_KEYS)}
            {renderSection('Deck B (Right Hand)', 'text-amber-400', DECK_B_KEYS)}
          </div>

          <div className="px-4 sm:px-5 pb-5">
            <div className="rounded-lg bg-[#0D1017] border border-[#1E2432] p-4">
              {renderSection('Mixer & Global Navigation', 'text-emerald-400', MIXER_KEYS)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
