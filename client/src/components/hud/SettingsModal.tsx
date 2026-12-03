import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';

export const SettingsModal: React.FC = () => {
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setShowcaseOpen = useGameStore((s) => s.setShowcaseOpen);
  const resetSaveData = useGameStore((s) => s.resetSaveData);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const setTouchControlsMode = useGameStore((s) => s.setTouchControlsMode);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);

  // PWA Install App state
  const deferredInstallPrompt = useGameStore((s) => s.deferredInstallPrompt);
  const isAppInstalled = useGameStore((s) => s.isAppInstalled);
  const promptInstallApp = useGameStore((s) => s.promptInstallApp);
  const [installHelpMsg, setInstallHelpMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // App Updates state
  const installedVersion = useGameStore((s) => s.installedVersion);
  const latestVersion = useGameStore((s) => s.latestVersion);
  const updateAvailable = useGameStore((s) => s.updateAvailable);
  const autoUpdateEnabled = useGameStore((s) => s.autoUpdateEnabled);
  const setAutoUpdateEnabled = useGameStore((s) => s.setAutoUpdateEnabled);
  const checkingUpdate = useGameStore((s) => s.checkingUpdate);
  const checkForUpdates = useGameStore((s) => s.checkForUpdates);
  const installUpdateNow = useGameStore((s) => s.installUpdateNow);

  if (!settingsOpen) return null;

  const handleInstallApp = async () => {
    const res = await promptInstallApp();
    if (res === 'unavailable') {
      setInstallHelpMsg(
        'Use your browser menu ("Add to Home Screen" on mobile or "Install Winding Works" in Chrome/Edge address bar).'
      );
    } else {
      setInstallHelpMsg(null);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="max-w-md w-full rounded-3xl bg-[#1c1411] border border-amber-500/40 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-amber-500/20">
          <div className="flex items-center gap-2 text-lg font-black text-amber-100">
            <Settings className="w-5 h-5 text-amber-400" />
            Workshop Settings
          </div>
          <button
            onClick={() => setSettingsOpen(false)}
            className="p-1.5 rounded-lg hover:bg-black/40 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          {/* Audio */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-amber-100">Web Audio Synth</div>
              <div className="text-xs text-amber-200/65">
                Clockwork ticks, chimes, heartbeat & klaxons
              </div>
            </div>
            <button
              onClick={toggleMute}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 ${
                muted ? 'bg-rose-500/25 text-rose-200' : 'bg-emerald-500/25 text-emerald-200'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          {/* Graphics Quality */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-amber-100 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Graphics Quality
              </div>
              <div className="text-xs text-amber-200/65">Performance recommended for phones &amp; tablets</div>
            </div>
            <div className="flex rounded-xl overflow-hidden border border-amber-500/30 text-xs font-bold">
              {(['high', 'performance'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => setGraphicsQuality(q)}
                  className={`px-2.5 py-1 capitalize ${
                    graphicsQuality === q
                      ? 'bg-amber-500 text-black'
                      : 'bg-black/40 text-amber-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Touch Controls */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-amber-100">Touch Controls</div>
              <div className="text-xs text-amber-200/65">Floating stick, pinch zoom &amp; tap-toggle Run/Extract</div>
            </div>
            <div className="flex rounded-xl overflow-hidden border border-amber-500/30 text-xs font-bold">
              {(['auto', 'on', 'off'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setTouchControlsMode(m)}
                  className={`px-2.5 py-1 uppercase ${
                    touchControlsMode === m
                      ? 'bg-amber-500 text-black'
                      : 'bg-black/40 text-amber-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* App Updates & Install App Section */}
          <div className="pt-3 border-t border-amber-500/20">
            <div className="font-bold text-amber-100 mb-2">App Updates & Install</div>
            <div className="rounded-2xl bg-black/35 border border-amber-500/20 p-3 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-amber-200/70">Installed Version</span>
                <span className="font-mono font-bold text-amber-100">v{installedVersion}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-200/70">Latest Deployed</span>
                <span className="font-mono font-bold text-emerald-300">v{latestVersion}</span>
              </div>

              <label className="flex items-center justify-between cursor-pointer pt-1">
                <span className="text-amber-100 font-semibold">Auto-Update when idle</span>
                <input
                  type="checkbox"
                  checked={autoUpdateEnabled}
                  onChange={(e) => setAutoUpdateEnabled(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>

              <div className="flex items-center gap-2 pt-1">
                <button
                  disabled={checkingUpdate}
                  onClick={() => checkForUpdates(true)}
                  className="flex-1 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {checkingUpdate ? 'Checking...' : 'Check Updates'}
                </button>
                {updateAvailable && (
                  <button
                    onClick={installUpdateNow}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold"
                  >
                    Install Update
                  </button>
                )}
              </div>

              {/* Install App (PWA) Button */}
              <div className="pt-2 border-t border-amber-500/15">
                {isAppInstalled ? (
                  <div className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 font-bold inline-flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    App Installed (Standalone)
                  </div>
                ) : (
                  <button
                    onClick={handleInstallApp}
                    className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-black inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Download className="w-4 h-4" />
                    {deferredInstallPrompt ? 'Install App' : 'Install App (PWA)'}
                  </button>
                )}
                {installHelpMsg && (
                  <p className="mt-1.5 text-[11px] text-amber-200/75 leading-snug">
                    {installHelpMsg}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 3D Character Showcase & Save Management */}
          <div className="pt-3 border-t border-amber-500/20 flex flex-wrap gap-2">
            <button
              onClick={() => {
                setSettingsOpen(false);
                setShowcaseOpen(true);
              }}
              className="flex-1 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-amber-100 font-bold text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-amber-300" />
              3D Character Showcase
            </button>
            <button
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  setTimeout(() => setConfirmReset(false), 3000);
                } else {
                  resetSaveData();
                  setConfirmReset(false);
                }
              }}
              className={`py-2 px-3 rounded-xl border font-bold text-xs inline-flex items-center justify-center gap-1.5 ${
                confirmReset
                  ? 'bg-rose-600 border-rose-300 text-white'
                  : 'bg-black/40 border-rose-500/30 text-rose-200 hover:bg-rose-950/50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmReset ? 'Tap Again to Reset Save' : 'Reset Save'}
            </button>
          </div>

          {/* Controls Summary */}
          <div className="pt-2 text-xs text-amber-200/70 leading-relaxed">
            <strong>Controls:</strong> <code>WASD</code> Camera-Relative Move •{' '}
            <code>Right-Drag</code> or <code>L</code> Look • <code>Scroll</code> Zoom •{' '}
            <code>Shift</code> Sprint • <code>C / Ctrl</code> Crouch • <code>E</code> Crank •{' '}
            <code>Space</code> Skill Check • <code>Q</code> Ability • <code>1/2/3</code> Items
          </div>
        </div>
      </div>
    </div>
  );
};
