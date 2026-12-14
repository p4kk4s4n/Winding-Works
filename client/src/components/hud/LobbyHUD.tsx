import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  Heart,
  Lock,
  QrCode,
  Radio,
  Settings,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  CHARACTERS,
  CHARACTER_LIST,
  ENEMY_ARCHETYPES,
  MAX_PARTY_SIZE,
  TRINKET_LIST,
} from '../../../../shared/gameData';
import type { CharacterId, EnemyType } from '../../../../shared/types';
import { isTouchLayoutActive, useGameStore } from '../../store/useGameStore';
import { copyTextSafe } from '../../utils/clipboard';
import { getCharacterUnlockStatus } from '../../utils/progression';

export const LobbyHUD: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const connectionMode = useGameStore((s) => s.connectionMode);
  const roomCode = useGameStore((s) => s.roomCode);
  const roomShareUrl = useGameStore((s) => s.roomShareUrl);
  const rtcPeerCount = useGameStore((s) => s.rtcPeerCount);
  const myId = useGameStore((s) => s.myId);
  const lanInfo = useGameStore((s) => s.lanInfo);
  const progression = useGameStore((s) => s.progression);
  const equippedTrinkets = useGameStore((s) => s.equippedTrinkets);
  const setCharacter = useGameStore((s) => s.setCharacter);
  const unlockCharacter = useGameStore((s) => s.unlockCharacter);
  const toggleTrinket = useGameStore((s) => s.toggleTrinket);
  const unlockTrinket = useGameStore((s) => s.unlockTrinket);
  const setBots = useGameStore((s) => s.setBots);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setShowcaseOpen = useGameStore((s) => s.setShowcaseOpen);
  const setOfflinePairingOpen = useGameStore((s) => s.setOfflinePairingOpen);
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const detectedTouch = useGameStore((s) => s.detectedTouch);
  const drawerOpen = useGameStore((s) => s.lobbyDrawerOpen);
  const setDrawerOpen = useGameStore((s) => s.setLobbyDrawerOpen);

  const touchActive = isTouchLayoutActive(touchControlsMode, detectedTouch);
  const [isSmallScreen, setIsSmallScreen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const [tab, setTab] = useState<'chars' | 'trinkets' | 'research'>('chars');
  const [inspectCharId, setInspectCharId] = useState<CharacterId>('pip');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onResize = () => setIsSmallScreen(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const mobileMode = touchActive || isSmallScreen;

  useEffect(() => {
    setDrawerOpen(!mobileMode);
  }, [mobileMode, setDrawerOpen]);

  if (!snapshot) return null;
  const me = snapshot.players.find((p) => p.id === myId);
  const activeCharId = me?.characterId ?? 'pip';
  const inspectedChar = CHARACTERS[inspectCharId ?? activeCharId];
  const inspectedStatus = getCharacterUnlockStatus(progression, inspectedChar.id);

  const joinShareTarget =
    roomShareUrl ?? lanInfo?.url ?? `${window.location.origin}${window.location.pathname}`;
  const isRtcHost = connectionMode === 'webrtc_host' && roomCode;
  const isRtcPeer = connectionMode === 'webrtc_peer' && roomCode;
  const isOfflineHost = connectionMode === 'offline_rtc_host' && roomCode;
  const isOfflinePeer = connectionMode === 'offline_rtc_peer' && roomCode;
  const isLanRoom = connectionMode === 'lan' && Boolean(roomCode);
  const humanCount = snapshot.players.filter((p) => !p.isBot).length;
  const maxBots = Math.max(0, MAX_PARTY_SIZE - humanCount);
  const canControlBots =
    connectionMode === 'solo' ||
    connectionMode === 'webrtc_host' ||
    connectionMode === 'offline_rtc_host' ||
    connectionMode === 'lan';

  const copyInvite = () => {
    void copyTextSafe(joinShareTarget);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="pointer-events-none safe-inset absolute inset-0 flex flex-col justify-between p-2.5 sm:p-4 z-20">
      {/* Top Bar: Lobby Status, Lift Countdown, Room Code / QR & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        <div className="pointer-events-auto rounded-2xl bg-[#1a1310]/88 border border-amber-500/35 px-3 py-2 sm:px-4 sm:py-2.5 backdrop-blur-md shadow-xl">
          <div className="flex items-center gap-2 sm:gap-3">
            <div>
              <div className="text-[10px] sm:text-xs uppercase tracking-wider text-amber-300/80 font-semibold">
                {isOfflineHost
                  ? `Offline Wi-Fi Room ${roomCode}`
                  : isOfflinePeer
                    ? `Joined Offline Wi-Fi ${roomCode}`
                    : isRtcHost
                      ? `Hosting Online Room ${roomCode}`
                      : isRtcPeer
                        ? `Joined Online Room ${roomCode}`
                        : isLanRoom
                          ? `Offline LAN Room ${roomCode}`
                          : connectionMode === 'lan'
                            ? 'Local Wi-Fi LAN Lobby'
                            : 'Solo Workshop Hub'}
              </div>
              <div className="text-xs sm:text-sm font-bold text-amber-50">
                Walk into the Brass Service Lift to start!
              </div>
            </div>
            {snapshot.liftCountdown !== null && (
              <div className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-black text-xs sm:text-sm animate-pulse">
                Lift: {Math.ceil(snapshot.liftCountdown)}s
              </div>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2.5 sm:gap-3 text-[11px] sm:text-xs text-amber-200/80">
            <span>
              Players:{' '}
              <strong className="text-amber-100">
                {humanCount}/{MAX_PARTY_SIZE}
              </strong>
            </span>
            <span>
              Shards:{' '}
              <strong className="text-amber-300">
                {progression.sparkShards.toLocaleString()}
              </strong>
            </span>
            <span>
              Best Floor:{' '}
              <strong className="text-emerald-300">{progression.deepestFloor}</strong>
            </span>
          </div>
        </div>

        {/* Right Top: Room Code / QR Join Card + Showcase / Audio / Settings */}
        <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
          {isOfflineHost && (
            <button
              type="button"
              onClick={() => setOfflinePairingOpen(true)}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#081512] font-black text-xs inline-flex items-center gap-1.5 shadow-lg"
              title="Open Offline Wi-Fi QR Pairing for Devices 2-4"
            >
              <QrCode className="w-4 h-4" />
              <span>Pair Wi-Fi Device ({humanCount}/{MAX_PARTY_SIZE})</span>
            </button>
          )}

          {(isRtcHost || connectionMode === 'lan') && (
            <div className="hidden md:flex items-center gap-3 rounded-2xl bg-[#1a1310]/92 border border-sky-400/40 p-2.5 backdrop-blur-md shadow-xl">
              <div className="p-1.5 bg-white rounded-xl">
                <QRCodeSVG value={joinShareTarget} size={64} />
              </div>
              <div className="text-left max-w-[185px]">
                <div className="flex items-center gap-1 text-[11px] font-bold text-sky-300 uppercase">
                  {isRtcHost ? <Radio className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
                  {isRtcHost
                    ? `Room: ${roomCode} (${rtcPeerCount} guests)`
                    : isLanRoom
                      ? `LAN Room: ${roomCode}`
                      : 'Join on Wi-Fi'}
                </div>
                <div className="text-[10px] font-mono text-amber-100 break-all mt-0.5 line-clamp-2">
                  {joinShareTarget}
                </div>
                <button
                  onClick={copyInvite}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 font-bold"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied!' : isRtcHost || isLanRoom ? 'Copy Invite Link' : 'Copy URL'}
                </button>
              </div>
            </div>
          )}

          {/* Compact mobile Room/Invite copy pill */}
          {(isRtcHost || connectionMode === 'lan') && (
            <button
              onClick={copyInvite}
              className="md:hidden px-2.5 py-2 rounded-xl bg-[#1a1310]/90 border border-sky-400/45 text-sky-200 font-bold text-xs inline-flex items-center gap-1"
              title="Copy Join Link"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{roomCode ? roomCode : 'Wi-Fi'}</span>
            </button>
          )}

          <button
            onClick={() => setShowcaseOpen(true)}
            className="p-2.5 rounded-xl bg-[#1a1310]/90 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20"
            title="3D Character Showcase"
          >
            <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            onClick={toggleMute}
            className="p-2.5 rounded-xl bg-[#1a1310]/90 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20"
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2.5 rounded-xl bg-[#1a1310]/90 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20"
            title="Settings & Updates"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Dock: Collapsible Pill on Mobile/Tablet, Full Panel on Desktop or when Expanded */}
      {mobileMode && !drawerOpen ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto self-center mb-1"
        >
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#1a1310]/92 border border-amber-400/50 text-amber-100 font-bold text-xs shadow-2xl backdrop-blur-md active:scale-95 transition"
          >
            <img
              src={`./portraits/${CHARACTERS[activeCharId].id}.jpg`}
              alt={CHARACTERS[activeCharId].name}
              className="w-7 h-7 rounded-lg object-cover border border-amber-400/50"
            />
            <span>Keepsakes &amp; Bots • {CHARACTERS[activeCharId].name}</span>
            <ChevronUp className="w-4 h-4 text-amber-400" />
          </button>
        </div>
      ) : (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto max-w-4xl w-full mx-auto rounded-2xl bg-[#1a1310]/94 border border-amber-500/35 backdrop-blur-md shadow-2xl p-3 max-h-[56dvh] overflow-y-auto touch-pan-y"
        >
          {/* Tabs + Bot Toggle + Mobile Collapse */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-500/20">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setTab('chars')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'chars'
                    ? 'bg-amber-500 text-[#1b120d]'
                    : 'bg-black/30 text-amber-200 hover:bg-black/50'
                }`}
              >
                Keepsakes ({progression.unlockedCharacters.length}/8)
              </button>
              <button
                onClick={() => setTab('trinkets')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'trinkets'
                    ? 'bg-amber-500 text-[#1b120d]'
                    : 'bg-black/30 text-amber-200 hover:bg-black/50'
                }`}
              >
                Trinkets ({equippedTrinkets.length}/2)
              </button>
              <button
                onClick={() => setTab('research')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'research'
                    ? 'bg-amber-500 text-[#1b120d]'
                    : 'bg-black/30 text-amber-200 hover:bg-black/50'
                }`}
              >
                Unraveled Research
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {canControlBots && (
                <>
                  <span className="inline-flex items-center gap-1 text-amber-200/80">
                    <Bot className="w-3.5 h-3.5 text-amber-400" /> Bots:
                  </span>
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      disabled={n > maxBots}
                      onClick={() => setBots(n)}
                      className={`w-7 h-7 rounded-lg font-bold transition disabled:opacity-30 disabled:cursor-not-allowed ${
                        snapshot.botCount === n
                          ? 'bg-emerald-500 text-black'
                          : 'bg-black/40 text-amber-200 hover:bg-black/60'
                      }`}
                      title={
                        n > maxBots
                          ? `Party capped at ${MAX_PARTY_SIZE} (${humanCount} humans already joined)`
                          : `Set ${n} AI bots`
                      }
                    >
                      {n}
                    </button>
                  ))}
                </>
              )}
              {mobileMode && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="ml-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold inline-flex items-center gap-1"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Hide
                </button>
              )}
            </div>
          </div>

          {tab === 'chars' && (
            <div className="mt-2.5 grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* 8 Keepsakes Grid */}
              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CHARACTER_LIST.map((char) => {
                  const status = getCharacterUnlockStatus(progression, char.id);
                  const equipped = activeCharId === char.id;
                  const inspecting = inspectedChar.id === char.id;
                  return (
                    <button
                      key={char.id}
                      onClick={() => {
                        setInspectCharId(char.id);
                        if (status.unlocked) {
                          setCharacter(char.id);
                        }
                      }}
                      className={`relative p-1.5 rounded-xl border text-left transition flex items-center gap-2 ${
                        equipped
                          ? 'border-amber-400 bg-amber-500/20 shadow-inner'
                          : inspecting
                            ? 'border-sky-400/70 bg-sky-500/10'
                            : 'border-amber-500/20 bg-black/30 hover:bg-black/45'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={`./portraits/${char.id}.jpg`}
                          alt={char.name}
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg object-cover border border-amber-400/30 ${
                            !status.unlocked ? 'opacity-45 grayscale' : ''
                          }`}
                        />
                        {!status.unlocked && (
                          <Lock className="w-3.5 h-3.5 text-amber-300 absolute -bottom-1 -right-1 bg-[#1a1310] rounded-full p-0.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-amber-100 truncate">
                            {char.name}
                          </span>
                          <span className="text-[10px] text-rose-300 font-bold flex items-center gap-0.5 shrink-0">
                            {char.hearts}
                            <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                          </span>
                        </div>
                        <div className="text-[10px] truncate">
                          {status.unlocked ? (
                            <span className="text-amber-200/60">{char.abilityName}</span>
                          ) : (
                            <span className="text-amber-300 font-semibold">
                              {(char.unlockCost / 1000).toFixed(0)}k Shards
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Inspected Character Stats & Unlock Card */}
              <div className="md:col-span-5 rounded-xl bg-black/35 border border-amber-500/25 p-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={`./portraits/${inspectedChar.id}.jpg`}
                        alt={inspectedChar.name}
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-amber-400/45 shadow"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-amber-100 truncate">
                          {inspectedChar.name}
                        </h3>
                        <div className="text-[11px] text-amber-300/80 truncate">
                          {inspectedChar.subtitle}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: inspectedChar.hearts }).map((_, i) => (
                        <Heart key={i} className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                      ))}
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-5 gap-1 text-[10px] text-amber-200/85">
                    <StatPill label="Skill" val={inspectedChar.stars.skill} />
                    <StatPill label="Speed" val={inspectedChar.stars.speed} />
                    <StatPill label="Stam" val={inspectedChar.stars.stamina} />
                    <StatPill label="Stealth" val={inspectedChar.stars.stealth} />
                    <StatPill label="Extract" val={inspectedChar.stars.extract} />
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-amber-500/15 text-[11px] text-amber-100/90 space-y-2">
                  <div>
                    <span className="font-bold text-amber-300">{inspectedChar.abilityName}:</span>{' '}
                    {inspectedChar.abilityDescription}
                  </div>

                  {!inspectedStatus.unlocked && (
                    <div className="space-y-1">
                      {inspectedStatus.missingResearch && (
                        <div className="text-[10px] font-bold text-sky-300">
                          {inspectedStatus.missingResearch}
                        </div>
                      )}
                      <button
                        disabled={!inspectedStatus.canUnlock}
                        onClick={() => {
                          if (unlockCharacter(inspectedChar.id)) {
                            setCharacter(inspectedChar.id);
                          }
                        }}
                        className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#1b120d] font-black text-xs inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Unlock {inspectedChar.name} ({inspectedChar.unlockCost.toLocaleString()}{' '}
                        Shards)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'trinkets' && (
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
              {TRINKET_LIST.map((trinket) => {
                const unlocked = progression.unlockedTrinkets.includes(trinket.id);
                const equipped = equippedTrinkets.includes(trinket.id);
                return (
                  <div
                    key={trinket.id}
                    className={`p-2 rounded-xl border text-left flex flex-col justify-between ${
                      equipped
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : 'border-amber-500/20 bg-black/35'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-amber-100">{trinket.name}</div>
                      <div className="text-[10px] text-amber-200/70 mt-0.5 leading-tight">
                        {trinket.description}
                      </div>
                    </div>
                    <div className="mt-2">
                      {unlocked ? (
                        <button
                          onClick={() => toggleTrinket(trinket.id)}
                          className={`w-full py-1 rounded-lg text-[11px] font-bold ${
                            equipped
                              ? 'bg-emerald-500 text-black'
                              : 'bg-amber-500/25 hover:bg-amber-500/40 text-amber-100'
                          }`}
                        >
                          {equipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : (
                        <button
                          disabled={progression.sparkShards < trinket.cost}
                          onClick={() => unlockTrinket(trinket.id)}
                          className="w-full py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 text-amber-200 inline-flex items-center justify-center gap-1"
                        >
                          <Lock className="w-3 h-3" />
                          <Sparkles className="w-3 h-3 text-amber-300" />
                          {trinket.cost.toLocaleString()}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'research' && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['jack', 'hound', 'marionette'] as EnemyType[]).map((type) => {
                const arch = ENEMY_ARCHETYPES[type];
                const pct = progression.research[type] ?? 0;
                const tier25 = pct >= 25;
                const tier50 = pct >= 50;
                const tier100 = pct >= 100;
                return (
                  <div
                    key={type}
                    className="p-2.5 rounded-xl bg-black/35 border border-amber-500/20 flex flex-col gap-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <img
                        src={`./enemies/${type}.jpg`}
                        alt={arch.name}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-rose-400/35"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1 text-xs font-bold text-amber-100">
                          <span className="truncate">{arch.name}</span>
                          <span className="text-sky-300 shrink-0">{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-black/60 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              tier100 ? 'bg-amber-400' : 'bg-sky-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1 text-[9px] font-bold">
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              tier25
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                                : 'bg-black/50 text-amber-200/40'
                            }`}
                          >
                            25% Dossier
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              tier50
                                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                                : 'bg-black/50 text-amber-200/40'
                            }`}
                          >
                            50% +10% Shards
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              tier100
                                ? 'bg-amber-500 text-black'
                                : 'bg-black/50 text-amber-200/40'
                            }`}
                          >
                            100% Master
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-[10px] text-amber-200/75 leading-tight border-t border-amber-500/15 pt-1.5">
                      {tier25 ? (
                        <>
                          <div>{arch.description}</div>
                          <div className="mt-1 text-emerald-300 font-semibold">
                            Tip: {arch.counterTip}
                          </div>
                        </>
                      ) : (
                        <div className="italic text-amber-200/50">
                          Reach 25% Research via Capsules (+3%), Chases (+2%), or Clears (+2%) to decode weaknesses.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const StatPill: React.FC<{ label: string; val: number }> = ({ label, val }) => (
  <div className="rounded-lg bg-black/40 px-1.5 py-1 text-center">
    <div className="text-[9px] uppercase text-amber-300/70">{label}</div>
    <div className="flex items-center justify-center gap-0.5 font-bold text-amber-100">
      {val}
      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
    </div>
  </div>
);
