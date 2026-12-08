import React, { useState } from 'react';
import { HUDState } from '../game/types';
import { Globe, Play, Sparkles, Star } from 'lucide-react';
import heroBannerImg from '../assets/images/super_mart_hero_art_1796457740295.jpg';

interface TitleScreenProps {
  hud: HUDState;
  onPlay: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ hud, onPlay }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const hasProgress =
    hud.customersServed > 0 || hud.driveThruServed > 0 || hud.unlockedCount > 0;

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/35 p-3 sm:p-6">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[0_10px_0_#0f172a]">
        {/* Studio Key-Art Hero Banner */}
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b-[3px] border-slate-900 bg-gradient-to-br from-sky-400 via-teal-500 to-amber-400">
          {!imgFailed ? (
            <img
              src={heroBannerImg}
              alt="MY SUPER MART Stylized 3D Hypermarket"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-600 via-emerald-500 to-amber-400 text-white">
              <Sparkles className="h-12 w-12" />
            </div>
          )}

          {/* Crisp gradient scrim strictly for title legibility */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />

          <div className="absolute inset-x-0 bottom-3 px-5 text-center">
            <h1
              className="text-4xl font-bold tracking-tight text-white drop-shadow-[0_3px_0_#0f172a] sm:text-5xl"
              style={{ fontFamily: "'Fredoka', sans-serif" }}
            >
              MY SUPER MART
            </h1>
          </div>
        </div>

        {/* Clean Action Panel */}
        <div className="bg-amber-50/40 px-5 py-4 text-center sm:px-6 sm:py-5">
          {/* Compact Stage, World & Star Progress */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-extrabold text-slate-700">
            <span className="inline-flex items-center gap-1">
              <Globe className="h-3.5 w-3.5 text-teal-600" />
              {hud.activeWorldName}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              {hud.starRating.toFixed(1)}★ · {hud.storeStage.title}
            </span>
            <span className="text-teal-700">
              {hud.unlockedCount}/{hud.totalUnlockableCount} Built
            </span>
          </div>

          <button
            onClick={onPlay}
            className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl border-[3px] border-slate-900 bg-gradient-to-b from-emerald-400 to-teal-600 px-6 py-3.5 text-lg font-black tracking-wide text-white shadow-[0_5px_0_#0f172a] transition hover:brightness-105 active:translate-y-1 active:shadow-[0_1px_0_#0f172a]"
            style={{ fontFamily: "'Fredoka', sans-serif" }}
          >
            <Play className="h-5 w-5 fill-current" />
            {hasProgress ? `CONTINUE · STAGE ${hud.storeStage.stageNumber}` : 'START FROM ZERO'}
          </button>

          <p className="mt-3 text-[11px] font-bold text-slate-600">
            Master live Market Trends, dynamic pricing for Deal Hunters &amp; VIPs, Quality Inspections, and 7-Plot Mega-Mall expansion · WASD / Arrows or Drag
          </p>
        </div>
      </div>
    </div>
  );
};
