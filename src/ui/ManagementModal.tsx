import React, { useEffect, useState } from 'react';
import {
  DepartmentId,
  HUDState,
  MarketZoneId,
  PetId,
  PriceTier,
  SkinId,
  ThemeId,
  UpgradeKey,
  WingId,
  WorldId,
} from '../game/types';
import {
  EXPANSION_PLOT_DEFS,
  PRICE_TIER_CONFIG,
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
  Award,
  CheckCircle2,
  Compass,
  Flame,
  Gift,
  Globe,
  Layers,
  Lock,
  PackagePlus,
  Palette,
  PawPrint,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

export type ManagementTab =
  | 'plots'
  | 'inventory'
  | 'upgrades'
  | 'staff'
  | 'worlds'
  | 'style'
  | 'analytics';

interface ManagementModalProps {
  hud: HUDState;
  initialTab?: ManagementTab;
  onClose: () => void;
  onBuyCrate: (deptId: DepartmentId) => void;
  onSetPriceTier: (deptId: DepartmentId, tier: PriceTier) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onBuyExpansionPlot: (plotId: MarketZoneId) => void;
  onGoToWing: (wing: WingId) => void;
  onHireStaff: (zoneId: MarketZoneId) => void;
  onClaimAchievement: (id: string) => void;
  onClaimQuest: (questId: string) => void;
  onTravelWorld: (worldId: WorldId) => void;
  onBuyOrEquipSkin: (skinId: SkinId) => void;
  onBuyOrEquipPet: (petId: PetId) => void;
  onBuyOrEquipTheme: (themeId: ThemeId) => void;
}

const PRICE_TIERS: PriceTier[] = ['discount', 'standard', 'premium', 'luxury'];

export const ManagementModal: React.FC<ManagementModalProps> = ({
  hud,
  initialTab = 'inventory',
  onClose,
  onBuyCrate,
  onSetPriceTier,
  onBuyUpgrade,
  onBuyExpansionPlot,
  onGoToWing,
  onHireStaff,
  onClaimAchievement,
  onClaimQuest,
  onTravelWorld,
  onBuyOrEquipSkin,
  onBuyOrEquipPet,
  onBuyOrEquipTheme,
}) => {
  const [tab, setTab] = useState<ManagementTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const totalRewardsReady = hud.unclaimedAchievements + hud.unclaimedQuests;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[0_10px_0_#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-slate-900 bg-slate-900 px-5 py-4 text-white">
          <div>
            <h2
              className="text-xl font-bold tracking-tight"
              style={{ fontFamily: "'Fredoka', sans-serif" }}
            >
              MEGA HYPERMARKET HQ
            </h2>
            <p className="text-xs font-semibold text-slate-300">
              Cash:{' '}
              <span className="font-black text-emerald-400">${hud.cash.toLocaleString()}</span> ·{' '}
              {hud.activeWorldName} ({hud.activeWorldMultiplier}x) · Day {hud.dayNumber}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close office"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b-2 border-slate-200 bg-slate-50 px-4 py-2.5">
          {[
            {
              id: 'plots' as const,
              label: `Expand (${hud.expandedWingCount}/${hud.totalExpandableWings})`,
              icon: <Layers className="h-4 w-4" />,
            },
            { id: 'inventory' as const, label: 'Stock', icon: <PackagePlus className="h-4 w-4" /> },
            { id: 'upgrades' as const, label: 'Upgrades', icon: <Sparkles className="h-4 w-4" /> },
            { id: 'staff' as const, label: 'Crew (5)', icon: <Users className="h-4 w-4" /> },
            {
              id: 'worlds' as const,
              label: `Worlds (${hud.unlockedWorlds.length}/3)`,
              icon: <Globe className="h-4 w-4" />,
            },
            { id: 'style' as const, label: 'Style & Pets', icon: <Palette className="h-4 w-4" /> },
            {
              id: 'analytics' as const,
              label: `Quests${totalRewardsReady > 0 ? ` (${totalRewardsReady})` : ''}`,
              icon: <Award className="h-4 w-4" />,
            },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-3.5 py-2 text-xs font-black transition ${
                tab === t.id
                  ? 'border-slate-900 bg-teal-600 text-white shadow-[0_2px_0_#0f172a]'
                  : 'border-transparent text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* ---- STORE EXPANSION BLUEPRINT TAB (7 ADJACENT PLOTS) ---- */}
          {tab === 'plots' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-slate-900 to-teal-900 px-4 py-3 text-white">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    STORE EXPANSION BLUEPRINT · {hud.expandedWingCount}/{hud.totalExpandableWings}{' '}
                    PLOTS BUILT
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-slate-200">
                    Unlock adjacent plots with earned cash to transform your floor layout, open new
                    wings, and stack profit perks!
                  </p>
                </div>
                <span className="rounded-xl bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950">
                  Cash: ${hud.cash.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                      className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 transition ${
                        unlocked
                          ? 'border-emerald-600 bg-emerald-50/40 shadow-sm'
                          : prereqMet
                            ? 'border-slate-900/20 bg-white shadow-sm'
                            : 'border-dashed border-slate-300 bg-slate-50/75 opacity-80'
                      }`}
                    >
                      <div>
                        {/* Visual Floor Swatch Header */}
                        <div
                          className="flex items-center justify-between px-4 py-2.5 text-white"
                          style={{ backgroundColor: plot.accentHex }}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-5 w-5 rounded-md border-2 border-white shadow-sm"
                              style={{ backgroundColor: plot.floorSwatchHex }}
                            />
                            <h3 className="text-sm font-black tracking-tight">{plot.name}</h3>
                          </div>
                          <span className="rounded-lg bg-slate-950/35 px-2 py-0.5 text-[10px] font-black uppercase">
                            {plot.directionLabel}
                          </span>
                        </div>

                        <div className="p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-slate-700">
                            <span>Floor: {plot.floorStyleName}</span>
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900">
                              ${plot.cost} DEED
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold leading-relaxed text-slate-600">
                            {plot.perkSummary}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 px-4 pb-4">
                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              onGoToWing(plot.wing);
                              onClose();
                            }}
                            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-emerald-600 py-2 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition hover:bg-emerald-700"
                          >
                            <Compass className="h-3.5 w-3.5" />
                            EXPANDED · VISIT WING
                          </button>
                        ) : !prereqMet ? (
                          <div className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-200 py-2 text-xs font-black text-slate-600">
                            <Lock className="h-3.5 w-3.5" />
                            Expand {prereqPlot?.name ?? 'Adjacent Plot'} First
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onBuyExpansionPlot(plot.id);
                                onClose();
                              }}
                              disabled={!canAfford}
                              className="flex-1 cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-400 py-2 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                            >
                              {canAfford
                                ? `BUY PLOT · $${plot.cost}`
                                : `NEED $${plot.cost - hud.cash} MORE ($${plot.cost})`}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onGoToWing(plot.wing);
                                onClose();
                              }}
                              title="Inspect Adjacent Plot"
                              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-slate-900 bg-white px-3 py-2 text-xs font-black text-slate-900 shadow-[0_2px_0_#0f172a] hover:bg-slate-100"
                            >
                              <Compass className="h-3.5 w-3.5" />
                              VIEW
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---- STOCK & CRAFT TAB ---- */}
          {tab === 'inventory' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {hud.departments.map((dept) => (
                <div
                  key={dept.id}
                  className={`rounded-2xl border-2 p-4 transition ${
                    dept.unlocked
                      ? 'border-slate-900/15 bg-white shadow-sm'
                      : 'border-dashed border-slate-300 bg-slate-50/70 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full border border-slate-900/20"
                          style={{ backgroundColor: dept.accentHex }}
                        />
                        <h3 className="text-sm font-black text-slate-900">{dept.name}</h3>
                        {dept.isArtisan && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-black text-orange-700">
                            <Flame className="h-3 w-3" /> LIVE CRAFT
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {dept.productName} · {dept.aisleLabel}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-emerald-700">${dept.retailPrice}</div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {dept.marginPct}% margin
                      </div>
                    </div>
                  </div>

                  {dept.unlocked ? (
                    <>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl bg-slate-50 px-3 py-2">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Display</div>
                          <div className="font-black text-slate-900">
                            {dept.shelfStock} / {dept.shelfCapacity}
                          </div>
                        </div>
                        <div className="rounded-xl bg-slate-50 px-3 py-2">
                          <div className="text-[10px] font-bold uppercase text-slate-500">
                            {dept.isArtisan ? 'Raw Input Stock' : 'Warehouse'}
                          </div>
                          <div className="font-black text-slate-900">
                            {dept.warehouseStock} units
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1">
                        {PRICE_TIERS.map((tier) => (
                          <button
                            key={tier}
                            onClick={() => onSetPriceTier(dept.id, tier)}
                            className={`flex-1 cursor-pointer rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                              dept.priceTier === tier
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {PRICE_TIER_CONFIG[tier].label.split(' ')[0]}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => onBuyCrate(dept.id)}
                        disabled={hud.cash < dept.crateCost}
                        className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-teal-600 px-3 py-2 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        {dept.isArtisan
                          ? `Order +${dept.crateBatchSize} Raw Ingredients ($${dept.crateCost})`
                          : `Order +${dept.crateBatchSize} Crate ($${dept.crateCost})`}
                      </button>
                    </>
                  ) : (
                    <div className="mt-3 rounded-xl bg-slate-100 px-3 py-2 text-center text-xs font-bold text-slate-500">
                      Step on the floor pad in the plaza to unlock!
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ---- UPGRADES TAB ---- */}
          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {UPGRADE_CONFIGS.map((cfg) => {
                const level = hud.upgrades[cfg.key] ?? 0;
                const maxed = level >= cfg.maxLevel;
                const cost = getUpgradeCost(cfg.key, level);
                const canAfford = hud.cash >= cost;
                const isRemodel = cfg.key === 'storeRemodel';

                return (
                  <div
                    key={cfg.key}
                    className={`flex flex-col justify-between rounded-2xl border-2 p-4 shadow-sm ${
                      isRemodel
                        ? 'border-amber-400 bg-amber-50/50'
                        : 'border-slate-900/15 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-slate-900">{cfg.label}</h3>
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-700">
                          Lv. {level}/{cfg.maxLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-600">{cfg.description}</p>
                      <div className="mt-3 flex gap-1">
                        {Array.from({ length: cfg.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-2 flex-1 rounded-full ${
                              i < level
                                ? isRemodel
                                  ? 'bg-amber-500'
                                  : 'bg-teal-600'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => onBuyUpgrade(cfg.key)}
                      disabled={maxed || !canAfford}
                      className={`mt-4 w-full cursor-pointer rounded-xl border-2 border-slate-900 px-3 py-2.5 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none ${
                        isRemodel
                          ? 'bg-amber-500 hover:bg-amber-600'
                          : 'bg-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      {maxed ? 'MAXED OUT' : `UPGRADE · $${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* ---- 5-ROLE CREW TAB ---- */}
          {tab === 'staff' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {hud.employees.map((emp) => (
                <div
                  key={emp.role}
                  className="flex flex-col justify-between rounded-2xl border-2 border-slate-900/15 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-slate-900">{emp.name}</h3>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-black uppercase ${
                          emp.hired
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {emp.hired ? emp.state : 'Available'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-600">{emp.description}</p>
                    <p className="mt-2 text-[11px] font-bold text-slate-500">
                      Daily Wage: ${emp.dailyWage}/day
                    </p>
                  </div>

                  {emp.hired ? (
                    <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2 text-xs font-black text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> ON DUTY
                    </div>
                  ) : (
                    <button
                      onClick={() => onHireStaff(emp.zoneId)}
                      disabled={hud.cash < emp.hireCost}
                      className="mt-3 w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-teal-600 py-2.5 text-xs font-black text-white shadow-[0_2px_0_#0f172a] transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                    >
                      HIRE NOW · ${emp.hireCost}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ---- 3 UNLOCKABLE WORLDS TAB ---- */}
          {tab === 'worlds' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {WORLD_DEFS.map((w) => {
                const owned = hud.unlockedWorlds.includes(w.id);
                const isActive = hud.activeWorldId === w.id;
                const canAfford = hud.cash >= w.unlockCost;
                return (
                  <div
                    key={w.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 shadow-sm ${
                      isActive
                        ? 'border-slate-900 ring-2 ring-amber-400'
                        : 'border-slate-900/20 bg-white'
                    }`}
                  >
                    <div>
                      <div
                        className="px-4 py-4 text-white"
                        style={{ backgroundColor: w.accentHex }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="rounded-lg bg-slate-950/35 px-2 py-0.5 text-[11px] font-black">
                            {w.incomeMultiplier}x EARNINGS
                          </span>
                          {isActive && (
                            <span className="rounded-lg bg-amber-300 px-2 py-0.5 text-[10px] font-black text-slate-950">
                              CURRENT
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-base font-black leading-tight">{w.name}</h3>
                      </div>
                      <div className="p-4">
                        <p className="text-xs font-semibold leading-relaxed text-slate-600">
                          {w.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      {isActive ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-100 py-2.5 text-xs font-black text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" /> OPEN HERE
                        </div>
                      ) : owned ? (
                        <button
                          onClick={() => {
                            onTravelWorld(w.id);
                            onClose();
                          }}
                          className="w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-sky-500 py-2.5 text-xs font-black text-white shadow-[0_2px_0_#0f172a] hover:bg-sky-600"
                        >
                          TRAVEL HERE
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            onTravelWorld(w.id);
                            onClose();
                          }}
                          disabled={!canAfford}
                          className="w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-500 py-2.5 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] hover:bg-amber-400 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                        >
                          UNLOCK · ${w.unlockCost.toLocaleString()}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ---- STYLE: 6 SKINS · 4 3D PETS · 4 STORE THEMES ---- */}
          {tab === 'style' && (
            <div className="space-y-6">
              {/* Companion 3D Pets */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-slate-900">
                    <PawPrint className="h-4 w-4 text-amber-500" />
                    3D Companion Pets (Follow You Live + Buffs!)
                  </h3>
                  {hud.equippedPet !== 'none' && (
                    <button
                      onClick={() => onBuyOrEquipPet('none')}
                      className="cursor-pointer rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
                    >
                      Unequip Pet
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                  {PET_DEFS.map((pet) => {
                    const owned = hud.ownedPets.includes(pet.id);
                    const equipped = hud.equippedPet === pet.id;
                    const canAfford = hud.cash >= pet.cost;
                    return (
                      <div
                        key={pet.id}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                          equipped
                            ? 'border-slate-900 bg-amber-50'
                            : 'border-slate-900/15 bg-white'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="h-4 w-4 rounded-full border-2 border-slate-900"
                              style={{ backgroundColor: pet.accentHex }}
                            />
                            <div className="text-xs font-black text-slate-900">{pet.name}</div>
                          </div>
                          <div className="mt-1.5 text-[11px] font-extrabold text-teal-700">
                            {pet.buffLabel}
                          </div>
                        </div>
                        <button
                          onClick={() => onBuyOrEquipPet(pet.id)}
                          disabled={!owned && !canAfford}
                          className={`mt-3 w-full cursor-pointer rounded-xl border-2 py-1.5 text-[11px] font-black transition ${
                            equipped
                              ? 'border-emerald-700 bg-emerald-100 text-emerald-800'
                              : owned
                                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                                : 'border-slate-900 bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500'
                          }`}
                        >
                          {equipped ? 'FOLLOWING' : owned ? 'EQUIP' : `ADOPT · $${pet.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Manager Skins */}
              <div>
                <h3 className="mb-2.5 text-sm font-black uppercase tracking-wide text-slate-900">
                  Manager Wardrobe (6 Outfits)
                </h3>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {SKIN_DEFS.map((skin) => {
                    const owned = hud.ownedSkins.includes(skin.id);
                    const equipped = hud.equippedSkin === skin.id;
                    const canAfford = hud.cash >= skin.cost;
                    return (
                      <div
                        key={skin.id}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                          equipped
                            ? 'border-slate-900 bg-teal-50'
                            : 'border-slate-900/15 bg-white'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="h-5 w-5 rounded-lg border-2 border-slate-900"
                              style={{ backgroundColor: skin.swatchHex }}
                            />
                            <div className="text-xs font-black text-slate-900">{skin.name}</div>
                          </div>
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">
                            {skin.tagline}
                          </p>
                        </div>
                        <button
                          onClick={() => onBuyOrEquipSkin(skin.id)}
                          disabled={!owned && !canAfford}
                          className={`mt-3 w-full cursor-pointer rounded-xl border-2 py-1.5 text-[11px] font-black transition ${
                            equipped
                              ? 'border-teal-700 bg-teal-100 text-teal-800'
                              : owned
                                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                                : 'border-slate-900 bg-emerald-500 text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500'
                          }`}
                        >
                          {equipped ? 'WORN' : owned ? 'WEAR' : `BUY · $${skin.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Store Themes */}
              <div>
                <h3 className="mb-2.5 text-sm font-black uppercase tracking-wide text-slate-900">
                  Store Trim Themes (4 Finishes)
                </h3>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {THEME_DEFS.map((theme) => {
                    const owned = hud.ownedThemes.includes(theme.id);
                    const equipped = hud.equippedTheme === theme.id;
                    const canAfford = hud.cash >= theme.cost;
                    return (
                      <div
                        key={theme.id}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                          equipped
                            ? 'border-slate-900 bg-sky-50'
                            : 'border-slate-900/15 bg-white'
                        }`}
                      >
                        <div>
                          <div
                            className="h-6 w-full rounded-lg border-2 border-slate-900"
                            style={{ backgroundColor: theme.accentHex }}
                          />
                          <div className="mt-2 text-xs font-black text-slate-900">{theme.name}</div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            {theme.tagline}
                          </div>
                        </div>
                        <button
                          onClick={() => onBuyOrEquipTheme(theme.id)}
                          disabled={!owned && !canAfford}
                          className={`mt-3 w-full cursor-pointer rounded-xl border-2 py-1.5 text-[11px] font-black transition ${
                            equipped
                              ? 'border-sky-700 bg-sky-100 text-sky-800'
                              : owned
                                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                                : 'border-slate-900 bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500'
                          }`}
                        >
                          {equipped ? 'ACTIVE' : owned ? 'APPLY' : `BUY · $${theme.cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ---- DAILY QUEST CHESTS & MILESTONES TAB ---- */}
          {tab === 'analytics' && (
            <div className="space-y-5">
              {/* Rotating Daily Quest Chests */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-slate-900">
                  <Gift className="h-4 w-4 text-amber-500" />
                  Rotating Daily Quest Chests
                </h3>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {hud.dailyQuests.map((q) => {
                    const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                    const ready = q.current >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                          ready ? 'border-slate-900 bg-amber-50' : 'border-slate-900/15 bg-white'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-black text-slate-900">{q.title}</div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full ${ready ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1 flex justify-between text-[10px] font-extrabold text-slate-600">
                            <span>
                              {q.current}/{q.target}
                            </span>
                            <span className="text-emerald-700">
                              +${q.rewardCash} · +{q.rewardXp} XP
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => onClaimQuest(q.id)}
                          disabled={!ready}
                          className="mt-3 w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-400 py-1.5 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] hover:bg-amber-300 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none"
                        >
                          {ready ? 'CLAIM CHEST!' : 'IN PROGRESS'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Lifetime Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-emerald-50 p-3">
                  <div className="text-[10px] font-extrabold uppercase text-emerald-700">Total Revenue</div>
                  <div className="mt-0.5 flex items-center gap-1 text-lg font-black text-slate-900">
                    <TrendingUp className="h-4 w-4 text-emerald-600" />${hud.totalRevenue.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl bg-sky-50 p-3">
                  <div className="text-[10px] font-extrabold uppercase text-sky-700">Drive-Thru Cars</div>
                  <div className="mt-0.5 text-lg font-black text-slate-900">{hud.driveThruServed}</div>
                </div>
                <div className="rounded-2xl bg-orange-50 p-3">
                  <div className="text-[10px] font-extrabold uppercase text-orange-700">Artisan Crafted</div>
                  <div className="mt-0.5 text-lg font-black text-slate-900">{hud.artisanCrafted}</div>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3">
                  <div className="text-[10px] font-extrabold uppercase text-amber-700">Express Pallets</div>
                  <div className="mt-0.5 text-lg font-black text-slate-900">
                    {hud.deliveryPalletsCollected}
                  </div>
                </div>
              </div>

              {/* 10 Milestones */}
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {hud.achievements.map((a) => {
                  const pct = Math.min(100, Math.round((a.current / Math.max(1, a.def.target)) * 100));
                  return (
                    <div
                      key={a.def.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border-2 border-slate-900/15 bg-white p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-slate-900">{a.def.title}</div>
                        <div className="text-[11px] font-medium text-slate-500">{a.def.description}</div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1 text-[10px] font-bold text-slate-500">
                          {Math.min(a.current, a.def.target)} / {a.def.target} · Reward ${a.def.rewardCash}
                        </div>
                      </div>

                      {a.claimed ? (
                        <span className="rounded-xl bg-emerald-100 px-3 py-1.5 text-[11px] font-black text-emerald-700">
                          CLAIMED
                        </span>
                      ) : a.unlocked ? (
                        <button
                          onClick={() => onClaimAchievement(a.def.id)}
                          className="cursor-pointer rounded-xl border-2 border-slate-900 bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 shadow-[0_2px_0_#0f172a] hover:bg-amber-300"
                        >
                          CLAIM
                        </button>
                      ) : (
                        <span className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-500">
                          {pct}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
