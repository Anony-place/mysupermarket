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
  ClipboardCheck,
  Compass,
  Flame,
  Globe,
  Layers,
  Lock,
  Megaphone,
  PackagePlus,
  Palette,
  PawPrint,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Video,
  X,
} from 'lucide-react';

export type ManagementTab = 'market' | 'plots' | 'upgrades' | 'staff' | 'style';

const PRICE_TIERS: { id: PriceTier; short: string; hint: string }[] = [
  { id: 'discount', short: 'Deal', hint: '-20%' },
  { id: 'standard', short: 'Std', hint: '0%' },
  { id: 'premium', short: 'Prem', hint: '+30%' },
  { id: 'luxury', short: 'Lux', hint: '+60%' },
];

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
  onSetPriceTier: (deptId: DepartmentId, tier: PriceTier) => void;
  onOrderWholesale: (deptId: DepartmentId) => void;
  onSetSpotlight: (deptId: DepartmentId | null) => void;
  onClaimQuest: (questId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onWatchRewardedBoost?: (kind: 'rush_2x' | 'mega_cash') => void;
}

export const ManagementModal: React.FC<ManagementModalProps> = ({
  hud,
  initialTab = 'market',
  onClose,
  onBuyUpgrade,
  onBuyExpansionPlot,
  onGoToWing,
  onHireStaff,
  onTravelWorld,
  onBuyOrEquipSkin,
  onBuyOrEquipPet,
  onBuyOrEquipTheme,
  onSetPriceTier,
  onOrderWholesale,
  onSetSpotlight,
  onClaimQuest,
  onClaimAchievement,
  onWatchRewardedBoost,
}) => {
  const [tab, setTab] = useState<ManagementTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Exclude security guard since shoplifters are removed from the pure hyper-casual loop
  const crewList = hud.employees.filter((e) => e.role !== 'security');
  const unlockedDepts = hud.departments.filter((d) => d.unlocked);
  const claimableRewardsCount = hud.unclaimedQuests + hud.unclaimedAchievements;
  const canShowRewardedAdCta = Boolean(
    onWatchRewardedBoost && hud.adsAvailability === 'available',
  );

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

        {/* 5-Tab Bar (Market & Ops | Expansions | Upgrades | Crew | Style & Worlds) */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2.5">
          {(
            [
              {
                id: 'market',
                label: 'Market & Ops',
                icon: <TrendingUp className="h-4 w-4" />,
                badge: claimableRewardsCount,
              },
              { id: 'plots', label: 'Expansions', icon: <Layers className="h-4 w-4" />, badge: 0 },
              { id: 'upgrades', label: 'Upgrades', icon: <Flame className="h-4 w-4" />, badge: 0 },
              { id: 'staff', label: 'Crew', icon: <Users className="h-4 w-4" />, badge: 0 },
              {
                id: 'style',
                label: 'Style & Worlds',
                icon: <Palette className="h-4 w-4" />,
                badge: 0,
              },
            ] as {
              id: ManagementTab;
              label: string;
              icon: React.ReactNode;
              badge: number;
            }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`tab-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-black transition ${
                tab === item.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-amber-400 px-1 text-[10px] font-black text-slate-950">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* 0. MARKET & OPS (Live Market Trends, Spotlight Aisle, Pricing Elasticity, Wholesale Flash Crates, Inspections & Contracts) */}
          {tab === 'market' && (
            <div className="space-y-4">
              {/* Live Market Pulse & Quality Inspection Strip */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div
                  data-testid="market-trend-panel"
                  className="rounded-2xl border-2 border-slate-900 bg-gradient-to-br from-emerald-50 to-teal-50 p-3.5 shadow-[0_3px_0_#0f172a]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-teal-800">
                      <TrendingUp className="h-3.5 w-3.5" />
                      Neighborhood Market Pulse
                    </span>
                    {hud.activeMarketTrend && (
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 tabular-nums text-[10px] font-black text-amber-300">
                        {Math.ceil(hud.activeMarketTrend.remainingSec)}s
                      </span>
                    )}
                  </div>
                  {hud.activeMarketTrend ? (
                    <>
                      <div className="mt-1 text-sm font-black text-slate-900">
                        {hud.activeMarketTrend.title}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-700">
                        {hud.activeMarketTrend.subtitle}
                      </p>
                    </>
                  ) : (
                    <div className="mt-1 text-xs font-bold text-slate-600">
                      Complete Grand Opening to activate live rotating Neighborhood Market Trends!
                    </div>
                  )}
                </div>

                <div
                  data-testid="inspection-panel"
                  className="rounded-2xl border-2 border-slate-900 bg-slate-50 p-3.5 shadow-[0_3px_0_#0f172a]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-700">
                      <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Quality Inspection &amp; Combos
                    </span>
                    <span className="tabular-nums text-[11px] font-black text-slate-600">
                      Next in {hud.nextInspectionSec}s
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        {hud.lastInspection
                          ? `Last Grade: ${hud.lastInspection.grade} (${hud.lastInspection.score}/100)`
                          : 'Keep floors spotless & shelves stocked for A+'}
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
                        Combos Sold: <strong className="text-slate-900">{hud.comboBundlesSold}</strong> ·
                        A/A+ Passed: <strong className="text-emerald-700">{hud.inspectionsPassed}</strong>
                      </div>
                    </div>
                    {hud.lastInspection && (
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 text-sm font-black ${
                          hud.lastInspection.grade === 'A+' || hud.lastInspection.grade === 'A'
                            ? 'bg-emerald-400 text-slate-950'
                            : hud.lastInspection.grade === 'B'
                              ? 'bg-amber-300 text-slate-950'
                              : 'bg-rose-400 text-white'
                        }`}
                      >
                        {hud.lastInspection.grade}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Department Pricing, Spotlight Aisle & Wholesale Flash Orders */}
              <section>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                  <div className="text-sm font-black text-slate-900">
                    Aisle Pricing, Spotlight &amp; Wholesale Supply ({unlockedDepts.length} Open)
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">
                    Deal Hunters reject Luxury · VIPs tip extra on Premium/Luxury
                  </div>
                </div>

                {unlockedDepts.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-bold text-slate-600">
                    Build your first Produce Stand to start managing pricing, spotlights, and wholesale orders!
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {unlockedDepts.map((dept) => {
                      const stockPct = Math.min(
                        100,
                        Math.round((dept.shelfStock / Math.max(1, dept.shelfCapacity)) * 100),
                      );
                      const canAffordCrate = hud.cash >= dept.effectiveCrateCost;
                      const discountPctWhole = Math.round(dept.wholesaleDiscountPct * 100);

                      return (
                        <div
                          key={dept.id}
                          data-testid={`dept-ops-${dept.id}`}
                          className={`flex flex-col justify-between rounded-2xl border-2 p-3.5 ${
                            dept.isSpotlight
                              ? 'border-amber-500 bg-amber-50/40 shadow-[0_3px_0_#d97706]'
                              : dept.isTrending
                                ? 'border-teal-600 bg-teal-50/30 shadow-[0_3px_0_#0f766e]'
                                : 'border-slate-900 bg-white shadow-[0_3px_0_#0f172a]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                    style={{ backgroundColor: dept.accentHex }}
                                  />
                                  <span className="text-sm font-black text-slate-900">
                                    {dept.name}
                                  </span>
                                  {dept.isTrending && (
                                    <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                                      TRENDING
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[11px] font-bold text-slate-600">
                                  Retail <span className="text-slate-900">${dept.retailPrice}</span> ·
                                  Profit{' '}
                                  <span className="text-emerald-700">+${dept.profitPerUnit}</span> ·
                                  Sold {dept.unitsSold}
                                </div>
                              </div>

                              <button
                                type="button"
                                data-testid={`spotlight-btn-${dept.id}`}
                                onClick={() => onSetSpotlight(dept.id)}
                                className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border-2 px-2 py-1 text-[10px] font-black transition ${
                                  dept.isSpotlight
                                    ? 'border-slate-900 bg-amber-400 text-slate-950'
                                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'
                                }`}
                              >
                                <Megaphone className="h-3 w-3" />
                                {dept.isSpotlight ? 'SPOTLIGHT ON' : 'SPOTLIGHT'}
                              </button>
                            </div>

                            {/* Live Stock Bar */}
                            <div className="mt-2">
                              <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-600">
                                <span>
                                  Shelf: {dept.shelfStock}/{dept.shelfCapacity}
                                </span>
                                <span>Warehouse: {dept.warehouseStock}</span>
                              </div>
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full rounded-full ${
                                    stockPct <= 20 ? 'bg-rose-500' : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.max(4, stockPct)}%` }}
                                />
                              </div>
                            </div>

                            {/* 4-Tier Pricing Elasticity Controls */}
                            <div className="mt-2.5 grid grid-cols-4 gap-1">
                              {PRICE_TIERS.map((tier) => {
                                const active = dept.priceTier === tier.id;
                                return (
                                  <button
                                    key={tier.id}
                                    type="button"
                                    data-testid={`price-${dept.id}-${tier.id}`}
                                    onClick={() => onSetPriceTier(dept.id, tier.id)}
                                    title={`${PRICE_TIER_CONFIG[tier.id].label} (${tier.hint})`}
                                    className={`cursor-pointer rounded-lg border px-1 py-1 text-center text-[10px] font-black transition ${
                                      active
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                                    }`}
                                  >
                                    <div>{tier.short}</div>
                                    <div className="text-[9px] font-bold opacity-75">
                                      {tier.hint}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Wholesale Crate Flash Order */}
                          <button
                            type="button"
                            data-testid={`wholesale-btn-${dept.id}`}
                            onClick={() => onOrderWholesale(dept.id)}
                            disabled={!canAffordCrate}
                            className="mt-2.5 flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-slate-900 bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-white shadow-[0_2px_0_#0f172a] transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                          >
                            <span className="flex items-center gap-1">
                              <PackagePlus className="h-3.5 w-3.5" />
                              +{dept.crateBatchSize} Crate
                              {discountPctWhole > 0 && (
                                <span className="rounded bg-amber-300 px-1 py-0.5 text-[9px] font-black text-slate-950">
                                  -{discountPctWhole}% FLASH
                                </span>
                              )}
                            </span>
                            <span className="tabular-nums">
                              ${dept.effectiveCrateCost}
                              {discountPctWhole > 0 && (
                                <span className="ml-1 text-[10px] line-through opacity-75">
                                  ${dept.crateCost}
                                </span>
                              )}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Active Store Contracts & Milestones */}
              <section className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-sm font-black text-slate-900">
                    <Award className="h-4 w-4 text-amber-500" />
                    <span>Active Store Contracts</span>
                  </div>
                  <div className="space-y-2">
                    {hud.dailyQuests.map((q) => {
                      const ready = !q.claimed && q.current >= q.target;
                      const pct = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-slate-900">{q.title}</span>
                            <span className="tabular-nums text-[11px] font-black text-emerald-700">
                              +${q.rewardCash}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="tabular-nums text-[10px] font-bold text-slate-600">
                              {Math.min(q.current, q.target)}/{q.target}
                            </span>
                            {ready ? (
                              <button
                                type="button"
                                onClick={() => onClaimQuest(q.id)}
                                className="cursor-pointer rounded-lg border border-slate-900 bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950"
                              >
                                CLAIM
                              </button>
                            ) : q.claimed ? (
                              <span className="text-[10px] font-black text-emerald-700">DONE</span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-sm font-black text-slate-900">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                    <span>Store Milestones</span>
                  </div>
                  <div className="space-y-2">
                    {hud.achievements.slice(0, 5).map((ach) => {
                      const ready = ach.unlocked && !ach.claimed;
                      return (
                        <div
                          key={ach.def.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-slate-900">
                              {ach.def.title}
                            </div>
                            <div className="truncate text-[10px] font-semibold text-slate-500">
                              {ach.def.description} · +${ach.def.rewardCash}
                            </div>
                          </div>
                          {ready ? (
                            <button
                              type="button"
                              onClick={() => onClaimAchievement(ach.def.id)}
                              className="shrink-0 cursor-pointer rounded-lg border border-slate-900 bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-white"
                            >
                              CLAIM
                            </button>
                          ) : ach.claimed ? (
                            <span className="shrink-0 text-[10px] font-black text-emerald-700">
                              CLAIMED
                            </span>
                          ) : (
                            <span className="shrink-0 tabular-nums text-[10px] font-bold text-slate-500">
                              {Math.min(ach.current, ach.def.target)}/{ach.def.target}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* 1. STORE EXPANSION PLOTS */}
          {tab === 'plots' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <div className="text-sm font-black text-slate-900">
                    Adjacent Store Plots ({hud.expandedWingCount}/{hud.totalExpandableWings} Built)
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    Unlock neighboring plots to transform your floor layout, open new Combo Bundles, and multiply profits.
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
              {canShowRewardedAdCta ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-900 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 px-4 py-3 shadow-[0_3px_0_#0f172a]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-black text-slate-950">
                      <Video className="h-4 w-4 text-slate-900" />
                      <span>WATCH AD · FREE 2× RUSH BOOST</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800">
                      Watch a short rewarded video for 26s of 2× Speed + 2× Sales + instant bonus cash!
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="rewarded-rush-boost-btn"
                    disabled={hud.adBusy}
                    onClick={() => {
                      onWatchRewardedBoost?.('rush_2x');
                      onClose();
                    }}
                    className="shrink-0 cursor-pointer rounded-xl border-2 border-slate-900 bg-slate-900 px-4 py-2 text-xs font-black text-amber-300 shadow-[0_2px_0_#0f172a] transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {hud.adBusy ? 'LOADING AD...' : 'WATCH AD'}
                  </button>
                </div>
              ) : (
                <div
                  data-testid="gameplay-boost-tip"
                  className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-900"
                >
                  Strategy Tip: Match Spotlight Aisles with active Market Trends &amp; pass A+ Quality Inspections for big bonus payouts and Rush waves!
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
