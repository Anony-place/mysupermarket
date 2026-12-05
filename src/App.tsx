import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import {
  DailyPerkId,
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
import { DaySummaryModal } from './ui/DaySummaryModal';
import { PrizeWheelModal } from './ui/PrizeWheelModal';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HUDState | null>(null);
  const [officeOpen, setOfficeOpen] = useState(false);
  const [officeTab, setOfficeTab] = useState<ManagementTab>('inventory');
  const [prizeWheelOpen, setPrizeWheelOpen] = useState(false);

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
      onPrizeWheelTriggered: () => {
        setOfficeOpen(false);
        setPrizeWheelOpen(true);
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

  const handlePlay = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleTogglePause = useCallback(() => {
    setOfficeOpen(false);
    setPrizeWheelOpen(false);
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

  const handleBuyCrate = useCallback((deptId: DepartmentId) => {
    engineRef.current?.buyWholesaleCrate(deptId);
  }, []);

  const handleSetPriceTier = useCallback((deptId: DepartmentId, tier: PriceTier) => {
    engineRef.current?.setDepartmentPriceTier(deptId, tier);
  }, []);

  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    engineRef.current?.buyUpgrade(key);
  }, []);

  const handleBuyExpansionPlot = useCallback((plotId: MarketZoneId) => {
    engineRef.current?.buyExpansionPlot(plotId);
  }, []);

  const handleHireStaff = useCallback((zoneId: MarketZoneId) => {
    engineRef.current?.hireEmployeeFromOffice(zoneId);
  }, []);

  const handleClaimAchievement = useCallback((id: string) => {
    engineRef.current?.claimAchievementById(id);
  }, []);

  const handleClaimQuest = useCallback((questId: string) => {
    engineRef.current?.claimQuestById(questId);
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

  const handleSelectDailyPerk = useCallback((perkId: DailyPerkId) => {
    engineRef.current?.selectDailyPerk(perkId);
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

  const handleSpinPrizeWheel = useCallback(() => {
    return engineRef.current?.spinPrizeWheel() ?? null;
  }, []);

  const handleReset = useCallback(() => {
    setOfficeOpen(false);
    setPrizeWheelOpen(false);
    engineRef.current?.resetStoreProgress();
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-sky-100">
      <div ref={containerRef} data-testid="game-canvas-container" className="h-full w-full touch-none" />

      {hud && hud.phase === 'title' && <TitleScreen hud={hud} onPlay={handlePlay} />}

      {hud && hud.phase === 'playing' && (
        <HUD
          hud={hud}
          onOpenOfficeTab={(tab) => {
            setPrizeWheelOpen(false);
            setOfficeTab(tab);
            setOfficeOpen(true);
          }}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onGoToWing={handleGoToWing}
          onWarpNextExpansion={handleWarpNextExpansion}
          onSkipTutorial={handleSkipTutorial}
          onClaimQuest={handleClaimQuest}
          onOpenPrizeWheel={() => {
            setOfficeOpen(false);
            setPrizeWheelOpen(true);
          }}
          onTriggerDash={handleTriggerDash}
          onToggleScooter={handleToggleScooter}
        />
      )}

      {hud && officeOpen && hud.phase === 'playing' && (
        <ManagementModal
          hud={hud}
          initialTab={officeTab}
          onClose={() => setOfficeOpen(false)}
          onBuyCrate={handleBuyCrate}
          onSetPriceTier={handleSetPriceTier}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyExpansionPlot={handleBuyExpansionPlot}
          onGoToWing={handleGoToWing}
          onHireStaff={handleHireStaff}
          onClaimAchievement={handleClaimAchievement}
          onClaimQuest={handleClaimQuest}
          onTravelWorld={handleTravelWorld}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBuyOrEquipPet={handleBuyOrEquipPet}
          onBuyOrEquipTheme={handleBuyOrEquipTheme}
        />
      )}

      {hud && prizeWheelOpen && hud.phase === 'playing' && (
        <PrizeWheelModal
          ready={hud.prizeWheelReady}
          cooldownSec={hud.prizeWheelCooldownSec}
          worldMultiplier={hud.activeWorldMultiplier}
          onSpin={handleSpinPrizeWheel}
          onClose={() => setPrizeWheelOpen(false)}
        />
      )}

      {hud && hud.phase === 'day_summary' && hud.daySummary && (
        <DaySummaryModal
          report={hud.daySummary}
          onSelectPerk={handleSelectDailyPerk}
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
    </div>
  );
}

export default App;
