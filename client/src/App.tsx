import React, { useEffect } from 'react';
import { CardVoteOverlay } from './components/hud/CardVoteOverlay';
import { GameplayHUD } from './components/hud/GameplayHUD';
import { LobbyHUD } from './components/hud/LobbyHUD';
import { RunSummaryModal } from './components/hud/RunSummaryModal';
import { SettingsModal } from './components/hud/SettingsModal';
import { ShopOverlay } from './components/hud/ShopOverlay';
import { SkillCheckOverlay } from './components/hud/SkillCheckOverlay';
import { TitleScreen } from './components/hud/TitleScreen';
import { TouchControls } from './components/hud/TouchControls';
import { GameScene } from './components/scene/GameScene';
import { useGameStore } from './store/useGameStore';

export const App: React.FC = () => {
  const joined = useGameStore((s) => s.joined);
  const snapshot = useGameStore((s) => s.snapshot);
  const checkForUpdates = useGameStore((s) => s.checkForUpdates);
  const initPwaListeners = useGameStore((s) => s.initPwaListeners);

  // Automatic update checks on boot, foreground return, and 15-minute interval
  useEffect(() => {
    const cleanupPwa = initPwaListeners();
    checkForUpdates(false);
    const interval = setInterval(() => checkForUpdates(false), 15 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cleanupPwa();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [checkForUpdates, initPwaListeners]);

  if (!joined || !snapshot) {
    return (
      <div className="w-full h-full">
        <TitleScreen />
        <SettingsModal />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120e0d]">
      <GameScene />
      {snapshot.phase === 'lobby' ? <LobbyHUD /> : <GameplayHUD />}
      <SkillCheckOverlay />
      <CardVoteOverlay />
      <ShopOverlay />
      <RunSummaryModal />
      <TouchControls />
      <SettingsModal />
    </div>
  );
};

export default App;
