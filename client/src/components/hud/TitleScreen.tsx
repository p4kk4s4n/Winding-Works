import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Play,
  QrCode,
  Radio,
  Server,
  Settings,
  Sparkles,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { APP_VERSION, useGameStore } from '../../store/useGameStore';

export const TitleScreen: React.FC = () => {
  const progression = useGameStore((s) => s.progression);
  const lanInfo = useGameStore((s) => s.lanInfo);
  const customLanUrl = useGameStore((s) => s.customLanUrl);
  const connectingStatus = useGameStore((s) => s.connectingStatus);
  const connectionError = useGameStore((s) => s.connectionError);
  const clearConnectionError = useGameStore((s) => s.clearConnectionError);
  const fetchLanInfo = useGameStore((s) => s.fetchLanInfo);
  const connectAndJoin = useGameStore((s) => s.connectAndJoin);
  const hostLanRoom = useGameStore((s) => s.hostLanRoom);
  const joinLanRoom = useGameStore((s) => s.joinLanRoom);
  const hostWebRtcRoom = useGameStore((s) => s.hostWebRtcRoom);
  const joinWebRtcRoom = useGameStore((s) => s.joinWebRtcRoom);
  const hostOfflineQrRoom = useGameStore((s) => s.hostOfflineQrRoom);
  const openOfflineGuestModal = useGameStore((s) => s.openOfflineGuestModal);
  const connectToLanServer = useGameStore((s) => s.connectToLanServer);
  const setHasActiveFormInput = useGameStore((s) => s.setHasActiveFormInput);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setShowcaseOpen = useGameStore((s) => s.setShowcaseOpen);

  const [name, setName] = useState(progression.playerName || 'Tinker');
  const [roomInput, setRoomInput] = useState('');
  const [lanUrlInput, setLanUrlInput] = useState(customLanUrl || '');
  const [showLanBox, setShowLanBox] = useState(false);

  useEffect(() => {
    fetchLanInfo();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setRoomInput(roomParam.toUpperCase().slice(0, 6));
    }
  }, [fetchLanInfo]);

  const busy = Boolean(connectingStatus);

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full bg-[radial-gradient(circle_at_top,_#33241c_0%,_#15100e_70%)] p-4 overflow-y-auto">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={() => setShowcaseOpen(true)}
          className="px-3 py-2 rounded-xl bg-[#1e1714]/90 border border-amber-500/35 text-xs font-bold text-amber-200 hover:bg-amber-500/20 shadow-lg inline-flex items-center gap-1.5"
          title="Inspect 3D Characters & Unraveled Variants"
        >
          <Eye className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">3D Showcase</span>
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="p-2.5 rounded-xl bg-[#1e1714]/90 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20 shadow-lg"
          title="Settings, Install App & Updates"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      <div className="max-w-lg w-full rounded-3xl border border-amber-500/30 bg-[#1e1714]/90 backdrop-blur-md shadow-2xl p-5 sm:p-7 text-center my-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-wider uppercase mb-2.5">
          <Sparkles className="w-3.5 h-3.5" />
          Co-Op Toy Workshop Survival
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-amber-100 drop-shadow">
          Winding Works
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-amber-200/75">
          Wind the Dynamo Cores, outsmart the Unraveled, and catch the Brass Service Lift before the gates slam shut.
        </p>

        {/* Progression quick pill */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs text-amber-200/80">
          <span className="px-3 py-1 rounded-full bg-black/35 border border-amber-500/20">
            Spark Shards:{' '}
            <strong className="text-amber-300">
              {progression.sparkShards.toLocaleString()}
            </strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-black/35 border border-amber-500/20">
            Best Floor:{' '}
            <strong className="text-emerald-300">{progression.deepestFloor}</strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-black/35 border border-amber-500/20">
            Keepsakes:{' '}
            <strong className="text-sky-300">{progression.unlockedCharacters.length}/8</strong>
          </span>
        </div>

        {/* Name Input */}
        <div className="mt-4 text-left">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-amber-300/80 mb-1">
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
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/45 border border-amber-500/35 text-amber-50 placeholder-amber-200/40 focus:outline-none focus:border-amber-400 text-sm"
          />
        </div>

        {connectionError && (
          <div className="mt-3 rounded-xl bg-rose-950/80 border border-rose-400/50 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2 text-left">
            <span>{connectionError}</span>
            <button
              onClick={clearConnectionError}
              className="text-[11px] underline shrink-0 font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {connectingStatus && (
          <div className="mt-3 rounded-xl bg-sky-950/75 border border-sky-400/40 px-3 py-2 text-xs font-bold text-sky-200 animate-pulse">
            {connectingStatus}
          </div>
        )}

        {/* One-tap join banner when opened via ?room=XXXX QR link */}
        {roomInput.trim().length >= 4 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              lanInfo
                ? joinLanRoom(roomInput, name)
                : joinWebRtcRoom(roomInput, name)
            }
            className="mt-3 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-[#081512] font-black text-xs sm:text-sm shadow-lg"
          >
            Join Room {roomInput.trim()} ({lanInfo ? 'Offline LAN Wi-Fi' : 'Co-Op Invite'})
          </button>
        )}

        {/* Primary Launch Actions */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            disabled={busy}
            onClick={() => connectAndJoin(name, true)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-[#1b120d] font-bold shadow-lg shadow-amber-900/30 transition active:scale-95 text-sm"
          >
            <Zap className="w-4 h-4" />
            Solo Quick-Test
          </button>

          <button
            disabled={busy}
            onClick={() => connectAndJoin(name, false)}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold shadow-lg shadow-emerald-950/40 transition active:scale-95 text-sm"
          >
            <Users className="w-4 h-4" />
            {lanInfo ? 'Join Main LAN Lobby' : 'Workshop Lobby'}
          </button>
        </div>

        {/* 100% Internetless Wi-Fi Co-Op Room (Up to 4 Devices) */}
        <div className="mt-4 rounded-2xl bg-black/35 border border-emerald-400/35 p-3 text-left space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-300 uppercase tracking-wider">
              <Wifi className="w-3.5 h-3.5" />
              {lanInfo ? 'Offline Wi-Fi LAN Room' : 'Offline Wi-Fi Room (QR Pair)'}
            </span>
            <span className="text-[10px] text-emerald-200/75 font-semibold">
              No Internet • Up to 4 Devices
            </span>
          </div>

          {lanInfo ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => hostLanRoom(name)}
                className="sm:col-span-6 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#081512] font-black text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <QrCode className="w-4 h-4" />
                Host LAN Room (Code + QR)
              </button>

              <div className="sm:col-span-6 flex gap-1.5">
                <input
                  type="text"
                  maxLength={6}
                  value={roomInput}
                  onFocus={() => setHasActiveFormInput(true)}
                  onBlur={() => setHasActiveFormInput(false)}
                  onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/55 border border-emerald-400/35 text-amber-50 placeholder-amber-200/35 font-mono font-bold text-xs tracking-widest uppercase focus:outline-none focus:border-emerald-300"
                />
                <button
                  type="button"
                  disabled={busy || roomInput.trim().length < 4}
                  onClick={() => joinLanRoom(roomInput, name)}
                  className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-black font-black text-xs shrink-0"
                >
                  Join
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void hostOfflineQrRoom(name)}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#081512] font-black text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <QrCode className="w-4 h-4" />
                Host Offline QR Room
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => openOfflineGuestModal(name)}
                className="py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white font-black text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <Camera className="w-4 h-4" />
                Join Offline QR
              </button>
            </div>
          )}
        </div>

        {/* Online Co-Op Room (Needs Internet Signaling for 4-Letter Code across anywhere) */}
        {!lanInfo && (
          <div className="mt-2.5 rounded-2xl bg-black/30 border border-sky-400/25 p-3 text-left">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-sky-300 uppercase tracking-wider">
                <Radio className="w-3.5 h-3.5" /> Online Co-Op Room
              </span>
              <span className="text-[10px] text-amber-200/60">Needs Internet</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <button
                disabled={busy}
                onClick={() => hostWebRtcRoom(name)}
                className="sm:col-span-6 py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-[#0c161d] font-black text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <Wifi className="w-4 h-4" />
                Host Online Code
              </button>

              <div className="sm:col-span-6 flex gap-1.5">
                <input
                  type="text"
                  maxLength={6}
                  value={roomInput}
                  onFocus={() => setHasActiveFormInput(true)}
                  onBlur={() => setHasActiveFormInput(false)}
                  onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-black/55 border border-sky-400/35 text-amber-50 placeholder-amber-200/35 font-mono font-bold text-xs tracking-widest uppercase focus:outline-none focus:border-sky-300"
                />
                <button
                  disabled={busy || roomInput.trim().length < 4}
                  onClick={() => joinWebRtcRoom(roomInput, name)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-black text-xs shrink-0"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Optional Local LAN Node.js Server Connector */}
        <div className="mt-2.5 text-left">
          <button
            type="button"
            onClick={() => setShowLanBox((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-black/25 hover:bg-black/40 border border-amber-500/20 text-[11px] font-semibold text-amber-200/80"
          >
            <span className="inline-flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-amber-400" />
              Local Node.js Wi-Fi Server (Optional Custom IP)
            </span>
            {showLanBox ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showLanBox && (
            <div className="mt-1.5 p-2.5 rounded-xl bg-black/40 border border-amber-500/20 space-y-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={lanUrlInput}
                  onFocus={() => setHasActiveFormInput(true)}
                  onBlur={() => setHasActiveFormInput(false)}
                  onChange={(e) => setLanUrlInput(e.target.value)}
                  placeholder="http://192.168.1.42:3000"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/55 border border-amber-500/30 text-amber-100 text-xs font-mono"
                />
                <button
                  disabled={busy}
                  onClick={() => connectToLanServer(lanUrlInput, name, false)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#1b120d] font-bold text-xs shrink-0"
                >
                  Connect
                </button>
              </div>
              <p className="text-[10px] text-amber-200/65 leading-snug">
                Run <code>Start-WiFi-Host.bat</code> on Windows to host a dedicated LAN server on port <code>3000</code>, then enter the host IP above (or use <strong>Host Room</strong> above without a server).
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-amber-200/75">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            Mode:{' '}
            <code className="px-2 py-0.5 rounded bg-black/40 text-amber-300 font-mono">
              {lanInfo ? lanInfo.url : 'WebRTC Co-Op & Solo Ready'}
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
