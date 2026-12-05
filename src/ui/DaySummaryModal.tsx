import React from 'react';
import { DailyPerkId, DaySummaryReport } from '../game/types';
import { getPerkDef } from '../systems/commercialContent';
import { CheckCircle2, Sparkles, Sun, TrendingUp } from 'lucide-react';

interface DaySummaryModalProps {
  report: DaySummaryReport;
  onSelectPerk: (perkId: DailyPerkId) => void;
}

export const DaySummaryModal: React.FC<DaySummaryModalProps> = ({ report, onSelectPerk }) => {
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[0_10px_0_#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-slate-900 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-5 py-4 text-slate-950">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-950">
              <Sun className="h-4 w-4" />
              {report.worldName}
            </div>
            <h2
              className="text-2xl font-bold tracking-tight sm:text-3xl"
              style={{ fontFamily: "'Fredoka', sans-serif" }}
            >
              DAY {report.completedDay} COMPLETE!
            </h2>
          </div>
          <div className="rounded-2xl border-2 border-slate-900 bg-white px-3.5 py-2 text-right shadow-[0_3px_0_#0f172a]">
            <div className="text-[10px] font-black uppercase text-slate-500">Net Profit</div>
            <div
              className={`text-lg font-black leading-none ${
                report.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {report.netProfit >= 0 ? '+' : '-'}${Math.abs(report.netProfit).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Daily P&L Breakdown */}
        <div className="grid grid-cols-2 gap-2.5 border-b border-slate-200 bg-slate-50 p-4 sm:grid-cols-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-[10px] font-extrabold uppercase text-slate-500">Revenue</div>
            <div className="mt-0.5 flex items-center gap-1 text-base font-black text-emerald-700">
              <TrendingUp className="h-4 w-4" />+${report.revenue.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-[10px] font-extrabold uppercase text-slate-500">Expenses</div>
            <div className="mt-0.5 text-base font-black text-slate-800">
              -${report.expenses.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-[10px] font-extrabold uppercase text-slate-500">Staff Wages</div>
            <div className="mt-0.5 text-base font-black text-amber-700">
              -${report.staffWages.toLocaleString()}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <div className="text-[10px] font-extrabold uppercase text-slate-500">Served</div>
            <div className="mt-0.5 text-base font-black text-sky-700">
              {report.customersServed} ({report.itemsSold} items)
            </div>
          </div>
        </div>

        {/* Pick 1 of 3 Daily Perks for Tomorrow */}
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-slate-900">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Choose Your Day {report.completedDay + 1} Bonus Perk
            </h3>
            <span className="text-xs font-bold text-slate-500">Pick 1 of 3</span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {report.perkChoices.map((perkId) => {
              const perk = getPerkDef(perkId);
              if (!perk) return null;
              return (
                <button
                  key={perk.id}
                  onClick={() => onSelectPerk(perk.id)}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border-2 border-slate-900 bg-white p-4 text-left shadow-[0_4px_0_#0f172a] transition hover:-translate-y-0.5 hover:bg-amber-50/70 active:translate-y-0.5"
                >
                  <div>
                    <div
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-900 text-white"
                      style={{ backgroundColor: perk.accentHex }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div className="mt-2.5 text-sm font-black text-slate-900">{perk.title}</div>
                    <p className="mt-1 text-xs font-semibold leading-snug text-slate-600">
                      {perk.description}
                    </p>
                  </div>
                  <div className="mt-4 w-full rounded-xl border-2 border-slate-900 bg-emerald-500 py-1.5 text-center text-xs font-black text-white group-hover:bg-emerald-600">
                    START DAY {report.completedDay + 1}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
