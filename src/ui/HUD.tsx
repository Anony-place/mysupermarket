import React from 'react';
import { HUDState, WingId } from '../game/types';
import { getPerkDef, PET_DEFS } from '../systems/commercialContent';
import {
  AlertTriangle,
  Bike,
  Briefcase,
  Car,
  Compass,
  Cpu,
  Crown,
  Dices,
  Flame,
  Gift,
  Globe,
  Layers,
  Package,
  Palette,
  Pause,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Star,
  Store,
  Timer,
  Trees,
  TrendingUp,
  Truck,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Warehouse,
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
  onClaimQuest: (questId: string) => void;
  onOpenPrizeWheel: () => void;
  onTriggerDash: () => void;
  onToggleScooter: () => void;
}

const WING_BUTTONS: { id: WingId; label: string; icon: React.ReactNode }[] = [
  { id: 'hall', label: 'Hall', icon: <Store className="h-3.5 w-3.5" /> },
  { id: 'coldstorage', label: 'Cold', icon: <Snowflake className="h-3.5 w-3.5" /> },
  { id: 'bakery', label: 'Bakery', icon: <Flame className="h-3.5 w-3.5" /> },
  { id: 'foodcourt', label: 'Food', icon: <UtensilsCrossed className="h-3.5 w-3.5" /> },
  { id: 'galleria', label: 'VIP', icon: <Crown className="h-3.5 w-3.5" /> },
  { id: 'electronics', label: 'Tech', icon: <Cpu className="h-3.5 w-3.5" /> },
  { id: 'garden', label: 'Garden', icon: <Trees className="h-3.5 w-3.5" /> },
  { id: 'drivethru', label: 'Drive', icon: <Car className="h-3.5 w-3.5" /> },
  { id: 'plaza', label: 'Cafe', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'warehouse', label: 'Stock', icon: <Warehouse className="h-3.5 w-3.5" /> },
];

