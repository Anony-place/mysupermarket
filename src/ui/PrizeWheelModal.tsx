import React, { useEffect, useRef, useState } from 'react';
import { PrizeWheelSlice } from '../game/types';
import { PRIZE_WHEEL_SLICES } from '../systems/marketEconomy';
import { Sparkles, X } from 'lucide-react';

interface PrizeWheelModalProps {
  ready: boolean;
  cooldownSec: number;
  worldMultiplier: number;
  onSpin: () => PrizeWheelSlice | null;
  onClose: () => void;
}

const SLICE_DEG = 360 / PRIZE_WHEEL_SLICES.length;

function describeSlicePath(index: number, radius: number): string {
  const startAngle = ((index * SLICE_DEG - 90) * Math.PI) / 180;
  const endAngle = (((index + 1) * SLICE_DEG - 90) * Math.PI) / 180;
  const x1 = radius + radius * Math.cos(startAngle);
  const y1 = radius + radius * Math.sin(startAngle);
  const x2 = radius + radius * Math.cos(endAngle);
  const y2 = radius + radius * Math.sin(endAngle);
  return `M ${radius} ${radius} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;
}

export const PrizeWheelModal: React.FC<PrizeWheelModalProps> = ({
  ready,
  cooldownSec,
  worldMultiplier,
  onSpin,
  onClose,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [wonSlice, setWonSlice] = useState<PrizeWheelSlice | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleSpinClick = () => {
    if (spinning || !ready) return;
    const result = onSpin();
    if (!result) return;

    const idx = Math.max(
      0,
      PRIZE_WHEEL_SLICES.findIndex((s) => s.id === result.id),
    );
    const sliceCenterAngle = idx * SLICE_DEG + SLICE_DEG / 2;
    const targetRotation = rotationDeg + 360 * 5 + (360 - sliceCenterAngle - (rotationDeg % 360));

    setSpinning(true);
    setWonSlice(null);
    setRotationDeg(targetRotation);

    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setWonSlice(result);
    }, 2150);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[0_10px_0_#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-900 bg-amber-400 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-slate-950" />
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-950">
                MEGA-MALL BONUS EVENT
              </div>
              <h2 className="text-lg font-black leading-tight text-slate-950">
                LUCKY PRIZE WHEEL
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={spinning}
            onClick={onClose}
            aria-label="Close Prize Wheel"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_2px_0_#0f172a] transition hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Wheel Arena */}
        <div className="flex flex-col items-center px-5 py-6">
          <div className="relative flex items-center justify-center">
            {/* Top Pointer */}
            <div className="absolute -top-3.5 left-1/2 z-20 -translate-x-1/2">
              <svg width="28" height="26" viewBox="0 0 28 26" aria-hidden="true">
                <path
                  d="M14 24 L2 3 L26 3 Z"
                  fill="#ef4444"
                  stroke="#0f172a"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Spinning Wheel SVG */}
            <div
              className="relative h-64 w-64 rounded-full border-[6px] border-slate-900 bg-amber-300 shadow-[0_6px_0_#0f172a]"
              style={{
                transform: `rotate(${rotationDeg}deg)`,
                transition: spinning ? 'transform 2.1s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
              }}
            >
              <svg viewBox="0 0 240 240" className="h-full w-full">
                {PRIZE_WHEEL_SLICES.map((slice, i) => {
                  const midAngle = i * SLICE_DEG + SLICE_DEG / 2 - 90;
                  const rad = (midAngle * Math.PI) / 180;
                  const tx = 120 + 74 * Math.cos(rad);
                  const ty = 120 + 74 * Math.sin(rad);
                  const displayLabel =
                    slice.kind === 'cash'
                      ? `$${Math.round(slice.amount * worldMultiplier)}`
                      : slice.label.split(' ')[0];
                  return (
                    <g key={slice.id}>
                      <path
                        d={describeSlicePath(i, 120)}
                        fill={slice.colorHex}
                        stroke="#0f172a"
                        strokeWidth="2.5"
                      />
                      <text
                        x={tx}
                        y={ty}
                        fill="#ffffff"
                        fontSize="13"
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midAngle + 90}, ${tx}, ${ty})`}
                      >
                        {displayLabel}
                      </text>
                    </g>
                  );
                })}
                <circle
                  cx="120"
                  cy="120"
                  r="24"
                  fill="#fbbf24"
                  stroke="#0f172a"
                  strokeWidth="4"
                />
                <text
                  x="120"
                  y="121"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  WIN!
                </text>
              </svg>
            </div>
          </div>

          {/* Result or Spin CTA */}
          {wonSlice ? (
            <div className="mt-5 w-full rounded-2xl border-2 border-slate-900 bg-emerald-50 p-3.5 text-center">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                JACKPOT REWARD CLAIMED!
              </div>
              <div className="mt-0.5 text-xl font-black text-slate-950">
                {wonSlice.kind === 'cash'
                  ? `+$${Math.round(wonSlice.amount * worldMultiplier)} CASH BONUS!`
                  : wonSlice.label}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-500 py-2.5 text-sm font-black uppercase tracking-wider text-white shadow-[0_3px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5"
              >
                KEEP BUILDING MALL
              </button>
            </div>
          ) : (
            <div className="mt-5 w-full text-center">
              <button
                type="button"
                disabled={spinning || !ready}
                onClick={handleSpinClick}
                className="w-full cursor-pointer rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-base font-black uppercase tracking-wider text-slate-950 shadow-[0_4px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {spinning
                  ? 'SPINNING WHEEL...'
                  : ready
                    ? 'SPIN FREE WHEEL NOW!'
                    : `RECHARGING IN ${cooldownSec}s`}
              </button>
              <p className="mt-2 text-xs font-bold text-slate-600">
                Win Cash Jackpots, Instant 2x Hyper-Fever, Full Restocks, or VIP Limo Waves!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
