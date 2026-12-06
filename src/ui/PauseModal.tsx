import React, { useState } from 'react';
import { Music, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HUDState } from '../game/types';

interface PauseModalProps {
  hud: HUDState;
  onResume: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onReset: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onToggleMute,
  onToggleMusic,
  onReset,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <h2 className="text-center text-2xl font-black tracking-tight text-slate-900">
          MEGA PLAZA PAUSED
        </h2>
        <p className="mt-1 text-center text-xs font-bold text-slate-500">
          {hud.starRating.toFixed(1)}★ · {hud.storeStage.title} · ${hud.cash.toLocaleString()}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3.5 text-sm font-black text-white shadow-lg transition hover:bg-teal-700"
          >
            <Play className="h-4 w-4 fill-current" />
            RESUME STORE
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
            >
              {hud.muted ? (
                <VolumeX className="h-4 w-4 text-rose-600" />
              ) : (
                <Volume2 className="h-4 w-4 text-teal-600" />
              )}
              {hud.muted ? 'SFX Off' : 'SFX On'}
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
            >
              <Music className={`h-4 w-4 ${hud.musicEnabled ? 'text-teal-600' : 'text-slate-400'}`} />
              {hud.musicEnabled ? 'Music On' : 'Music Off'}
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-2 flex cursor-pointer items-center justify-center gap-1.5 py-2 text-xs font-extrabold text-rose-600 hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Mega-Plaza Save
            </button>
          ) : (
            <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-center">
              <p className="text-xs font-extrabold text-rose-800">Start a fresh Mega-Plaza?</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 cursor-pointer rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onReset();
                  }}
                  className="flex-1 cursor-pointer rounded-lg bg-rose-600 py-1.5 text-xs font-extrabold text-white hover:bg-rose-700"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
