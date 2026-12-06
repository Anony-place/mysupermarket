import React, { useEffect, useState } from 'react';
import {
  HUDState,
  MarketZoneId,
  PetId,
  SkinId,
  ThemeId,
  UpgradeKey,
  WingId,
  WorldId,
} from '../game/types';
import {
  EXPANSION_PLOT_DEFS,
  UPGRADE_CONFIGS,
  getUpgradeCost,
} from '../systems/marketEconomy';
import {
  PET_DEFS,
  SKIN_DEFS,
  THEME_DEFS,
  WORLD_DEFS,
} from '../systems/commercialContent';
import {
  CheckCircle2,
  Compass,
  Flame,
  Globe,
  Layers,
  Lock,
  Palette,
  PawPrint,
  Sparkles,
  Star,
  Users,
  Video,
  X,
} from 'lucide-react';

export type ManagementTab = 'plots' | 'upgrades' | 'staff' | 'style';

interface ManagementModalProps {
  hud: HUDState;
  initialTab?: ManagementTab;
  onClose: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onBuyExpansionPlot: (plotId: MarketZoneId) => void;
  onGoToWing: (wing: WingId) => void;
  onHireStaff: (zoneId: MarketZoneId) => void;
  onTravelWorld: (worldId: WorldId) => void;
  onBuyOrEquipSkin: (skinId: SkinId) => void;
  onBuyOrEquipPet: (petId: PetId) => void;
  onBuyOrEquipTheme: (themeId: ThemeId) => void;
  onWatchRewardedBoost?: (kind: 'rush_2x' | 'mega_cash') => void;
}

