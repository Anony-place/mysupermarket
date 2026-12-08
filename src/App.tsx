import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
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
} from './game/types';
import { TitleScreen } from './ui/TitleScreen';
import { HUD } from './ui/HUD';
import { ManagementModal, ManagementTab } from './ui/ManagementModal';
import { PauseModal } from './ui/PauseModal';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDState | null>(null);
  const [officeOpen, setOfficeOpen] = useState(false);
  const [officeTab, setOfficeTab] = useState<ManagementTab>('plots');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new GameEngine(el, {
      onHUDUpdate: (snapshot) => {
        document.body.dataset.state = snapshot.phase;
        setHud(snapshot);
      },
      onBoothTriggered: (tab) => {
        setOfficeTab(tab);
        setOfficeOpen(true);
      },
    });
    engineRef.current = engine;

    // Support ?autostart=1 for instant gameplay entry & automated verification
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMenuOpen(officeOpen);
  }, [officeOpen]);

  const handlePlay = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleTogglePause = useCallback(() => {
    setOfficeOpen(false);
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!hud) return;
    engineRef.current?.setMuted(!hud.muted);
  }, [hud]);

  const handleToggleMusic = useCallback(() => {
    if (!hud) return;
    engineRef.current?.setMusicEnabled(!hud.musicEnabled);
  }, [hud]);

  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    engineRef.current?.buyUpgrade(key);
  }, []);

  const handleBuyExpansionPlot = useCallback((plotId: MarketZoneId) => {
    engineRef.current?.buyExpansionPlot(plotId);
  }, []);

  const handleHireStaff = useCallback((zoneId: MarketZoneId) => {
    engineRef.current?.hireEmployeeFromOffice(zoneId);
  }, []);

  const handleTravelWorld = useCallback((worldId: WorldId) => {
    engineRef.current?.travelToWorld(worldId);
  }, []);

  const handleBuyOrEquipSkin = useCallback((skinId: SkinId) => {
    engineRef.current?.buyOrEquipSkin(skinId);
  }, []);

  const handleBuyOrEquipPet = useCallback((petId: PetId) => {
    engineRef.current?.buyOrEquipPet(petId);
  }, []);

  const handleBuyOrEquipTheme = useCallback((themeId: ThemeId) => {
    engineRef.current?.buyOrEquipTheme(themeId);
  }, []);

  const handleSkipTutorial = useCallback(() => {
    engineRef.current?.skipTutorial();
  }, []);

  const handleGoToWing = useCallback((wing: WingId) => {
    engineRef.current?.goToWing(wing);
  }, []);

  const handleWarpNextExpansion = useCallback(() => {
    engineRef.current?.warpToNextExpansion();
  }, []);

  const handleTriggerDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleToggleScooter = useCallback(() => {
    engineRef.current?.toggleScooter();
  }, []);

  const handleClaimRandomOffer = useCallback(() => {
    engineRef.current?.claimRandomOffer();
  }, []);

  const handleDismissRandomOffer = useCallback(() => {
    engineRef.current?.dismissRandomOffer();
  }, []);

  const handleReset = useCallback(() => {
    setOfficeOpen(false);
    engineRef.current?.resetStoreProgress();
  }, []);

  const handleWatchRewardedBoost = useCallback((kind: 'rush_2x' | 'mega_cash') => {
    void engineRef.current?.triggerRewardedBoost(kind);
  }, []);

  const handleSetPriceTier = useCallback((deptId: DepartmentId, tier: PriceTier) => {
    engineRef.current?.setDepartmentPriceTier(deptId, tier);
  }, []);

  const handleOrderWholesale = useCallback((deptId: DepartmentId) => {
    engineRef.current?.buyWholesaleCrate(deptId);
  }, []);

  const handleSetSpotlight = useCallback((deptId: DepartmentId | null) => {
    engineRef.current?.setSpotlightDepartment(deptId);
  }, []);

  const handleClaimQuest = useCallback((questId: string) => {
    engineRef.current?.claimQuestById(questId);
  }, []);

  const handleClaimAchievement = useCallback((achievementId: string) => {
    engineRef.current?.claimAchievementById(achievementId);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-sky-100">
      <div ref={containerRef} data-testid="game-canvas-container" className="h-full w-full touch-none" />

      {hud && hud.phase === 'title' && <TitleScreen hud={hud} onPlay={handlePlay} />}

      {hud && hud.phase === 'playing' && (
        <HUD
          hud={hud}
          onOpenOfficeTab={(tab) => {
            setOfficeTab(tab);
            setOfficeOpen(true);
          }}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onGoToWing={handleGoToWing}
          onWarpNextExpansion={handleWarpNextExpansion}
          onSkipTutorial={handleSkipTutorial}
          onTriggerDash={handleTriggerDash}
          onToggleScooter={handleToggleScooter}
          onClaimRandomOffer={handleClaimRandomOffer}
          onDismissRandomOffer={handleDismissRandomOffer}
        />
      )}

      {hud && officeOpen && hud.phase === 'playing' && (
        <ManagementModal
          hud={hud}
          initialTab={officeTab}
          onClose={() => setOfficeOpen(false)}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyExpansionPlot={handleBuyExpansionPlot}
          onGoToWing={handleGoToWing}
          onHireStaff={handleHireStaff}
          onTravelWorld={handleTravelWorld}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBuyOrEquipPet={handleBuyOrEquipPet}
          onBuyOrEquipTheme={handleBuyOrEquipTheme}
          onSetPriceTier={handleSetPriceTier}
          onOrderWholesale={handleOrderWholesale}
          onSetSpotlight={handleSetSpotlight}
          onClaimQuest={handleClaimQuest}
          onClaimAchievement={handleClaimAchievement}
          onWatchRewardedBoost={handleWatchRewardedBoost}
        />
      )}

      {hud && hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onReset={handleReset}
        />
      )}

      {hud?.adBusy && (
        <div
          data-testid="ad-loading-overlay"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px]"
        >
          <div className="rounded-2xl border-2 border-slate-900 bg-white px-6 py-4 text-center shadow-[0_6px_0_#0f172a]">
            <div className="text-sm font-black tracking-wide text-slate-900">LOADING AD...</div>
            <div className="mt-1 text-xs font-bold text-slate-600">
              Game paused while ad loads
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
