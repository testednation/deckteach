import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  unit?: string;
  accentColor: string;
  size?: number;
  disabled?: boolean;
  killed?: boolean;
  highlighted?: boolean;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  unit = 'dB',
  accentColor,
  size = 48,
  disabled = false,
  killed = false,
  highlighted = false,
  formatValue,
  onChange
}) => {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startValRef = useRef(value);

  const clamped = Math.max(min, Math.min(max, value));
  const norm = (clamped - min) / (max - min);
  // Sweep from -135 deg to +135 deg
  const angleDeg = -135 + norm * 270;
  const zeroNorm = (defaultValue - min) / (max - min);
  const zeroAngleDeg = -135 + zeroNorm * 270;

  const lastTapRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      onChange(defaultValue);
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled) return;
    const dy = startYRef.current - e.clientY;
    const sensitivity = e.shiftKey ? 280 : 120;
    const delta = (dy / sensitivity) * (max - min);
    let next = Math.max(min, Math.min(max, startValRef.current + delta));
    // Soft center magnetic detent near defaultValue
    if (Math.abs(next - defaultValue) < (max - min) * 0.025) {
      next = defaultValue;
    }
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const step = (max - min) * 0.04;
    const next = Math.max(min, Math.min(max, value + (e.deltaY < 0 ? step : -step)));
    onChange(next);
  };

  const handleDoubleClick = () => {
    if (!disabled) onChange(defaultValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const step = (max - min) * 0.05;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(max, value + step));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(min, value - step));
    } else if (e.key === '0' || e.key === 'Home') {
      e.preventDefault();
      onChange(defaultValue);
    }
  };

  // Arc math for SVG ring
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;
  const polarToCartesian = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad)
    };
  };

  const describeArc = (startDeg: number, endDeg: number) => {
    const s = Math.min(startDeg, endDeg);
    const e = Math.max(startDeg, endDeg);
    if (Math.abs(e - s) < 1) return '';
    const start = polarToCartesian(e);
    const end = polarToCartesian(s);
    const largeArc = e - s <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
  };

  const displayVal = killed
    ? 'KILL'
    : formatValue
    ? formatValue(clamped)
    : `${clamped > 0.4 ? '+' : ''}${clamped.toFixed(0)} ${unit}`;

  return (
    <div className={`flex flex-col items-center gap-1 select-none ${highlighted ? 'tutorial-highlight p-1' : 'p-1'}`}>
      <span className="text-[10px] font-medium tracking-wide text-slate-400 leading-none">
        {label}
      </span>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(clamped * 10) / 10}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
        style={{ width: Math.max(44, size), height: Math.max(44, size) }}
        className={`relative flex items-center justify-center rounded-full cursor-ns-resize touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
          killed ? 'opacity-50' : ''
        }`}
      >
        <svg width={size} height={size} className="absolute inset-0 overflow-visible">
          {/* Background track arc */}
          <path
            d={describeArc(-135, 135)}
            fill="none"
            stroke="#1F2534"
            strokeWidth={3}
            strokeLinecap="round"
          />
          {/* Active value arc from default detent to current angle */}
          {!killed && Math.abs(angleDeg - zeroAngleDeg) > 1.5 && (
            <path
              d={describeArc(zeroAngleDeg, angleDeg)}
              fill="none"
              stroke={accentColor}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Knurled metallic rotary cap */}
        <div
          style={{
            width: size - 14,
            height: size - 14,
            transform: `rotate(${angleDeg}deg)`
          }}
          className={`relative rounded-full bg-gradient-to-b from-[#2A3142] to-[#131722] border shadow-[0_3px_8px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)] transition-colors duration-100 ${
            dragging ? 'border-slate-300' : 'border-[#394256]'
          }`}
        >
          {/* Indicator notch */}
          <div
            style={{ backgroundColor: killed ? '#EF4444' : accentColor }}
            className="absolute top-1 left-1/2 -translate-x-1/2 w-[3px] h-[9px] rounded-full shadow-sm"
          />
        </div>
      </div>
      <span
        className={`font-mono text-[10px] leading-none tabular-nums ${
          killed
            ? 'text-red-400 font-semibold'
            : Math.abs(clamped - defaultValue) < 0.3
            ? 'text-slate-500'
            : 'text-slate-200'
        }`}
      >
        {displayVal}
      </span>
    </div>
  );
};