export const ManagementModal: React.FC<ManagementModalProps> = ({
  hud,
  initialTab = 'plots',
  onClose,
  onBuyUpgrade,
  onBuyExpansionPlot,
  onGoToWing,
  onHireStaff,
  onTravelWorld,
  onBuyOrEquipSkin,
  onBuyOrEquipPet,
  onBuyOrEquipTheme,
  onWatchRewardedBoost,
}) => {
  const [tab, setTab] = useState<ManagementTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Exclude security guard since shoplifters are removed from the pure hyper-casual loop
  const crewList = hud.employees.filter((e) => e.role !== 'security');

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[0_10px_0_#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-900 bg-amber-50/60 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">
              MY SUPER MART
            </h2>
            <p className="flex flex-wrap items-center gap-x-2 text-xs font-extrabold text-slate-600">
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {hud.starRating.toFixed(1)}★
              </span>
              <span>·</span>
              <span>
                Stage {hud.storeStage.stageNumber}: {hud.storeStage.title}
              </span>
              <span>·</span>
              <span className="text-emerald-700 tabular-nums">${hud.cash.toLocaleString()}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Store Menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_2px_0_#0f172a] transition hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean 4-Tab Bar (Plots | Upgrades | Crew | Style & Worlds) */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2.5">
          {(
            [
              { id: 'plots', label: 'Expansions', icon: <Layers className="h-4 w-4" /> },
              { id: 'upgrades', label: 'Upgrades', icon: <Flame className="h-4 w-4" /> },
              { id: 'staff', label: 'Crew', icon: <Users className="h-4 w-4" /> },
              { id: 'style', label: 'Style & Worlds', icon: <Palette className="h-4 w-4" /> },
            ] as { id: ManagementTab; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-black transition ${
                tab === item.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* 1. STORE EXPANSION PLOTS */}
          {tab === 'plots' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <div className="text-sm font-black text-slate-900">
                    Adjacent Store Plots ({hud.expandedWingCount}/{hud.totalExpandableWings} Built)
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    Unlock neighboring plots to transform your floor layout and multiply profits.
                  </div>
                </div>
                <span className="tabular-nums text-xs font-black text-teal-700">
                  {hud.unlockedCount}/{hud.totalUnlockableCount} Total Built
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {EXPANSION_PLOT_DEFS.map((plot) => {
                  const unlocked = hud.unlockedZones.includes(plot.id);
                  const prereqMet =
                    !plot.prerequisite || hud.unlockedZones.includes(plot.prerequisite);
                  const prereqPlot = plot.prerequisite
                    ? EXPANSION_PLOT_DEFS.find((p) => p.id === plot.prerequisite)
                    : null;
                  const canAfford = hud.cash >= plot.cost;

                  return (
                    <div
                      key={plot.id}
                      className={`flex flex-col justify-between rounded-2xl border-2 p-4 transition ${
                        unlocked
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : prereqMet
                            ? 'border-slate-900 bg-white shadow-[0_3px_0_#0f172a]'
                            : 'border-slate-200 bg-slate-50/70 opacity-85'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                              {plot.directionLabel} · {plot.floorStyleName}
                            </div>
                            <div className="mt-0.5 text-base font-black text-slate-900">
                              {plot.name}
                            </div>
                          </div>
                          <span
                            className="h-5 w-5 shrink-0 rounded-lg border border-slate-900/20"
                            style={{ backgroundColor: plot.floorSwatchHex }}
                          />
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-slate-600">
                          {plot.perkSummary}
                        </p>
                      </div>

                      <div className="mt-3">
                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              onGoToWing(plot.wing);
                              onClose();
                            }}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700 bg-emerald-600 py-2 text-xs font-black text-white transition hover:bg-emerald-700"
                          >
                            <Compass className="h-3.5 w-3.5" />
                            VISIT WING
                          </button>
                        ) : !prereqMet ? (
                          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-200 py-2 text-xs font-bold text-slate-600">
                            <Lock className="h-3.5 w-3.5" />
                            Unlock {prereqPlot?.name ?? 'Adjacent Plot'} First
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onBuyExpansionPlot(plot.id)}
                            disabled={!canAfford}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-400 py-2 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] transition hover:brightness-105 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                          >
                            EXPAND · ${plot.cost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. PERMANENT UPGRADES */}
          {tab === 'upgrades' && (
            <div className="space-y-4">
              {onWatchRewardedBoost && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 px-4 py-3 shadow-[0_3px_0_#0f172a]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-black text-slate-950">
                      <Video className="h-4 w-4 text-slate-900" />
                      <span>FREE 2× RUSH BOOST</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800">
                      Watch a short ad for 26s of 2× Speed + 2× Sales + instant bonus cash!
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="rewarded-rush-boost-btn"
                    onClick={() => {
                      onWatchRewardedBoost('rush_2x');
                      onClose();
                    }}
                    className="shrink-0 cursor-pointer rounded-xl border-2 border-slate-900 bg-slate-900 px-4 py-2 text-xs font-black text-amber-300 shadow-[0_2px_0_#0f172a] transition hover:bg-slate-800"
                  >
                    CLAIM BOOST
                  </button>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {UPGRADE_CONFIGS.map((cfg) => {
                const lvl = hud.upgrades[cfg.key] ?? 0;
                const maxed = lvl >= cfg.maxLevel;
                const cost = getUpgradeCost(cfg.key, lvl);
                const canAfford = hud.cash >= cost;

                return (
                  <div
                    key={cfg.key}
                    className="flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-[0_3px_0_#0f172a]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-slate-900">{cfg.label}</h3>
                        <span className="tabular-nums text-xs font-black text-teal-700">
                          Lv. {lvl}/{cfg.maxLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-600">{cfg.description}</p>
                      <div className="mt-2.5 flex gap-1">
                        {Array.from({ length: cfg.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-2 flex-1 rounded-full ${
                              i < lvl ? 'bg-teal-500' : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onBuyUpgrade(cfg.key)}
                      disabled={maxed || !canAfford}
                      className="mt-3 w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-500 py-2 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                    >
                      {maxed ? 'MAXED OUT' : `UPGRADE · $${cost.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* 3. HIRED CREW (ZERO DAILY WAGES!) */}
          {tab === 'staff' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
                One-time hire — your crew works non-stop with zero recurring wages!
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {crewList.map((emp) => {
                  const canAfford = hud.cash >= emp.hireCost;
                  return (
                    <div
                      key={emp.zoneId}
                      className={`flex flex-col justify-between rounded-2xl border-2 p-4 ${
                        emp.hired
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-slate-900 bg-white shadow-[0_3px_0_#0f172a]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-black text-slate-900">{emp.name}</h3>
                          <span className="text-[11px] font-black text-teal-700">
                            {emp.hired ? emp.state : 'Ready to Hire'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-slate-600">
                          {emp.description}
                        </p>
                      </div>

                      <div className="mt-3">
                        {emp.hired ? (
                          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-100 py-2 text-xs font-black text-emerald-800">
                            <CheckCircle2 className="h-4 w-4" />
                            ON DUTY
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onHireStaff(emp.zoneId)}
                            disabled={!canAfford}
                            className="w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-400 py-2 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] transition hover:brightness-105 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                          >
                            HIRE · ${emp.hireCost.toLocaleString()}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. STYLE, PETS, THEMES & WORLDS */}
          {tab === 'style' && (
            <div className="space-y-6">
              {/* Worlds */}
              <section>
                <div className="mb-2.5 flex items-center gap-2 text-sm font-black text-slate-900">
                  <Globe className="h-4 w-4 text-sky-600" />
                  <span>Store Locations</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {WORLD_DEFS.map((w) => {
                    const owned = hud.unlockedWorlds.includes(w.id);
                    const active = hud.activeWorldId === w.id;
                    const canAfford = hud.cash >= w.unlockCost;
                    return (
                      <div
                        key={w.id}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                          active
                            ? 'border-sky-500 bg-sky-50/50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-black text-slate-900">{w.name}</span>
                            <span className="text-xs font-black text-amber-600">
                              {w.incomeMultiplier}x
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] font-semibold text-slate-600">
                            {w.subtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onTravelWorld(w.id)}
                          disabled={active || (!owned && !canAfford)}
                          className="mt-3 w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-sky-500 py-1.5 text-xs font-black text-white transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          {active
                            ? 'ACTIVE'
                            : owned
                              ? 'TRAVEL'
                              : `UNLOCK · $${w.unlockCost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Companion Pets */}
              <section>
                <div className="mb-2.5 flex items-center gap-2 text-sm font-black text-slate-900">
                  <PawPrint className="h-4 w-4 text-amber-600" />
                  <span>Companion Pets</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {PET_DEFS.map((pet) => {
                    const owned = hud.ownedPets.includes(pet.id);
                    const equipped = hud.equippedPet === pet.id;
                    const canAfford = hud.cash >= pet.cost;
                    return (
                      <div
                        key={pet.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900">{pet.name}</div>
                          <div className="text-[11px] font-semibold text-slate-600">
                            {pet.buffLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyOrEquipPet(equipped ? 'none' : pet.id)}
                          disabled={!owned && !canAfford}
                          className="shrink-0 cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          {equipped ? 'UNEQUIP' : owned ? 'EQUIP' : `$${pet.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Manager Skins & Store Themes */}
              <section className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm font-black text-slate-900">
                    <Sparkles className="h-4 w-4 text-fuchsia-600" />
                    <span>Manager Outfits</span>
                  </div>
                  <div className="space-y-2">
                    {SKIN_DEFS.map((skin) => {
                      const owned = hud.ownedSkins.includes(skin.id);
                      const equipped = hud.equippedSkin === skin.id;
                      return (
                        <div
                          key={skin.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
                        >
                          <span className="text-xs font-black text-slate-900">{skin.name}</span>
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipSkin(skin.id)}
                            disabled={equipped || (!owned && hud.cash < skin.cost)}
                            className="cursor-pointer rounded-lg border border-slate-900 bg-slate-900 px-2.5 py-1 text-[10px] font-black text-white disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            {equipped ? 'WORN' : owned ? 'WEAR' : `$${skin.cost}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm font-black text-slate-900">
                    <Palette className="h-4 w-4 text-teal-600" />
                    <span>Store Themes</span>
                  </div>
                  <div className="space-y-2">
                    {THEME_DEFS.map((theme) => {
                      const owned = hud.ownedThemes.includes(theme.id);
                      const equipped = hud.equippedTheme === theme.id;
                      return (
                        <div
                          key={theme.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
                        >
                          <span className="text-xs font-black text-slate-900">{theme.name}</span>
                          <button
                            type="button"
                            onClick={() => onBuyOrEquipTheme(theme.id)}
                            disabled={equipped || (!owned && hud.cash < theme.cost)}
                            className="cursor-pointer rounded-lg border border-slate-900 bg-teal-600 px-2.5 py-1 text-[10px] font-black text-white disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500"
                          >
                            {equipped ? 'ACTIVE' : owned ? 'APPLY' : `$${theme.cost}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
