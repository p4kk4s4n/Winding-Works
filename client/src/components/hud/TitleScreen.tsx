import React, { useEffect, useState } from 'react';
import { Play, Settings, Sparkles, Users, Wifi, Zap } from 'lucide-react';
import { APP_VERSION, useGameStore } from '../../store/useGameStore';

export const TitleScreen: React.FC = () => {
  const progression = useGameStore((s) => s.progression);
  const lanInfo = useGameStore((s) => s.lanInfo);
  const fetchLanInfo = useGameStore((s) => s.fetchLanInfo);
  const connectAndJoin = useGameStore((s) => s.connectAndJoin);
  const setHasActiveFormInput = useGameStore((s) => s.setHasActiveFormInput);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);

  const [name, setName] = useState(progression.playerName || 'Tinker');

  useEffect(() => {
    fetchLanInfo();
  }, [fetchLanInfo]);

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full bg-[radial-gradient(circle_at_top,_#33241c_0%,_#15100e_70%)] p-4 overflow-y-auto">
      <button
        onClick={() => setSettingsOpen(true)}
        className="absolute top-4 right-4 p-2.5 rounded-xl bg-[#1e1714]/90 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20 shadow-lg"
        title="Settings, Install App & Updates"
      >
        <Settings className="w-5 h-5" />
      </button>
      {/* Decorative brass cog header */}
      <div className="max-w-lg w-full rounded-3xl border border-amber-500/30 bg-[#1e1714]/90 backdrop-blur-md shadow-2xl p-6 sm:p-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-wider uppercase mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          Local Wi-Fi 3D Co-Op Survival
        </div>

        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-amber-100 drop-shadow">
          Winding Works
        </h1>
        <p className="mt-2 text-sm text-amber-200/75">
          Wind the Dynamo Cores, outsmart the Unraveled, and catch the Brass Service Lift before the gates slam shut.
        </p>

        {/* Progression quick pill */}
        <div className="mt-4 flex items-center justify-center gap-4 text-xs text-amber-200/80">
          <span className="px-3 py-1 rounded-full bg-black/35 border border-amber-500/20">
            Spark Shards: <strong className="text-amber-300">{progression.sparkShards}</strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-black/35 border border-amber-500/20">
            Deepest Floor: <strong className="text-emerald-300">{progression.deepestFloor}</strong>
          </span>
        </div>

        {/* Name Input */}
        <div className="mt-6 text-left">
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300/80 mb-1.5">
            Your Workshop Name
          </label>
          <input
            type="text"
            maxLength={16}
            value={name}
            onFocus={() => setHasActiveFormInput(true)}
            onBlur={() => setHasActiveFormInput(false)}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter nickname..."
            className="w-full px-4 py-3 rounded-xl bg-black/45 border border-amber-500/35 text-amber-50 placeholder-amber-200/40 focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Primary Launch Actions */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => connectAndJoin(name, true)}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1b120d] font-bold shadow-lg shadow-amber-900/30 transition active:scale-95"
          >
            <Zap className="w-4 h-4" />
            Solo Quick-Test
          </button>

          <button
            onClick={() => connectAndJoin(name, false)}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-950/40 transition active:scale-95"
          >
            <Users className="w-4 h-4" />
            Enter Workshop Lobby
          </button>
        </div>

        <p className="mt-2.5 text-[11px] text-amber-200/55">
          <strong>Solo Quick-Test</strong> launches straight into Floor 1 with 2 AI Bot teammates.
        </p>

        {/* LAN Join Footer */}
        <div className="mt-6 pt-4 border-t border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-amber-200/75">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            Mode:{' '}
            <code className="px-2 py-0.5 rounded bg-black/40 text-amber-300 font-mono">
              {lanInfo ? lanInfo.url : 'Solo / PWA Ready'}
            </code>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-200/50">
            <Play className="w-3 h-3" /> v{APP_VERSION}
          </span>
        </div>
      </div>
    </div>
  );
};
