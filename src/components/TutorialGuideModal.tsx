import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronDown, ChevronUp, Play, Search, X } from 'lucide-react';
import { CURRICULUM } from '../data/curriculum';
import { CHAPTER_GUIDES, DJ_GLOSSARY, getTermById, TermCategory } from '../data/glossary';

export type GuideTab = 'roadmap' | 'glossary';

interface TutorialGuideModalProps {
  open: boolean;
  initialTab: GuideTab;
  focusTermId?: string | null;
  currentModuleIndex: number;
  completedModuleIds: string[];
  onClose: () => void;
  onStartModule: (moduleIndex: number) => void;
}

const CATEGORIES: ('All' | TermCategory)[] = [
  'All',
  'Transport',
  'Beatmatching',
  'EQ & Mixer',
  'Looping',
  'FX & Sampler',
  'Harmonic'
];

export const TutorialGuideModal: React.FC<TutorialGuideModalProps> = ({
  open,
  initialTab,
  focusTermId,
  currentModuleIndex,
  completedModuleIds,
  onClose,
  onStartModule
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>(initialTab);
  const [expandedChapter, setExpandedChapter] = useState<number>(currentModuleIndex);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | TermCategory>('All');

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setExpandedChapter(currentModuleIndex);
    if (focusTermId) {
      const match = getTermById(focusTermId);
      if (match) {
        setActiveTab('glossary');
        setSelectedCategory('All');
        setSearchQuery(match.term.split('(')[0].trim());
      }
    } else {
      setSearchQuery('');
    }
  }, [open, initialTab, focusTermId, currentModuleIndex]);

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DJ_GLOSSARY.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.shortDef.toLowerCase().includes(q) ||
        item.inPractice.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zero to Hero DJ Tutorial & Terminology Guide"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] sm:max-h-[86vh] flex flex-col rounded-t-3xl sm:rounded-xl border border-[#283044] bg-[#11151E] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#0D1017] shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#1E2432] bg-[#0D1017] shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                Zero to Hero DJ Guide & Terminology
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                8 numbered chapters from first Play button to club transitions, plus {DJ_GLOSSARY.length} plain-English DJ terms.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tutorial Guide"
            className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-2 rounded-xl sm:rounded-lg border border-[#262E42] text-slate-400 hover:text-white hover:border-slate-500 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-[#1E2432] bg-[#10141E] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center rounded-lg bg-[#0A0D13] border border-[#232A3B] p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('roadmap')}
              className={`min-h-[38px] sm:min-h-0 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'roadmap'
                  ? 'bg-[#1D2536] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              01–08 Zero-to-Hero Roadmap
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('glossary')}
              className={`min-h-[38px] sm:min-h-0 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'glossary'
                  ? 'bg-[#1D2536] text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              DJ Terminology ({DJ_GLOSSARY.length})
            </button>
          </div>

          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Progress: {completedModuleIds.length}/{CURRICULUM.length} chapters mastered
          </div>
        </div>

        {/* Body Content */}
        {activeTab === 'roadmap' ? (
          <div className="flex-1 overflow-y-auto divide-y divide-[#1D2332]">
            {CHAPTER_GUIDES.map((chapter, idx) => {
              const mod = CURRICULUM[idx];
              const isDone = completedModuleIds.includes(chapter.moduleId);
              const isCurrent = idx === currentModuleIndex;
              const isExpanded = expandedChapter === idx;
              const chapterTerms = chapter.termIds
                .map((id) => getTermById(id))
                .filter((t): t is NonNullable<typeof t> => Boolean(t));

              return (
                <article key={chapter.moduleId} className="bg-[#11151E]">
                  {/* Chapter Accordion Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedChapter(isExpanded ? -1 : idx)}
                    className="w-full px-4 sm:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#151A26] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <span
                        className={`font-mono text-base sm:text-lg font-bold tabular-nums shrink-0 mt-0.5 ${
                          isDone
                            ? 'text-emerald-400'
                            : isCurrent
                            ? 'text-sky-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {chapter.number}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                          <span className="font-medium text-slate-300">{chapter.tier}</span>
                          <span aria-hidden="true">·</span>
                          <span>{mod?.steps.length ?? 0} interactive steps</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-amber-400/90 tabular-nums">+{mod?.xpReward ?? 0} XP</span>
                          {isDone && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Completed
                              </span>
                            </>
                          )}
                          {!isDone && isCurrent && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-sky-400 font-medium">Active Lesson</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-0.5 font-display text-sm sm:text-base font-semibold text-slate-100">
                          {chapter.title}
                        </h3>
                        {!isExpanded && (
                          <p className="mt-1 text-xs text-slate-400 line-clamp-1">{chapter.whyItMatters}</p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-slate-400">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {/* Expanded Chapter Details */}
                  {isExpanded && (
                    <div className="px-4 sm:px-6 pb-5 pt-1 pl-11 sm:pl-14 space-y-4">
                      {/* Concept & Ear-Training Explanation */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                        <div>
                          <div className="font-semibold text-slate-200 mb-1">Why this skill matters</div>
                          <p className="text-slate-300">{chapter.whyItMatters}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-200 mb-1">What to listen for</div>
                          <p className="text-slate-300">{chapter.listenFor}</p>
                        </div>
                      </div>

                      {/* Numbered Action Steps */}
                      <div className="pt-3 border-t border-[#1E2432]">
                        <div className="text-xs font-semibold text-slate-200 mb-2">
                          Step-by-step walkthrough
                        </div>
                        <ol className="space-y-1.5">
                          {chapter.numberedChecklist.map((line, stepIdx) => (
                            <li key={stepIdx} className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                              <span className="font-mono text-sky-400 font-semibold tabular-nums shrink-0">
                                {stepIdx + 1}.
                              </span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      {/* Key Terminology Defined Right Inside the Chapter */}
                      <div className="pt-3 border-t border-[#1E2432]">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-semibold text-slate-200">
                            Key terms introduced in Chapter {chapter.number}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('glossary');
                              setSelectedCategory('All');
                              setSearchQuery('');
                            }}
                            className="text-[11px] font-medium text-sky-400 hover:text-sky-300 transition-colors cursor-pointer"
                          >
                            Browse full glossary →
                          </button>
                        </div>

                        <dl className="divide-y divide-[#1C2230] border-t border-b border-[#1C2230]">
                          {chapterTerms.map((term) => (
                            <div key={term.id} className="py-2.5 grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-1 sm:gap-3">
                              <dt className="text-xs font-semibold text-slate-100">
                                <span className="font-mono text-slate-500 mr-1.5">{term.number}.</span>
                                {term.term}
                              </dt>
                              <dd className="text-xs text-slate-300 leading-relaxed">
                                {term.shortDef}{' '}
                                <span className="text-slate-400">{term.inPractice}</span>
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>

                      {/* Direct Launch Action */}
                      <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-slate-400">
                          Ready to practice hands-on? The console loads tracks & checks your moves live.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onStartModule(idx);
                            onClose();
                          }}
                          className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl sm:rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Practice Chapter {chapter.number} Live</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Search & Category Filter Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-[#1E2432] bg-[#141925] space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search DJ terminology (e.g. BPM, Phase, Bass Swap, Camelot, Cue)..."
                  aria-label="Search DJ terminology"
                  className="w-full min-h-[42px] sm:min-h-[38px] pl-9 pr-8 rounded-lg bg-[#0A0D13] border border-[#262E42] text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-lg sm:rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-[#0D1017] border border-[#232A3B] text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Numbered Glossary List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#1C2230]">
              {filteredTerms.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No terms match “{searchQuery}”. Try clearing the search or choosing “All”.
                </div>
              ) : (
                filteredTerms.map((term) => {
                  const mod = CURRICULUM[term.relatedModuleIndex];
                  return (
                    <div
                      key={term.id}
                      className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-[#151A26] transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                          <span className="font-mono text-sky-400 font-semibold tabular-nums">{term.number}.</span>
                          <span className="font-medium text-slate-300">{term.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>Chapter {mod?.number || '01'}</span>
                        </div>
                        <h3 className="mt-0.5 font-display text-sm sm:text-[15px] font-semibold text-white">
                          {term.term}
                        </h3>
                        <p className="mt-1 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
                          {term.shortDef}
                        </p>
                        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                          <span className="text-slate-300 font-medium">In practice: </span>
                          {term.inPractice}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          <span className="text-slate-400 font-medium">On Deckcraft: </span>
                          {term.whereInApp}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onStartModule(term.relatedModuleIndex);
                          onClose();
                        }}
                        className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg sm:rounded-md border border-[#2C354A] bg-[#181E2C] text-xs font-semibold text-sky-300 hover:border-sky-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
                      >
                        Try in Lesson {mod?.number || '01'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
