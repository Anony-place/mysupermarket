import React, { useState } from 'react';
import { HUDState, WingId } from '../game/types';
import {
  Bike,
  Briefcase,
  Compass,
  Map as MapIcon,
  Package,
  Pause,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ManagementTab } from './ManagementModal';
import { StoreMiniMap } from './StoreMiniMap';

interface HUDProps {
  hud: HUDState;
  onOpenOfficeTab: (tab: ManagementTab) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onGoToWing: (wing: WingId) => void;
  onWarpNextExpansion: () => void;
  onSkipTutorial: () => void;
  onTriggerDash: () => void;
  onToggleScooter: () => void;
  onClaimRandomOffer: () => void;
  onDismissRandomOffer: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  hud,
  onOpenOfficeTab,
  onTogglePause,
  onToggleMute,
  onGoToWing,
  onWarpNextExpansion,
  onSkipTutorial,
  onTriggerDash,
  onToggleScooter,
  onClaimRandomOffer,
  onDismissRandomOffer,
}) => {
  const [mapOpen, setMapOpen] = useState(false);
  const isOnboarding = hud.isOnboardingMode;
  const stage = hud.storeStage;
  const unclaimedTotal = hud.unclaimedQuests + hud.unclaimedAchievements;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP BAR — Ultra-clean My Perfect Hotel / Pizza Ready layout (85%+ unobstructed 3D view) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left: Cash Plate + Store Stage/Star Progress + Compact Rush Hour Timer */}
          <div className="pointer-events-auto flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Primary Cash Counter */}
            <div
              data-testid="hud-cash"
              className="flex items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-white px-2.5 py-1.5 shadow-[0_3px_0_#0f172a] sm:gap-2 sm:px-3.5"
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-xs font-black text-white sm:h-7 sm:w-7 sm:text-sm">
                $
              </div>
              <span className="tabular-nums text-base font-black leading-none text-slate-900 sm:text-xl">
                {hud.cash.toLocaleString()}
              </span>
            </div>

            {/* Endless Store Stage & Star Rating Plate */}
            <button
              type="button"
              onClick={() => (!isOnboarding ? onOpenOfficeTab('plots') : onWarpNextExpansion())}
              aria-label="View Store Stage and Expansions"
              className="flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-2.5 py-1.5 text-left shadow-[0_3px_0_#0f172a] transition hover:bg-slate-50 active:translate-y-0.5 sm:px-3"
            >
              <div className="flex items-center gap-0.5 text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
                <span className="tabular-nums text-xs font-black text-slate-900 sm:text-sm">
                  {hud.starRating.toFixed(1)}
                </span>
              </div>
              <div className="h-5 w-px bg-slate-200" />
              <div className="min-w-[82px] sm:min-w-[106px]">
                <div className="flex items-center justify-between gap-1.5 text-[9px] font-black uppercase leading-none text-slate-900 sm:text-[10px]">
                  <span className="truncate">{stage.title}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {stage.currentCount}/{stage.nextTarget}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${stage.progressPct}%`,
                      backgroundColor: stage.accentHex,
                    }}
                  />
                </div>
              </div>
            </button>

            {/* Compact Rush Hour Timer (Post-Opening) */}
            {!isOnboarding && (
              <div
                data-testid="rush-hour-meter"
                className={`flex items-center gap-1.5 rounded-2xl border-2 border-slate-900 px-2.5 py-1.5 shadow-[0_3px_0_#0f172a] ${
                  hud.rushHourActiveSec > 0
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                    : 'bg-white text-slate-900'
                }`}
              >
                <Zap
                  className={`h-4 w-4 shrink-0 ${
                    hud.rushHourActiveSec > 0 ? 'fill-slate-950 text-slate-950' : 'text-amber-500'
                  }`}
                />
                <div className="min-w-[58px] sm:min-w-[74px]">
                  <div className="flex items-center justify-between gap-1 text-[9px] font-black uppercase leading-none sm:text-[10px]">
                    <span>{hud.rushHourActiveSec > 0 ? '2x RUSH' : 'RUSH'}</span>
                    <span className="tabular-nums">
                      {hud.rushHourActiveSec > 0
                        ? `${Math.ceil(hud.rushHourActiveSec)}s`
                        : `${hud.rushHourCooldownSec}s`}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        hud.rushHourActiveSec > 0
                          ? 'bg-slate-950'
                          : 'bg-gradient-to-r from-amber-400 to-orange-500'
                      }`}
                      style={{
                        width: `${
                          hud.rushHourActiveSec > 0
                            ? Math.max(
                                5,
                                Math.round(
                                  (hud.rushHourActiveSec / Math.max(1, hud.rushHourMaxSec)) * 100,
                                ),
                              )
                            : Math.max(
                                6,
                                Math.min(
                                  100,
                                  Math.round(
                                    ((45 - Math.min(45, hud.rushHourCooldownSec)) / 45) * 100,
                                  ),
                                ),
                              )
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Compact Market Pulse Chip (Post-Opening) */}
            {!isOnboarding && hud.activeMarketTrend && (
              <button
                type="button"
                data-testid="market-pulse-chip"
                onClick={() => onOpenOfficeTab('market')}
                disabled={hud.adBusy}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-white px-2 py-1.5 text-left shadow-[0_3px_0_#0f172a] transition hover:bg-teal-50 active:translate-y-0.5 sm:px-2.5"
              >
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-teal-600 sm:h-4 sm:w-4" />
                <div className="max-w-[106px] sm:max-w-[144px]">
                  <div className="truncate text-[9px] font-black leading-none text-slate-900 sm:text-[10px]">
                    {hud.activeMarketTrend.title}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[8px] font-extrabold text-teal-700 sm:text-[9px]">
                    <span>-{Math.round(hud.activeMarketTrend.wholesaleDiscountPct * 100)}% CRATES</span>
                    <span>·</span>
                    <span className="tabular-nums">{Math.ceil(hud.activeMarketTrend.remainingSec)}s</span>
                  </div>
                </div>
              </button>
            )}
          </div>

          {/* Top-Right: Minimal Controls (Store Menu, Optional Map Toggle, Audio, Pause) */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
            {!isOnboarding && (
              <>
                <button
                  type="button"
                  data-testid="open-store-btn"
                  disabled={hud.adBusy}
                  onClick={() => onOpenOfficeTab(unclaimedTotal > 0 ? 'market' : 'market')}
                  aria-label="Open Store Menu"
                  className="relative flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 bg-slate-900 px-3 text-xs font-black text-white shadow-[0_3px_0_#020617] transition hover:bg-slate-800 active:translate-y-0.5 disabled:opacity-60"
                >
                  <Briefcase className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">STORE</span>
                  {unclaimedTotal > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-md bg-amber-400 px-1 text-[10px] font-black text-slate-950">
                      {unclaimedTotal}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMapOpen((v) => !v)}
                  aria-label={mapOpen ? 'Hide Store Mini-Map' : 'Show Store Mini-Map'}
                  aria-expanded={mapOpen}
                  className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 ${
                    mapOpen
                      ? 'bg-teal-600 text-white'
                      : 'bg-white text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <MapIcon className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 active:translate-y-0.5"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pause game"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 active:translate-y-0.5"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* TRANSIENT TOP-CENTER STACK: Sleek banners directly under top bar without pushing into 3D floor */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.rushHourActiveSec > 0 && (
            <div
              data-testid="rush-hour-banner"
              className="pointer-events-auto flex w-full max-w-sm flex-col gap-1 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300 px-3 py-1.5 text-slate-950 shadow-[0_3px_0_#0f172a] sm:max-w-md sm:px-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Zap className="h-4 w-4 shrink-0 fill-slate-950 text-slate-950" />
                  <span className="truncate text-[11px] font-black uppercase tracking-wide sm:text-xs">
                    RUSH HOUR! 2x SPEED &amp; SHOPPER WAVE
                  </span>
                </div>
                <span className="shrink-0 tabular-nums rounded-lg bg-slate-950 px-2 py-0.5 text-[10px] font-black text-amber-300 sm:text-[11px]">
                  {Math.ceil(hud.rushHourActiveSec)}s
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-950/20">
                <div
                  className="h-full rounded-full bg-slate-950 transition-all"
                  style={{
                    width: `${Math.max(
                      4,
                      Math.round(
                        (hud.rushHourActiveSec / Math.max(1, hud.rushHourMaxSec)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.activeBooster && (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-900 bg-violet-600 px-3.5 py-1 text-white shadow-[0_3px_0_#0f172a]">
              <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="whitespace-nowrap text-[11px] font-black uppercase tracking-wide">
                {hud.activeBooster.label} · {Math.ceil(hud.activeBooster.remainingSec)}s
              </span>
            </div>
          )}

          {hud.tutorialTitle && (
            <div className="pointer-events-auto flex max-w-md items-center justify-between gap-2.5 rounded-2xl border-2 border-slate-900 bg-amber-300 px-3.5 py-1.5 text-slate-950 shadow-[0_3px_0_#0f172a]">
              <span className="text-[11px] font-black leading-snug sm:text-xs">{hud.tutorialTitle}</span>
              <button
                type="button"
                onClick={onSkipTutorial}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-slate-900 bg-white px-2 py-0.5 text-[10px] font-black text-slate-800 hover:bg-slate-100"
              >
                Skip
              </button>
            </div>
          )}

          {hud.notification &&
            !hud.tutorialTitle &&
            !(hud.rushHourActiveSec > 0 && hud.notification.title === 'RUSH HOUR!') && (
              <div className="rounded-2xl border-2 border-slate-900 bg-white px-4 py-1.5 text-center shadow-[0_3px_0_#0f172a]">
                <div className="text-xs font-black text-slate-900">{hud.notification.title}</div>
                <div className="text-[11px] font-bold text-slate-600">{hud.notification.detail}</div>
              </div>
            )}
        </div>
      </div>

      {/* INDEPENDENT RIGHT-EDGE OVERLAYS — Never push down the top-center Rush banner */}
      {!isOnboarding && (mapOpen || hud.activeRandomOffer) && (
        <div className="pointer-events-none fixed bottom-16 right-2.5 z-20 flex flex-col items-end gap-2 sm:bottom-auto sm:right-4 sm:top-16">
          {mapOpen && <StoreMiniMap miniMap={hud.miniMap} onGoToWing={onGoToWing} />}

          {hud.activeRandomOffer && (
            <div
              data-testid="random-offer-card"
              className="pointer-events-auto w-44 overflow-hidden rounded-2xl border-2 border-slate-900 bg-white shadow-[0_4px_0_#0f172a] sm:w-56"
            >
              <div
                className="flex items-center justify-between px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white sm:text-[10px]"
                style={{ backgroundColor: hud.activeRandomOffer.accentHex }}
              >
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  {hud.activeRandomOffer.badgeLabel} · {Math.ceil(hud.activeRandomOffer.remainingSec)}s
                </span>
                <button
                  type="button"
                  onClick={onDismissRandomOffer}
                  aria-label="Dismiss flash offer"
                  className="cursor-pointer rounded p-0.5 text-white/90 hover:bg-black/15"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <div className="p-2.5">
                <div className="text-xs font-black leading-tight text-slate-900">
                  {hud.activeRandomOffer.title}
                </div>
                <div className="mt-0.5 text-[10px] font-bold leading-snug text-slate-600">
                  {hud.activeRandomOffer.subtitle}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(
                        4,
                        Math.round(
                          (hud.activeRandomOffer.remainingSec /
                            Math.max(1, hud.activeRandomOffer.maxSec)) *
                            100,
                        ),
                      )}%`,
                      backgroundColor: hud.activeRandomOffer.accentHex,
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={onClaimRandomOffer}
                  disabled={hud.activeRandomOffer.cost > 0 && hud.cash < hud.activeRandomOffer.cost}
                  className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-400 px-2.5 py-1.5 text-[11px] font-black text-slate-950 shadow-[0_2px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                >
                  {hud.activeRandomOffer.cost > 0 ? (
                    <>
                      <span>UPGRADE · ${hud.activeRandomOffer.cost}</span>
                      {hud.activeRandomOffer.originalCost && (
                        <span className="text-[10px] font-bold line-through opacity-65">
                          ${hud.activeRandomOffer.originalCost}
                        </span>
                      )}
                    </>
                  ) : (
                    <span>CLAIM FREE!</span>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM BAR — Minimal Action Controls Only (Next Pad Beacon on left if affordable + Hands/Dash on right) */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom-Left: Subtle 1-tap Next Expansion Pointer ONLY when player can afford an expansion */}
        <div className="pointer-events-auto">
          {!isOnboarding && hud.nextExpansion && hud.nextExpansion.affordable && (
            <button
              type="button"
              onClick={onWarpNextExpansion}
              aria-label={`Jump to ready expansion ${hud.nextExpansion.label}`}
              className="flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-emerald-400 to-amber-300 px-3 py-2 text-xs font-black text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5"
            >
              <Compass className="h-4 w-4 shrink-0" />
              <span className="max-w-[155px] truncate sm:max-w-none">
                EXPAND: {hud.nextExpansion.label.replace(/^(EXPAND|BUILD):\s*/i, '')}
              </span>
            </button>
          )}
        </div>

        {/* Bottom-Right: Compact Hands Stack + Turbo Dash & Scooter */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {hud.scooterUnlocked && (
            <button
              type="button"
              onClick={onToggleScooter}
              disabled={hud.adBusy}
              aria-label="Toggle Electric Scooter"
              className={`flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 px-3 text-xs font-black shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 disabled:opacity-60 ${
                hud.ridingScooter ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-900'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{hud.ridingScooter ? 'SCOOTER' : 'RIDE'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTriggerDash}
            disabled={hud.dashStaminaPct < 35 || hud.adBusy}
            aria-label="Turbo Dash (Spacebar)"
            className={`flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 px-3 text-xs font-black shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 ${
              hud.isDashing
                ? 'bg-cyan-400 text-slate-950'
                : hud.dashStaminaPct >= 35
                  ? 'bg-sky-500 text-white hover:brightness-105'
                  : 'bg-slate-200 text-slate-500'
            }`}
          >
            <Zap className="h-4 w-4 shrink-0" />
            <span>DASH</span>
          </button>

          <div
            className={`flex h-11 items-center gap-1.5 rounded-2xl border-2 border-slate-900 px-3 shadow-[0_3px_0_#0f172a] ${
              hud.carryingTrashCount > 0 ? 'bg-emerald-50' : 'bg-white'
            }`}
          >
            {hud.carryingTrashCount > 0 ? (
              <Trash2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Package className="h-4 w-4 shrink-0 text-teal-600" />
            )}
            <span className="tabular-nums text-xs font-black text-slate-900">
              {hud.carryingTrashCount > 0 ? hud.carryingTrashCount : hud.carryingCount}/
              {hud.carryingCapacity}
            </span>
          </div>
        </div>
      </div>

      {/* Floating Virtual Joystick on Touch / Drag */}
      {hud.joystick.active && (
        <div
          className="pointer-events-none fixed z-30 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80 bg-slate-950/25 backdrop-blur-[2px]"
          style={{ left: hud.joystick.originX, top: hud.joystick.originY }}
        >
          <div
            className="absolute h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white/95 shadow-lg"
            style={{
              left: 56 + (hud.joystick.knobX - hud.joystick.originX),
              top: 56 + (hud.joystick.knobY - hud.joystick.originY),
            }}
          />
        </div>
      )}
    </div>
  );
};
