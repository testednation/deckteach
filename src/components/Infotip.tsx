import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { INFOTIPS } from '../data/infotips';
import { InfotipData } from '../types/dj';

interface InfotipContextValue {
  enabled: boolean;
  inspectAll: boolean;
  showTip: (tip: InfotipData, anchorEl: HTMLElement, pinned?: boolean) => void;
  hideTip: (id: string) => void;
  dismissAll: () => void;
}

const InfotipContext = createContext<InfotipContextValue>({
  enabled: true,
  inspectAll: false,
  showTip: () => {},
  hideTip: () => {},
  dismissAll: () => {}
});

interface ActiveTip {
  tip: InfotipData;
  rect: DOMRect;
  pinned: boolean;
}

export const InfotipProvider: React.FC<{
  enabled: boolean;
  inspectAll?: boolean;
  children: React.ReactNode;
}> = ({ enabled, inspectAll = false, children }) => {
  const [active, setActive] = useState<ActiveTip | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showTip = useCallback(
    (tip: InfotipData, anchorEl: HTMLElement, pinned = false) => {
      if (!enabled) return;
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      const rect = anchorEl.getBoundingClientRect();
      setActive({ tip, rect, pinned });
    },
    [enabled]
  );

  const hideTip = useCallback((id: string) => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setActive((prev) => (prev && prev.tip.id === id && !prev.pinned ? null : prev));
    }, 80);
  }, []);

  const dismissAll = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setActive(null);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setActive(null);
    }
  }, [enabled]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Compute desktop floating position
  let desktopStyle: React.CSSProperties | undefined;
  if (active && !isMobileViewport) {
    const tipWidth = 288;
    const tipEstHeight = 132;
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = active.rect.left + active.rect.width / 2 - tipWidth / 2;
    left = Math.max(margin, Math.min(vw - tipWidth - margin, left));

    const placeBelow = active.rect.top < tipEstHeight + 24;
    let top = placeBelow ? active.rect.bottom + 10 : active.rect.top - tipEstHeight - 10;
    top = Math.max(margin, Math.min(vh - tipEstHeight - margin, top));

    desktopStyle = {
      position: 'fixed',
      left: `${left}px`,
      top: `${top}px`,
      width: `${tipWidth}px`,
      zIndex: 80
    };
  }

  return (
    <InfotipContext.Provider value={{ enabled, inspectAll, showTip, hideTip, dismissAll }}>
      {children}
      {enabled &&
        active &&
        createPortal(
          isMobileViewport ? (
            /* Mobile docked infotip card right above the bottom tab bar */
            <div
              role="tooltip"
              className="fixed left-3 right-3 bottom-[68px] z-[80] rounded-2xl border border-[#2F374B] bg-[#0D1017]/95 p-3.5 shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#202635]">
                <div className="min-w-0">
                  <span className="font-display text-[13px] font-semibold text-slate-100 leading-tight block">
                    {active.tip.title}
                  </span>
                  {active.tip.shortcut && (
                    <span className="font-mono text-[10px] text-sky-300">{active.tip.shortcut}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={dismissAll}
                  aria-label="Dismiss tip"
                  className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{active.tip.summary}</p>
              <p className="mt-2 pt-1.5 border-t border-[#1D2230] text-[11px] leading-snug text-amber-300/90">
                <span className="font-semibold text-amber-400">Pro tip: </span>
                {active.tip.proTip}
              </p>
            </div>
          ) : (
            desktopStyle && (
              <div
                role="tooltip"
                style={desktopStyle}
                className="pointer-events-none rounded-lg border border-[#2F374B] bg-[#0D1017]/95 p-3 shadow-2xl backdrop-blur-md transition-opacity duration-150"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#202635]">
                  <span className="font-display text-[13px] font-semibold text-slate-100 leading-tight">
                    {active.tip.title}
                  </span>
                  {active.tip.shortcut && (
                    <kbd className="font-mono text-[10px] font-medium text-sky-300 bg-[#181E2B] border border-[#2B3448] px-1.5 py-0.5 rounded shrink-0">
                      {active.tip.shortcut}
                    </kbd>
                  )}
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-slate-300">
                  {active.tip.summary}
                </p>
                <p className="mt-2 pt-1.5 border-t border-[#1D2230] text-[11px] leading-snug text-amber-300/90">
                  <span className="font-semibold text-amber-400">Pro tip: </span>
                  {active.tip.proTip}
                </p>
              </div>
            )
          ),
          document.body
        )}
    </InfotipContext.Provider>
  );
};

interface InfotipTargetProps {
  tipId: string;
  className?: string;
  children: React.ReactNode;
}

export const InfotipTarget: React.FC<InfotipTargetProps> = ({ tipId, className = '', children }) => {
  const { enabled, inspectAll, showTip, hideTip } = useContext(InfotipContext);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tip = INFOTIPS[tipId];

  const handleMouseEnter = () => {
    // Only trigger hover tips on devices that actually support hover
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    if (enabled && tip && wrapRef.current) {
      showTip(tip, wrapRef.current, false);
    }
  };

  const handleMouseLeave = () => {
    if (tip) hideTip(tip.id);
  };

  const handleTouchInspect = () => {
    // On mobile/touch devices, tapping a control while Learn/Inspect mode is active shows its docked guide card
    if (enabled && inspectAll && tip && wrapRef.current) {
      showTip(tip, wrapRef.current, true);
    }
  };

  return (
    <div
      ref={wrapRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClickCapture={handleTouchInspect}
      className={`relative ${inspectAll && enabled && tip ? 'ring-1 ring-sky-400/40 rounded-md' : ''} ${className}`}
    >
      {children}
      {inspectAll && enabled && tip?.shortcut && (
        <span className="pointer-events-none absolute -top-2 -right-1 z-20 rounded bg-[#0E131D] border border-sky-400/50 px-1 py-0.2 font-mono text-[9px] text-sky-300 shadow-sm whitespace-nowrap hidden sm:inline">
          {tip.shortcut.split('·')[0].trim()}
        </span>
      )}
    </div>
  );
};
