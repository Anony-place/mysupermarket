import React, { useState } from 'react';
import { MiniMapSnapshot, WingId } from '../game/types';
import { normalizeStoreCoord } from '../systems/marketEconomy';
import { Lock, Map as MapIcon, X } from 'lucide-react';

interface StoreMiniMapProps {
  miniMap: MiniMapSnapshot;
  onGoToWing: (wing: WingId) => void;
}

/**
 * Interactive 8-Wing Live Mega-Mall Blueprint Map:
 * Displays North Warehouse, West Food Court, Bakery Wing, Main Market Hall,
 * NE Luxury Galleria, SE Express Drive-Thru, SW Garden & Pet Plaza, and South Cafe Patio.
 * Un-expanded wings display a gold dashed EXPAND overlay; tapping any wing teleports directly
 * there (or straight to its land-deed EXPAND pad if still locked).
 */
export const StoreMiniMap: React.FC<StoreMiniMapProps> = ({ miniMap, onGoToWing }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const playerPt = normalizeStoreCoord(miniMap.playerX, miniMap.playerZ);
  const arrowDeg = Math.round((Math.PI - miniMap.playerRotY) * (180 / Math.PI));
  const ew = miniMap.expandedWings;

  const mapCard = (
    <div className="pointer-events-auto w-[228px] overflow-hidden rounded-2xl border-2 border-slate-900 bg-white shadow-[0_3px_0_#0f172a] sm:w-[272px]">
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-slate-900 bg-slate-900 px-2.5 py-1 text-white">
        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
          <MapIcon className="h-3 w-3 text-teal-400" />
          <span>10-WING MALL MAP</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-bold text-slate-300">TAP WING</span>
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Collapse Store Map"
            className="flex h-4 w-4 cursor-pointer items-center justify-center rounded bg-slate-700 text-white hover:bg-slate-600 sm:hidden"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Interactive 10-Wing Architectural Blueprint Canvas aligned to MINIMAP_BOUNDS (-37.5..40.0) */}
      <div className="relative h-[148px] w-full bg-[#e2e8f0] select-none sm:h-[168px]">
        {/* 1. NW COLD STORAGE WING (x: -36.8..-26.5, z: -16.4..-9.5) */}
        <button
          type="button"
          onClick={() => onGoToWing('coldstorage')}
          title={ew.coldstorage ? 'Jump to Cold Storage Wing' : 'Expand Cold Storage Wing ($65)'}
          aria-label={ew.coldstorage ? 'Cold Storage Wing' : 'Expand Cold Storage Wing'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.coldstorage
              ? 'border-sky-600/80 bg-sky-200/95 hover:bg-sky-300'
              : 'border-dashed border-sky-600 bg-slate-200/90 hover:bg-sky-100'
          }`}
          style={{ left: '0.9%', top: '1.6%', width: '13.3%', height: '18.6%' }}
        >
          <span
            className={`flex h-full flex-col items-center justify-center text-center text-[6px] font-black leading-none ${
              ew.coldstorage ? 'text-sky-950' : 'text-slate-600'
            }`}
          >
            COLD
            {!ew.coldstorage && <Lock className="mt-0.5 h-2 w-2 text-sky-700" />}
          </span>
        </button>

        {/* 2. NORTH WAREHOUSE (x: -26.3..11.9, z: -16.4..-9.5) */}
        <button
          type="button"
          onClick={() => onGoToWing('warehouse')}
          title="Jump to North Warehouse"
          aria-label="North Warehouse"
          className="absolute cursor-pointer rounded border border-amber-600/70 bg-amber-100/95 transition hover:bg-amber-200"
          style={{ left: '14.5%', top: '1.6%', width: '49.2%', height: '18.6%' }}
        >
          <span className="block pl-1.5 pt-0.5 text-left text-[7px] font-black tracking-wider text-amber-900">
            WAREHOUSE
          </span>
        </button>

        {/* 3. WEST FOOD COURT & ARCADE (x: -36.8..-22.4, z: -9.4..9.0) */}
        <button
          type="button"
          onClick={() => onGoToWing('foodcourt')}
          title={ew.foodcourt ? 'Jump to Food Court & Arcade' : 'Expand Food Court Wing'}
          aria-label={ew.foodcourt ? 'Food Court Wing' : 'Expand Food Court Wing'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.foodcourt
              ? 'border-rose-500/75 bg-rose-100/95 hover:bg-rose-200'
              : 'border-dashed border-amber-600 bg-slate-200/90 hover:bg-amber-100'
          }`}
          style={{ left: '0.9%', top: '20.8%', width: '18.5%', height: '49.6%' }}
        >
          <span
            className={`block pt-1 text-center text-[6px] font-black leading-tight ${
              ew.foodcourt ? 'text-rose-900' : 'text-slate-600'
            }`}
          >
            FOOD
            <br />
            COURT
            {!ew.foodcourt && (
              <span className="mt-0.5 flex items-center justify-center text-[5.5px] text-amber-700">
                <Lock className="h-2 w-2" />
              </span>
            )}
          </span>
        </button>

        {/* 4. WEST BAKERY & DONUTS (x: -22.2..-11.6, z: -9.4..9.0) */}
        <button
          type="button"
          onClick={() => onGoToWing('bakery')}
          title={ew.bakery ? 'Jump to Bakery Wing' : 'Expand Bakery Wing'}
          aria-label={ew.bakery ? 'Bakery Wing' : 'Expand Bakery Wing'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.bakery
              ? 'border-orange-500/70 bg-orange-100/95 hover:bg-orange-200'
              : 'border-dashed border-amber-600 bg-slate-200/90 hover:bg-amber-100'
          }`}
          style={{ left: '19.7%', top: '20.8%', width: '13.6%', height: '49.6%' }}
        >
          <span
            className={`block pt-1 text-center text-[6px] font-black leading-tight ${
              ew.bakery ? 'text-orange-900' : 'text-slate-600'
            }`}
          >
            BAKE
            <br />
            WING
            {!ew.bakery && (
              <span className="mt-0.5 flex items-center justify-center text-[5.5px] text-amber-700">
                <Lock className="h-2 w-2" />
              </span>
            )}
          </span>
        </button>

        {/* 5. CENTRAL MARKET HALL (x: -11.4..11.9, z: -9.4..9.0) */}
        <button
          type="button"
          onClick={() => onGoToWing('hall')}
          title="Jump to Main Market Hall"
          aria-label="Main Market Hall"
          className="absolute cursor-pointer rounded border border-teal-600/65 bg-slate-50 transition hover:bg-teal-50"
          style={{ left: '33.7%', top: '20.8%', width: '30.0%', height: '49.6%' }}
        >
          <span className="block pt-0.5 text-center text-[7px] font-black tracking-wider text-slate-700">
            MAIN HALL
          </span>
        </button>

        {/* 6. NE VIP LUXURY GALLERIA (x: 12.2..27.5, z: -16.4..-3.0) */}
        <button
          type="button"
          onClick={() => onGoToWing('galleria')}
          title={ew.galleria ? 'Jump to VIP Luxury Galleria' : 'Expand VIP Luxury Galleria'}
          aria-label={ew.galleria ? 'VIP Luxury Galleria' : 'Expand VIP Luxury Galleria'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.galleria
              ? 'border-yellow-600/80 bg-yellow-100/95 hover:bg-yellow-200'
              : 'border-dashed border-amber-600 bg-slate-200/90 hover:bg-amber-100'
          }`}
          style={{ left: '64.1%', top: '1.6%', width: '19.7%', height: '36.2%' }}
        >
          <span
            className={`block pt-1 text-center text-[6px] font-black leading-tight ${
              ew.galleria ? 'text-yellow-900' : 'text-slate-600'
            }`}
          >
            VIP
            <br />
            GALLERIA
            {!ew.galleria && (
              <span className="mt-0.5 flex items-center justify-center text-[5.5px] text-amber-700">
                <Lock className="h-2 w-2" />
              </span>
            )}
          </span>
        </button>

        {/* 7. FAR-EAST ELECTRONICS & TECH WING (x: 27.7..39.2, z: -16.4..-3.0) */}
        <button
          type="button"
          onClick={() => onGoToWing('electronics')}
          title={ew.electronics ? 'Jump to Electronics & Tech Wing' : 'Expand Electronics Wing ($210)'}
          aria-label={ew.electronics ? 'Electronics Wing' : 'Expand Electronics Wing'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.electronics
              ? 'border-cyan-500/85 bg-slate-900 text-cyan-300 hover:bg-slate-800'
              : 'border-dashed border-cyan-600 bg-slate-200/90 hover:bg-cyan-100'
          }`}
          style={{ left: '84.1%', top: '1.6%', width: '14.9%', height: '36.2%' }}
        >
          <span
            className={`block pt-1 text-center text-[6px] font-black leading-tight ${
              ew.electronics ? 'text-cyan-300' : 'text-slate-600'
            }`}
          >
            TECH
            <br />
            WING
            {!ew.electronics && (
              <span className="mt-0.5 flex items-center justify-center text-[5.5px] text-cyan-700">
                <Lock className="h-2 w-2" />
              </span>
            )}
          </span>
        </button>

        {/* 8. SE EXPRESS DRIVE-THRU & EV HUB (x: 12.2..39.2, z: -2.6..19.4) */}
        <button
          type="button"
          onClick={() => onGoToWing('drivethru')}
          title="Jump to Drive-Thru & EV Chargers"
          aria-label="Drive-Thru and EV Chargers"
          className="absolute cursor-pointer rounded border border-slate-600/80 bg-slate-700/90 transition hover:bg-slate-600"
          style={{ left: '64.1%', top: '38.9%', width: '34.9%', height: '59.5%' }}
        >
          <span className="block pt-1 text-center text-[6.5px] font-black leading-tight text-amber-300">
            DRIVE-THRU
            <br />
            + EV HUB
          </span>
          {miniMap.driveThruWaiting && (
            <span className="mx-auto mt-1 block h-2.5 w-2.5 rounded-full border border-white bg-emerald-400 shadow" />
          )}
        </button>

        {/* 9. SW GARDEN & PET PLAZA (x: -36.8..-22.4, z: 9.2..19.4) */}
        <button
          type="button"
          onClick={() => onGoToWing('garden')}
          title={ew.garden ? 'Jump to Garden & Pet Plaza' : 'Expand Garden & Pet Plaza'}
          aria-label={ew.garden ? 'Garden and Pet Plaza' : 'Expand Garden and Pet Plaza'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.garden
              ? 'border-emerald-600/75 bg-emerald-200/90 hover:bg-emerald-300'
              : 'border-dashed border-amber-600 bg-slate-200/90 hover:bg-amber-100'
          }`}
          style={{ left: '0.9%', top: '71.0%', width: '18.5%', height: '27.4%' }}
        >
          <span
            className={`block pt-0.5 text-center text-[6px] font-black leading-tight ${
              ew.garden ? 'text-emerald-950' : 'text-slate-600'
            }`}
          >
            GARDEN
            <br />
            &amp; PETS
            {!ew.garden && (
              <span className="flex items-center justify-center text-[5.5px] text-amber-700">
                <Lock className="h-2 w-2" />
              </span>
            )}
          </span>
        </button>

        {/* 10. SOUTH CAFE PATIO & FOUNTAIN (x: -22.2..11.9, z: 9.2..19.4) */}
        <button
          type="button"
          onClick={() => onGoToWing('plaza')}
          title={ew.cafe ? 'Jump to Cafe Patio & Fountain' : 'Expand Cafe Patio'}
          aria-label={ew.cafe ? 'Cafe Patio and Fountain' : 'Expand Cafe Patio'}
          className={`absolute cursor-pointer rounded border transition ${
            ew.cafe
              ? 'border-emerald-600/60 bg-emerald-100/90 hover:bg-emerald-200'
              : 'border-dashed border-amber-600 bg-slate-200/90 hover:bg-amber-100'
          }`}
          style={{ left: '19.7%', top: '71.0%', width: '44.0%', height: '27.4%' }}
        >
          <span
            className={`block pt-1 text-center text-[6.5px] font-black tracking-wider ${
              ew.cafe ? 'text-emerald-900' : 'text-slate-600'
            }`}
          >
            {ew.cafe ? 'CAFE PATIO & FOUNTAIN' : 'CAFE PATIO (EXPAND)'}
          </span>
        </button>

        {/* Warehouse Stock Bays */}
        {miniMap.warehouseBays.map((bay) => {
          const pt = normalizeStoreCoord(bay.x, bay.z);
          const empty = bay.stock <= 0;
          return (
            <div
              key={`bay-${bay.id}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-[2px] border border-slate-900"
              style={{
                left: `${pt.nx * 100}%`,
                top: `${pt.nz * 100}%`,
                width: 6,
                height: 6,
                backgroundColor: empty ? '#ef4444' : bay.accentHex,
                opacity: 0.92,
              }}
            />
          );
        })}

        {/* Unlocked Shelves (Color-coded by Stock Health) */}
        {miniMap.shelves.map((shelf) => {
          const pt = normalizeStoreCoord(shelf.x, shelf.z);
          const statusColor =
            shelf.status === 'empty'
              ? '#ef4444'
              : shelf.status === 'low'
                ? '#f59e0b'
                : '#10b981';
          return (
            <div
              key={`shelf-${shelf.id}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900 shadow-sm"
              style={{
                left: `${pt.nx * 100}%`,
                top: `${pt.nz * 100}%`,
                width: shelf.isArtisan ? 7 : 8,
                height: shelf.isArtisan ? 7 : 8,
                backgroundColor: statusColor,
              }}
            />
          );
        })}

        {/* Checkout Lanes */}
        {miniMap.checkouts.map((lane, idx) => {
          const pt = normalizeStoreCoord(lane.x, lane.z);
          return (
            <div
              key={`co-${idx}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border border-slate-900"
              style={{
                left: `${pt.nx * 100}%`,
                top: `${pt.nz * 100}%`,
                width: 9,
                height: 5,
                backgroundColor: lane.hasCash
                  ? '#22c55e'
                  : lane.hasCustomer
                    ? '#facc15'
                    : '#0f766e',
              }}
            />
          );
        })}

        {/* 7 Passive Mall Attraction Generators */}
        {miniMap.generatorDots.map((gen) => {
          const pt = normalizeStoreCoord(gen.x, gen.z);
          return (
            <div
              key={`gen-${gen.id}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border border-white shadow"
              style={{
                left: `${pt.nx * 100}%`,
                top: `${pt.nz * 100}%`,
                width: 8,
                height: 8,
                backgroundColor: gen.hasCash ? '#22c55e' : '#7c3aed',
              }}
            />
          );
        })}

        {/* Delivery Rush Golden Pallets */}
        {miniMap.deliveryPallets.map((p, idx) => {
          const pt = normalizeStoreCoord(p.x, p.z);
          return (
            <div
              key={`pal-${idx}`}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rotate-45 border border-slate-950 bg-amber-400"
              style={{
                left: `${pt.nx * 100}%`,
                top: `${pt.nz * 100}%`,
                width: 7,
                height: 7,
              }}
            />
          );
        })}

        {/* Mystery Booster Crate */}
        {miniMap.mysteryCrate &&
          (() => {
            const pt = normalizeStoreCoord(miniMap.mysteryCrate.x, miniMap.mysteryCrate.z);
            return (
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded border border-white bg-fuchsia-600 shadow"
                style={{
                  left: `${pt.nx * 100}%`,
                  top: `${pt.nz * 100}%`,
                  width: 8,
                  height: 8,
                }}
              />
            );
          })()}

        {/* Active Shoplifter Alert Dot */}
        {miniMap.thiefPos &&
          (() => {
            const pt = normalizeStoreCoord(miniMap.thiefPos.x, miniMap.thiefPos.z);
            return (
              <div
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600 shadow"
                style={{
                  left: `${pt.nx * 100}%`,
                  top: `${pt.nz * 100}%`,
                  width: 10,
                  height: 10,
                }}
              />
            );
          })()}

        {/* Live Manager Directional Arrow */}
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${playerPt.nx * 100}%`,
            top: `${playerPt.nz * 100}%`,
            transform: `translate(-50%, -50%) rotate(${arrowDeg}deg)`,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M8 1 L14 14 L8 11 L2 14 Z"
              fill="#0ea5e9"
              stroke="#0f172a"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Compact Legend Footer */}
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-2 py-1 text-[9px] font-extrabold text-slate-700">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full border border-slate-900 bg-emerald-500" />
          Stocked
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full border border-slate-900 bg-amber-500" />
          Low
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-sm border border-slate-900 bg-violet-600" />
          Cash Hub
        </span>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden sm:block">{mapCard}</div>

      <div className="sm:hidden">
        {mobileOpen ? (
          mapCard
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open Store Map"
            className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-white px-2.5 py-1.5 text-[10px] font-black text-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5"
          >
            <MapIcon className="h-3.5 w-3.5 text-teal-600" />
            <span>MAP</span>
          </button>
        )}
      </div>
    </>
  );
};
