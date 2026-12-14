import React, { Suspense, useEffect, useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { AppErrorBoundary } from './components/ErrorBoundary';
import { CardVoteOverlay } from './components/hud/CardVoteOverlay';
import { GameplayHUD } from './components/hud/GameplayHUD';
import { LobbyHUD } from './components/hud/LobbyHUD';
import { OfflinePairingModal } from './components/hud/OfflinePairingModal';
import { RunSummaryModal } from './components/hud/RunSummaryModal';
import { SettingsModal } from './components/hud/SettingsModal';
import { ShopOverlay } from './components/hud/ShopOverlay';
import { SkillCheckOverlay } from './components/hud/SkillCheckOverlay';
import { TitleScreen } from './components/hud/TitleScreen';
import { TouchControls } from './components/hud/TouchControls';
import { useGameStore } from './store/useGameStore';

const GameScene = React.lazy(() =>
  import('./components/scene/GameScene').then((m) => ({ default: m.GameScene }))
);
const CharacterShowcase = React.lazy(() =>
  import('./components/scene/CharacterShowcase').then((m) => ({
    default: m.CharacterShowcase,
  }))
);

const SceneLoadingOverlay: React.FC = () => (
  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_top,_#2c1f18_0%,_#120e0d_75%)] text-center p-6">
    <div className="w-10 h-10 rounded-full border-4 border-amber-500/30 border-t-amber-400 animate-spin mb-3" />
    <div className="text-base font-black text-amber-100">Entering Toy Workshop...</div>
    <div className="text-xs text-amber-200/70 mt-1">Warming up brass gears &amp; lantern light</div>
  </div>
);

export const App: React.FC = () => {
  const joined = useGameStore((s) => s.joined);
  const snapshot = useGameStore((s) => s.snapshot);
  const showcaseOpen = useGameStore((s) => s.showcaseOpen);
  const checkForUpdates = useGameStore((s) => s.checkForUpdates);
  const initPwaListeners = useGameStore((s) => s.initPwaListeners);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const markTouchDetected = useGameStore((s) => s.markTouchDetected);

  const [isNarrowPortrait, setIsNarrowPortrait] = useState(false);
  const [portraitTipDismissed, setPortraitTipDismissed] = useState(false);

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
    const onTouch = () => markTouchDetected();
    const updateOrientation = () => {
      setIsNarrowPortrait(
        window.innerWidth < 600 && window.innerHeight > window.innerWidth
      );
    };
    updateOrientation();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('resize', updateOrientation);
    return () => {
      cleanupPwa();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('resize', updateOrientation);
    };
  }, [checkForUpdates, initPwaListeners, markTouchDetected]);

  return (
    <AppErrorBoundary scope="app">
      {showcaseOpen ? (
        <Suspense fallback={<SceneLoadingOverlay />}>
          <CharacterShowcase />
        </Suspense>
      ) : !joined || !snapshot ? (
        <div className="w-full h-[100dvh] overflow-hidden">
          <TitleScreen />
          <OfflinePairingModal />
          <SettingsModal />
        </div>
      ) : (
        <div className="relative w-full h-[100dvh] overflow-hidden bg-[#120e0d] touch-none">
          <AppErrorBoundary
            scope="scene"
            onSwitchPerformance={() => setGraphicsQuality('performance')}
          >
            <Suspense fallback={<SceneLoadingOverlay />}>
              <GameScene />
            </Suspense>
          </AppErrorBoundary>

          {snapshot.phase === 'lobby' ? <LobbyHUD /> : <GameplayHUD />}

          {isNarrowPortrait && !portraitTipDismissed && (
            <div className="pointer-events-auto absolute top-[6.8rem] left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-[#1a1310]/94 border border-amber-400/45 px-3 py-1 text-[11px] font-bold text-amber-100 shadow-lg whitespace-nowrap">
              <Smartphone className="w-3.5 h-3.5 text-amber-400 rotate-90 shrink-0" />
              <span>Rotate to Landscape for a wider view</span>
              <button
                type="button"
                onClick={() => setPortraitTipDismissed(true)}
                aria-label="Dismiss rotate tip"
                className="p-0.5 rounded-full hover:bg-white/10 text-amber-200/80"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <SkillCheckOverlay />
          <CardVoteOverlay />
          <ShopOverlay />
          <RunSummaryModal />
          <OfflinePairingModal />
          <TouchControls />
          <SettingsModal />
        </div>
      )}
    </AppErrorBoundary>
  );
};

export default App;