export const HUD: React.FC<HUDProps> = ({
  hud,
  onOpenOfficeTab,
  onTogglePause,
  onToggleMute,
  onGoToWing,
  onWarpNextExpansion,
  onSkipTutorial,
  onClaimQuest,
  onOpenPrizeWheel,
  onTriggerDash,
  onToggleScooter,
}) => {
  const xpPct = Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const criticalAlert = hud.inventoryAlerts.find(
    (a) => a.kind === 'shelf_empty' || a.kind === 'warehouse_empty',
  );
  const readyQuest = hud.dailyQuests.find((q) => !q.claimed && q.current >= q.target);
  const activeQuest = hud.dailyQuests.find((q) => !q.claimed);
  const totalUnclaimed = hud.unclaimedAchievements + hud.unclaimedQuests;
  const activePet = PET_DEFS.find((p) => p.id === hud.equippedPet);
  const activePerk = getPerkDef(hud.activeDailyPerk);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Left: Cash, Day Bar, Level/World & Unboxed Telemetry */}
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Primary Cash & Day Progress Plate */}
            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-white px-2 py-1.5 shadow-[0_3px_0_#0f172a] sm:gap-2 sm:px-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-xs font-black text-white shadow-inner sm:h-8 sm:w-8 sm:text-base">
                $
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black leading-none text-slate-900 sm:text-lg">
                  ${hud.cash.toLocaleString()}
                </div>
                <div
                  className={`mt-0.5 flex items-center gap-1 whitespace-nowrap text-[9px] font-extrabold leading-none sm:text-[11px] ${
                    hud.dailyNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  <TrendingUp className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                  <span>
                    Day {hud.dayNumber} · {hud.dailyNetProfit >= 0 ? '+' : '-'}$
                    {Math.abs(hud.dailyNetProfit)}
                  </span>
                </div>
                <div className="mt-1 h-1 w-16 overflow-hidden rounded-full bg-slate-200 sm:w-24">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all"
                    style={{ width: `${hud.dayProgressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Level, Stars & Active World Multiplier */}
            <div className="hidden items-center gap-2.5 rounded-2xl border-2 border-slate-900 bg-white px-3 py-1.5 shadow-[0_3px_0_#0f172a] md:flex">
              <div className="flex items-center gap-1 text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
                <span className="text-sm font-black text-slate-900">{hud.starRating.toFixed(1)}</span>
              </div>
              <div className="h-5 w-px bg-slate-200" />
              <div className="min-w-[68px]">
                <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-700">
                  <span>LVL {hud.level}</span>
                  <span className="text-teal-700">{hud.activeWorldMultiplier}x</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Live Hyper-Fever 2x Meter */}
            <div
              className={`flex items-center gap-1.5 rounded-2xl border-2 border-slate-900 px-2.5 py-1.5 shadow-[0_3px_0_#0f172a] ${
                hud.feverActiveSec > 0 ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-900'
              }`}
            >
              <Flame
                className={`h-4 w-4 shrink-0 ${
                  hud.feverActiveSec > 0 ? 'fill-red-600 text-red-600' : 'text-orange-500'
                }`}
              />
              <div className="min-w-[66px] sm:min-w-[82px]">
                <div className="flex items-center justify-between text-[9px] font-black uppercase leading-none sm:text-[10px]">
                  <span>{hud.feverActiveSec > 0 ? 'FEVER 2x!' : 'FEVER'}</span>
                  <span>
                    {hud.feverActiveSec > 0
                      ? `${Math.ceil(hud.feverActiveSec)}s`
                      : `${hud.feverPct}%`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      hud.feverActiveSec > 0
                        ? 'bg-red-600'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500'
                    }`}
                    style={{ width: `${hud.feverActiveSec > 0 ? 100 : hud.feverPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 1-Tap Store Expansion Blueprint & Next-Expand Warp Beacon */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenOfficeTab('plots')}
              aria-label="Open Store Expansion Blueprint"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-slate-900 px-2.5 py-0.5 text-[10px] font-black text-white shadow-[0_2px_0_#020617] transition hover:bg-slate-800 active:translate-y-0.5"
            >
              <Layers className="h-3 w-3 text-amber-400" />
              <span className="text-amber-400">EXPAND</span>
              <span className="text-teal-300">
                {hud.expandedWingCount}/{hud.totalExpandableWings} PLOTS
              </span>
              <span className="hidden text-slate-400 sm:inline">·</span>
              <span className="hidden sm:inline">
                {hud.unlockedCount}/{hud.totalUnlockableCount}
              </span>
            </button>

            {hud.nextExpansion && (
              <button
                type="button"
                onClick={onWarpNextExpansion}
                aria-label={`Jump to next expansion ${hud.nextExpansion.label}`}
                className={`inline-flex max-w-[240px] cursor-pointer items-center gap-1.5 rounded-xl border-2 border-slate-900 px-2.5 py-0.5 text-[10px] font-black shadow-[0_2px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5 sm:max-w-none ${
                  hud.nextExpansion.affordable
                    ? 'bg-gradient-to-r from-emerald-400 to-amber-300 text-slate-950'
                    : 'bg-white text-slate-800'
                }`}
              >
                <Compass className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {hud.nextExpansion.affordable ? 'EXPAND:' : 'NEXT:'}{' '}
                  {hud.nextExpansion.label.replace(/^EXPAND:\s*/i, '')}
                </span>
                <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 text-[9px] text-amber-300">
                  ${hud.nextExpansion.remainingCost}
                </span>
              </button>
            )}
          </div>

          {/* Unboxed Clean Telemetry Line */}
          <div className="px-1 text-[10px] font-extrabold leading-tight text-slate-900 drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)] sm:text-xs">
            {hud.activeCustomers}/{hud.maxCustomerCapacity} Shoppers · {hud.driveThruQueueCount} Cars ·{' '}
            {hud.satisfaction}% Happy
            {activePet ? ` · Pet: ${activePet.name}` : ''}
            {activePerk ? ` · ${activePerk.title}` : ''}
            {hud.comboCount >= 2 ? ` · x${hud.comboCount} Combo!` : ''}
          </div>
        </div>

        {/* Center: Guided Tutorial Banner OR Active Live Event / Shoplifter / Delivery Rush */}
        <div className="pointer-events-auto hidden max-w-md flex-col items-center gap-1.5 lg:flex">
          {hud.activeThiefAlert && (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-900 bg-red-600 px-4 py-2 text-white shadow-[0_3px_0_#0f172a]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap text-xs font-black uppercase tracking-wide">
                SHOPLIFTER! TACKLE BANDIT FOR BOUNTY!
              </span>
            </div>
          )}

          {!hud.activeThiefAlert && hud.deliveryRushActive && hud.activeEvent?.type === 'delivery_rush' && (
            <button
              onClick={() => onGoToWing('warehouse')}
              className="flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-slate-900 bg-amber-400 px-4 py-1.5 text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:brightness-105"
            >
              <Truck className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap text-xs font-black uppercase tracking-wide">
                DELIVERY RUSH! TAP TO WARP WAREHOUSE · {Math.ceil(hud.activeEvent.remainingSec)}s
              </span>
            </button>
          )}

          {hud.activeBooster && (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-900 bg-violet-600 px-4 py-1.5 text-white shadow-[0_3px_0_#0f172a]">
              <Zap className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="whitespace-nowrap text-xs font-black uppercase tracking-wide">
                {hud.activeBooster.label} · {Math.ceil(hud.activeBooster.remainingSec)}s
              </span>
            </div>
          )}

          {hud.activeChallenge && (
            <div className="flex items-center gap-2.5 rounded-2xl border-2 border-slate-900 bg-rose-600 px-4 py-1.5 text-white shadow-[0_3px_0_#0f172a]">
              <Timer className="h-4 w-4 shrink-0 text-amber-300" />
              <div className="text-left">
                <div className="flex items-center gap-2 text-[11px] font-black uppercase leading-tight">
                  <span>{hud.activeChallenge.title}</span>
                  <span className="rounded bg-slate-950/35 px-1.5 py-0.5 text-amber-300">
                    {hud.activeChallenge.current}/{hud.activeChallenge.target}
                  </span>
                  <span className="text-amber-200">{Math.ceil(hud.activeChallenge.remainingSec)}s</span>
                </div>
                <div className="text-[10px] font-bold text-rose-100">
                  {hud.activeChallenge.subtitle} · Reward +${hud.activeChallenge.rewardCash}
                </div>
              </div>
            </div>
          )}

          {!hud.activeThiefAlert && hud.activeEvent && hud.activeEvent.type !== 'delivery_rush' && (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-900 bg-slate-900 px-4 py-1.5 text-white shadow-[0_3px_0_#0f172a]">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="whitespace-nowrap text-xs font-black uppercase tracking-wide text-amber-300">
                {hud.activeEvent.title}
              </span>
              <span className="text-xs font-bold text-slate-200">
                {Math.ceil(hud.activeEvent.remainingSec)}s
              </span>
            </div>
          )}

          {hud.tutorialTitle && !hud.activeThiefAlert && !hud.deliveryRushActive && (
            <div className="flex items-center gap-2.5 rounded-2xl border-2 border-slate-900 bg-amber-300 px-3.5 py-2 text-slate-950 shadow-[0_3px_0_#0f172a]">
              <span className="text-xs font-black leading-snug">{hud.tutorialTitle}</span>
              <button
                onClick={onSkipTutorial}
                className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-slate-900 bg-white px-2 py-0.5 text-[10px] font-black text-slate-800 hover:bg-slate-100"
              >
                Skip
              </button>
            </div>
          )}

          {hud.notification && (
            <div className="rounded-2xl border-2 border-slate-900 bg-white px-4 py-1.5 text-center shadow-[0_3px_0_#0f172a]">
              <div className="text-xs font-black text-slate-900">{hud.notification.title}</div>
              <div className="text-[11px] font-bold text-slate-600">{hud.notification.detail}</div>
            </div>
          )}
        </div>

        {/* Right: Worlds, Style, Office, Audio, Pause + Live Store Mini-Map */}
        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              onClick={() => onOpenOfficeTab('worlds')}
              aria-label="Open Worlds Map"
              className="flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 bg-sky-500 text-xs font-black text-white shadow-[0_3px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5 sm:h-10 sm:w-auto sm:px-3"
            >
              <Globe className="h-4 w-4" />
              <span className="hidden sm:inline">WORLDS</span>
            </button>

            <button
              onClick={() => onOpenOfficeTab('style')}
              aria-label="Open Manager Style and Pets"
              className="flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 bg-fuchsia-600 text-xs font-black text-white shadow-[0_3px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5 sm:h-10 sm:w-auto sm:px-3"
            >
              <Palette className="h-4 w-4" />
              <span className="hidden sm:inline">STYLE</span>
            </button>

            <button
              onClick={() => onOpenOfficeTab(totalUnclaimed > 0 ? 'analytics' : 'inventory')}
              aria-label="Open Store Office"
              className="relative flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 bg-slate-900 text-xs font-black text-white shadow-[0_3px_0_#020617] transition hover:bg-slate-800 active:translate-y-0.5 sm:h-10 sm:w-auto sm:px-3.5"
            >
              <Briefcase className="h-4 w-4 text-amber-400" />
              <span className="hidden sm:inline">OFFICE</span>
              {totalUnclaimed > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-md border border-slate-900 bg-amber-400 px-1 text-[9px] font-black text-slate-950 sm:static sm:h-5 sm:min-w-[20px] sm:rounded-lg sm:border-0 sm:text-[10px]">
                  {totalUnclaimed}
                </span>
              )}
            </button>

            <button
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 sm:h-10 sm:w-10"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              onClick={onTogglePause}
              aria-label="Pause game"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 sm:h-10 sm:w-10"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          <StoreMiniMap miniMap={hud.miniMap} onGoToWing={onGoToWing} />
        </div>
      </div>

      {/* BOTTOM BAR: Daily Quest Chest + 5-Wing Fast Warp + Carry Indicator */}
      <div className="flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-end">
        {/* Bottom-Left: Ready Quest Chest Claim OR Active Quest + Stock Alert */}
        <div className="pointer-events-auto flex max-w-xs flex-col gap-1.5">
          {criticalAlert && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-200 px-3 py-1 text-[11px] font-black text-slate-950 shadow-[0_2px_0_#0f172a]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-800" />
              <span className="truncate">
                {criticalAlert.deptName}:{' '}
                {criticalAlert.kind === 'warehouse_empty'
                  ? 'Order crate in Office!'
                  : 'Restock shelf!'}
              </span>
            </div>
          )}

          {readyQuest ? (
            <button
              onClick={() => onClaimQuest(readyQuest.id)}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-amber-400 to-yellow-300 px-3.5 py-2 text-left text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:brightness-105 active:translate-y-0.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-950">
                  <Gift className="h-3.5 w-3.5" /> QUEST CHEST READY!
                </div>
                <div className="truncate text-xs font-black">{readyQuest.title}</div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-xl border-2 border-slate-900 bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-white">
                +${readyQuest.rewardCash}
              </span>
            </button>
          ) : activeQuest ? (
            <button
              onClick={() => onOpenOfficeTab('analytics')}
              className="cursor-pointer rounded-2xl border-2 border-slate-900 bg-white px-3.5 py-2 text-left shadow-[0_3px_0_#0f172a] transition hover:bg-slate-50"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-teal-700">
                <span>Daily Quest · +${activeQuest.rewardCash}</span>
                <span className="text-slate-600">
                  {activeQuest.current}/{activeQuest.target}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs font-extrabold text-slate-900">
                {activeQuest.title}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((activeQuest.current / Math.max(1, activeQuest.target)) * 100))}%`,
                  }}
                />
              </div>
            </button>
          ) : null}
        </div>

        {/* Bottom-Center: 8-Wing Quick Warp Bar */}
        <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border-2 border-slate-900 bg-white p-1 shadow-[0_3px_0_#0f172a] sm:justify-center sm:gap-1 sm:p-1.5">
          {WING_BUTTONS.map((w) => {
            const isLocked =
              (w.id === 'bakery' && !hud.miniMap.expandedWings.bakery) ||
              (w.id === 'coldstorage' && !hud.miniMap.expandedWings.coldstorage) ||
              (w.id === 'foodcourt' && !hud.miniMap.expandedWings.foodcourt) ||
              (w.id === 'galleria' && !hud.miniMap.expandedWings.galleria) ||
              (w.id === 'electronics' && !hud.miniMap.expandedWings.electronics) ||
              (w.id === 'garden' && !hud.miniMap.expandedWings.garden) ||
              (w.id === 'plaza' && !hud.miniMap.expandedWings.cafe);
            return (
              <button
                key={w.id}
                onClick={() => onGoToWing(w.id)}
                className={`flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-1.5 py-1.5 text-[10px] font-black transition active:scale-95 sm:gap-1 sm:px-2 sm:text-[11px] ${
                  isLocked
                    ? 'bg-amber-50 text-amber-800 hover:bg-amber-400 hover:text-slate-950'
                    : 'text-slate-800 hover:bg-teal-600 hover:text-white'
                }`}
              >
                {w.icon}
                <span>{w.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom-Right: Active Arcade Controls (Lucky Spin, Turbo Dash, Scooter, Hands) */}
        <div className="pointer-events-auto flex items-center justify-end gap-1.5">
          {/* Lucky Prize Wheel Button */}
          <button
            type="button"
            onClick={onOpenPrizeWheel}
            aria-label="Open Lucky Prize Wheel"
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 px-2.5 py-2 text-[11px] font-black shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 ${
              hud.prizeWheelReady
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:brightness-105'
                : 'bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Dices className="h-4 w-4 shrink-0" />
            <span>{hud.prizeWheelReady ? 'SPIN!' : `${hud.prizeWheelCooldownSec}s`}</span>
          </button>

          {/* Rideable Electric Scooter Toggle (once unlocked) */}
          {hud.scooterUnlocked && (
            <button
              type="button"
              onClick={onToggleScooter}
              aria-label="Toggle Electric Scooter"
              className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-slate-900 px-2.5 py-2 text-[11px] font-black shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 ${
                hud.ridingScooter
                  ? 'bg-amber-500 text-slate-950 hover:brightness-105'
                  : 'bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{hud.ridingScooter ? 'RIDE ON' : 'SCOOTER'}</span>
            </button>
          )}

          {/* 1-Tap Turbo Dash Button ([Space] shortcut) */}
          <button
            type="button"
            onClick={onTriggerDash}
            disabled={hud.dashStaminaPct < 35}
            aria-label="Trigger Turbo Dash"
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-slate-900 px-3 py-1.5 shadow-[0_3px_0_#0f172a] transition active:translate-y-0.5 disabled:opacity-60 ${
              hud.isDashing
                ? 'bg-sky-400 text-slate-950'
                : 'bg-sky-600 text-white hover:bg-sky-500'
            }`}
          >
            <div className="flex items-center gap-1 text-[11px] font-black leading-none">
              <Zap className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
              <span>DASH</span>
            </div>
            <div className="mt-1 h-1 w-11 overflow-hidden rounded-full bg-slate-900/35">
              <div
                className="h-full rounded-full bg-amber-300 transition-all"
                style={{ width: `${hud.dashStaminaPct}%` }}
              />
            </div>
          </button>

          {/* Hands Carry Capacity */}
          <div className="hidden items-center gap-2 rounded-2xl border-2 border-slate-900 bg-white px-3 py-1.5 shadow-[0_3px_0_#0f172a] md:flex">
            <Package className="h-4 w-4 text-teal-600" />
            <div>
              <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                Hands
              </div>
              <div className="text-sm font-black leading-none text-slate-900">
                {hud.carryingCount}/{hud.carryingCapacity}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Virtual Joystick Visual */}
      {hud.joystick.active && (
        <div className="pointer-events-none fixed inset-0">
          <div
            className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85 bg-slate-900/20"
            style={{ left: hud.joystick.originX, top: hud.joystick.originY }}
          />
          <div
            className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-teal-400 shadow-lg"
            style={{ left: hud.joystick.knobX, top: hud.joystick.knobY }}
          />
        </div>
      )}
    </div>
  );
};
