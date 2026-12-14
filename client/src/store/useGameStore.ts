import { io, Socket } from 'socket.io-client';
import { create } from 'zustand';
import {
  CHARACTERS,
  TRINKETS,
  computeRunRewards,
  getLobbyLayout,
} from '../../../shared/gameData';
import type {
  CharacterId,
  EnemyType,
  FloorLayout,
  GameSnapshot,
  LanInfoResponse,
  ModelVariant,
  PerkCardId,
  PlayerInput,
  RunRewardBreakdown,
  ShopItemId,
  SkillCheckPrompt,
  SoundEventPayload,
  TrinketId,
} from '../../../shared/types';
import { soundEngine } from '../audio/soundEngine';
import { LocalGameEngine } from '../engine/LocalGameEngine';
import {
  OfflineQrRtcGuest,
  OfflineQrRtcHost,
  OfflineSlotId,
  OfflineSlotSummary,
} from '../network/OfflineQrRtcManager';
import {
  WebRtcHostSession,
  WebRtcPeerClient,
  generateRoomCode,
} from '../network/WebRtcRoomManager';
import {
  LocalProgression,
  getCharacterUnlockStatus,
  loadProgression,
  resetProgression,
  saveProgression,
} from '../utils/progression';

export const APP_VERSION = '1.2.1';

export type ConnectionMode =
  | 'solo'
  | 'lan'
  | 'webrtc_host'
  | 'webrtc_peer'
  | 'offline_rtc_host'
  | 'offline_rtc_peer';

function isLocalHostConnection(mode: ConnectionMode): boolean {
  return mode === 'solo' || mode === 'webrtc_host' || mode === 'offline_rtc_host';
}

function isPeerRtcConnection(mode: ConnectionMode): boolean {
  return mode === 'webrtc_peer' || mode === 'offline_rtc_peer';
}

export function isTouchOrMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    'ontouchstart' in window ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches
  );
}

export function isTouchLayoutActive(
  mode: 'auto' | 'on' | 'off',
  detectedTouch: boolean
): boolean {
  return mode === 'on' || (mode === 'auto' && detectedTouch);
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// High-frequency mutable bridge for 60 FPS Three.js rendering without triggering React re-renders
export const liveSceneBridge = {
  prevSnapshot: null as GameSnapshot | null,
  currSnapshot: null as GameSnapshot | null,
  lastSnapshotAt: 0,
  localPredPos: { x: 15, z: 17.5, yaw: 0 },
  localInput: {
    seq: 0,
    moveX: 0,
    moveZ: 0,
    sprint: false,
    crouch: false,
    yaw: 0,
    interacting: false,
  } as PlayerInput,
  touchMove: { x: 0, z: 0 },
  touchSprint: false,
  touchInteract: false,
  touchCrouch: false,
  cameraYaw: 0,
  cameraPitch: 0.56,
  cameraDistance: 8.0,
  mouseLookLocked: false,
};

export function isNewerSemVer(candidate: string, current: string): boolean {
  const clean = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = clean(candidate);
  const b = clean(current);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return false;
}

const AUTO_UPDATE_KEY = 'winding_works_auto_update';
const GRAPHICS_KEY = 'winding_works_graphics_quality';
const TOUCH_MODE_KEY = 'winding_works_touch_mode';
const CUSTOM_LAN_KEY = 'winding_works_custom_lan_url';

function readAutoUpdatePref(): boolean {
  try {
    const val = localStorage.getItem(AUTO_UPDATE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

function readTouchModePref(): 'auto' | 'on' | 'off' {
  try {
    const val = localStorage.getItem(TOUCH_MODE_KEY);
    return val === 'on' || val === 'off' ? val : 'auto';
  } catch {
    return 'auto';
  }
}

function readGraphicsPref(): 'high' | 'performance' {
  try {
    const saved = localStorage.getItem(GRAPHICS_KEY);
    if (saved === 'performance' || saved === 'high') {
      return saved;
    }
    return isTouchOrMobileDevice() ? 'performance' : 'high';
  } catch {
    return isTouchOrMobileDevice() ? 'performance' : 'high';
  }
}

function readCustomLanUrl(): string {
  try {
    return localStorage.getItem(CUSTOM_LAN_KEY) || '';
  } catch {
    return '';
  }
}

function readInitialShowcase(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('showcase') === '1';
}

interface GameStoreState {
  socket: Socket | null;
  localEngine: LocalGameEngine | null;
  rtcHost: WebRtcHostSession | null;
  rtcPeer: WebRtcPeerClient | null;
  offlineHost: OfflineQrRtcHost | null;
  offlineGuest: OfflineQrRtcGuest | null;
  offlinePairingOpen: boolean;
  offlinePairingRole: 'host' | 'guest';
  offlineInviteToken: string | null;
  offlineReplyToken: string | null;
  offlineActiveSlot: OfflineSlotId | null;
  offlineSlots: OfflineSlotSummary[];
  offlineBusy: boolean;
  offlineModalError: string | null;
  connectionMode: ConnectionMode;
  roomCode: string | null;
  roomShareUrl: string | null;
  rtcPeerCount: number;
  customLanUrl: string;
  connectingStatus: string | null;
  connectionError: string | null;
  offlineMode: boolean;
  connected: boolean;
  joined: boolean;
  myId: string | null;
  snapshot: GameSnapshot | null;
  layout: FloorLayout;
  lanInfo: LanInfoResponse | null;
  activeSkillCheck: SkillCheckPrompt | null;
  skillCheckFeedback: 'good' | 'perfect' | 'fail' | null;
  spectateTargetId: string | null;
  progression: LocalProgression;
  equippedTrinkets: TrinketId[];
  muted: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
  detectedTouch: boolean;
  lobbyDrawerOpen: boolean;
  graphicsQuality: 'high' | 'performance';
  mouseLookActive: boolean;
  pickupToast: string | null;
  settingsOpen: boolean;
  showcaseOpen: boolean;
  // PWA Install state
  deferredInstallPrompt: BeforeInstallPromptEvent | null;
  isAppInstalled: boolean;
  // Auto-update state
  installedVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  autoUpdateEnabled: boolean;
  checkingUpdate: boolean;
  lastCheckedAt: number | null;
  hasActiveFormInput: boolean;
  runRewardApplied: boolean;
  lastRunReward: RunRewardBreakdown | null;

  connectAndJoin: (name: string, soloQuickTest: boolean) => void;
  hostLanRoom: (name: string, serverUrl?: string) => void;
  joinLanRoom: (roomCode: string, name: string, serverUrl?: string) => void;
  hostWebRtcRoom: (name: string) => void;
  joinWebRtcRoom: (roomCode: string, name: string) => void;
  hostOfflineQrRoom: (name: string) => Promise<void>;
  prepareNextOfflineInvite: (slotId?: OfflineSlotId) => Promise<void>;
  applyOfflineGuestReply: (rawToken: string) => Promise<void>;
  openOfflineGuestModal: (name: string) => void;
  acceptOfflineHostInvite: (rawToken: string, name: string) => Promise<void>;
  setOfflinePairingOpen: (open: boolean) => void;
  connectToLanServer: (serverUrl: string, name: string, soloQuickTest?: boolean) => void;
  disconnectSession: () => void;
  setCustomLanUrl: (url: string) => void;
  clearConnectionError: () => void;
  fetchLanInfo: () => Promise<void>;
  setCharacter: (charId: CharacterId) => void;
  unlockCharacter: (charId: CharacterId) => boolean;
  toggleTrinket: (trinketId: TrinketId) => void;
  unlockTrinket: (trinketId: TrinketId) => void;
  setModelVariant: (id: CharacterId | EnemyType, variant: ModelVariant) => void;
  resetSaveData: () => void;
  setBots: (count: number) => void;
  sendInput: (input: PlayerInput) => void;
  triggerAbility: () => void;
  useItem: (slotIndex: number) => void;
  submitSkillCheck: (result: 'good' | 'perfect' | 'fail') => void;
  castVote: (perkId: PerkCardId) => void;
  buyShopItem: (itemId: ShopItemId) => void;
  markShopReady: () => void;
  returnToLobby: () => void;
  cycleSpectator: () => void;
  toggleMute: () => void;
  setTouchControlsMode: (mode: 'auto' | 'on' | 'off') => void;
  markTouchDetected: () => void;
  setLobbyDrawerOpen: (open: boolean) => void;
  setGraphicsQuality: (quality: 'high' | 'performance') => void;
  setMouseLookActive: (active: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setShowcaseOpen: (open: boolean) => void;
  setAutoUpdateEnabled: (enabled: boolean) => void;
  setHasActiveFormInput: (active: boolean) => void;
  initPwaListeners: () => () => void;
  promptInstallApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  installUpdateNow: () => void;
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const applyLayout = (layout: FloorLayout) => {
    liveSceneBridge.localPredPos = {
      x: layout.spawnPoint.x,
      z: layout.spawnPoint.z + 1.2,
      yaw: 0,
    };
    set({ layout });
  };

  const applySnapshot = (snap: GameSnapshot) => {
    liveSceneBridge.prevSnapshot = liveSceneBridge.currSnapshot ?? snap;
    liveSceneBridge.currSnapshot = snap;
    liveSceneBridge.lastSnapshotAt = performance.now();

    const state = get();
    if (snap.phase === 'gameover' && !state.runRewardApplied) {
      const breakdown = computeRunRewards(snap.runStats, state.progression.research);
      const nextProg: LocalProgression = {
        ...state.progression,
        sparkShards: state.progression.sparkShards + breakdown.totalShards,
        deepestFloor: Math.max(state.progression.deepestFloor, snap.floor),
        totalRuns: (state.progression.totalRuns ?? 0) + 1,
        research: {
          jack: Math.min(100, (state.progression.research.jack ?? 0) + breakdown.researchGains.jack),
          hound: Math.min(
            100,
            (state.progression.research.hound ?? 0) + breakdown.researchGains.hound
          ),
          marionette: Math.min(
            100,
            (state.progression.research.marionette ?? 0) + breakdown.researchGains.marionette
          ),
        },
      };
      saveProgression(nextProg);
      set({
        progression: nextProg,
        runRewardApplied: true,
        lastRunReward: breakdown,
      });
    } else if (snap.phase === 'lobby' && state.runRewardApplied) {
      set({ runRewardApplied: false, lastRunReward: null });
    }

    set({ snapshot: snap });
  };

  const showPickupToast = (label?: string) => {
    if (!label) return;
    set({ pickupToast: label });
    setTimeout(() => {
      set((s) => (s.pickupToast === label ? { pickupToast: null } : s));
    }, 2200);
  };

  const cleanupConnections = () => {
    const state = get();
    state.socket?.disconnect();
    state.localEngine?.stop();
    state.rtcHost?.destroy();
    state.rtcPeer?.destroy();
    state.offlineHost?.destroy();
    state.offlineGuest?.destroy();
    set({
      socket: null,
      localEngine: null,
      rtcHost: null,
      rtcPeer: null,
      offlineHost: null,
      offlineGuest: null,
      offlinePairingOpen: false,
      offlineInviteToken: null,
      offlineReplyToken: null,
      offlineActiveSlot: null,
      offlineSlots: [
        { slotId: 2, status: 'empty' },
        { slotId: 3, status: 'empty' },
        { slotId: 4, status: 'empty' },
      ],
      offlineBusy: false,
      offlineModalError: null,
      roomCode: null,
      roomShareUrl: null,
      rtcPeerCount: 0,
      connectingStatus: null,
    });
  };

  const getSafePlayerName = (name: string) => {
    const cleanName = name.trim().slice(0, 16) || 'Tinker';
    const prog = { ...get().progression, playerName: cleanName };
    saveProgression(prog);
    set({ progression: prog });
    return cleanName;
  };

  const startLocalSolo = (cleanName: string, soloQuickTest: boolean) => {
    cleanupConnections();
    const engine = new LocalGameEngine(
      {
        onLayout: (layout) => applyLayout(layout),
        onSnapshot: (snap) => applySnapshot(snap),
        onSkillCheck: (targetId, prompt) => {
          if (targetId === 'local-player') {
            set({ activeSkillCheck: prompt, skillCheckFeedback: null });
          }
        },
        onSound: (payload) => soundEngine.playEvent(payload.type),
        onPickupNotice: (targetId, label) => {
          if (targetId === 'local-player') showPickupToast(label);
        },
      },
      cleanName,
      soloQuickTest
    );
    set({
      localEngine: engine,
      connectionMode: 'solo',
      offlineMode: true,
      connected: true,
      myId: 'local-player',
      joined: true,
      connectionError: null,
      connectingStatus: null,
    });
  };

  const connectLanRoomSession = (
    action: 'host' | 'join',
    cleanName: string,
    roomCodeInput?: string,
    serverUrl?: string
  ) => {
    const cleanCode = (roomCodeInput ?? '').trim().toUpperCase();
    cleanupConnections();
    const target = serverUrl?.trim();
    set({
      connectingStatus:
        action === 'host'
          ? 'Creating Offline LAN Room...'
          : `Joining Offline LAN Room ${cleanCode}...`,
      connectionError: null,
    });

    const socket = target
      ? io(target, {
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 2,
          timeout: 5000,
        })
      : io({
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 2,
          timeout: 5000,
        });

    let settled = false;
    const failTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        socket.disconnect();
        set({
          socket: null,
          connectingStatus: null,
          connectionError:
            action === 'host'
              ? 'LAN server did not respond. Try Offline Wi-Fi QR Room instead!'
              : `Timed out joining LAN Room ${cleanCode}.`,
        });
      }
    }, 5000);

    socket.on('connect', () => {
      if (action === 'host') {
        socket.emit('room:host', { name: cleanName, characterId: 'pip' });
      } else {
        socket.emit('room:join', {
          roomCode: cleanCode,
          name: cleanName,
          characterId: 'pip',
        });
      }
    });

    socket.on(
      'room:joined',
      (payload: { roomCode: string; shareUrl: string; isHost: boolean }) => {
        settled = true;
        window.clearTimeout(failTimer);
        set({
          connected: true,
          offlineMode: false,
          connectionMode: 'lan',
          myId: socket.id ?? null,
          joined: true,
          roomCode: payload.roomCode,
          roomShareUrl: payload.shareUrl,
          connectingStatus: null,
          connectionError: null,
        });
      }
    );

    socket.on('room:error', (payload: { message?: string }) => {
      settled = true;
      window.clearTimeout(failTimer);
      socket.disconnect();
      set({
        socket: null,
        joined: false,
        connectingStatus: null,
        connectionError:
          payload?.message ||
          (action === 'host'
            ? 'Could not host LAN room.'
            : `Unable to join LAN Room ${cleanCode}.`),
      });
    });

    socket.on('connect_error', (err) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(failTimer);
        socket.disconnect();
        set({
          socket: null,
          connectingStatus: null,
          connectionError: `LAN room error (${err?.message || 'unreachable'}).`,
        });
      }
    });

    socket.on('disconnect', () => set({ connected: false }));
    socket.on('game:layout', (payload: { layout: FloorLayout }) => {
      if (payload?.layout) applyLayout(payload.layout);
    });
    socket.on('game:snapshot', (snap: GameSnapshot) => applySnapshot(snap));
    socket.on('game:skillCheck', (prompt: SkillCheckPrompt) => {
      set({ activeSkillCheck: prompt, skillCheckFeedback: null });
    });
    socket.on('game:sound', (payload: SoundEventPayload) => {
      soundEngine.playEvent(payload.type);
    });
    socket.on('game:pickupNotice', (payload: { label?: string }) => {
      showPickupToast(payload?.label);
    });

    set({ socket });
  };

  return {
    socket: null,
    localEngine: null,
    rtcHost: null,
    rtcPeer: null,
    offlineHost: null,
    offlineGuest: null,
    offlinePairingOpen: false,
    offlinePairingRole: 'host',
    offlineInviteToken: null,
    offlineReplyToken: null,
    offlineActiveSlot: null,
    offlineSlots: [
      { slotId: 2, status: 'empty' },
      { slotId: 3, status: 'empty' },
      { slotId: 4, status: 'empty' },
    ],
    offlineBusy: false,
    offlineModalError: null,
    connectionMode: 'solo',
    roomCode: null,
    roomShareUrl: null,
    rtcPeerCount: 0,
    customLanUrl: readCustomLanUrl(),
    connectingStatus: null,
    connectionError: null,
    offlineMode: false,
    connected: false,
    joined: false,
    myId: null,
    snapshot: null,
    layout: getLobbyLayout(),
    lanInfo: null,
    activeSkillCheck: null,
    skillCheckFeedback: null,
    spectateTargetId: null,
    progression: loadProgression(),
    equippedTrinkets: [],
    muted: false,
    touchControlsMode: readTouchModePref(),
    detectedTouch: isTouchOrMobileDevice(),
    lobbyDrawerOpen: !(
      isTouchOrMobileDevice() ||
      (typeof window !== 'undefined' && window.innerWidth < 768)
    ),
    graphicsQuality: readGraphicsPref(),
    mouseLookActive: false,
    pickupToast: null,
    settingsOpen: false,
    showcaseOpen: readInitialShowcase(),
    deferredInstallPrompt: null,
    isAppInstalled:
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true),
    installedVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    updateAvailable: false,
    autoUpdateEnabled: readAutoUpdatePref(),
    checkingUpdate: false,
    lastCheckedAt: null,
    hasActiveFormInput: false,
    runRewardApplied: false,
    lastRunReward: null,

    fetchLanInfo: async () => {
      if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
        return;
      }
      try {
        const res = await fetch(`./api/lan-info?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = (await res.json()) as LanInfoResponse;
          set({ lanInfo: data });
        }
      } catch {
        // Static hosting without LAN server
      }
    },

    setCustomLanUrl: (url) => {
      try {
        localStorage.setItem(CUSTOM_LAN_KEY, url);
      } catch {
        // Ignore storage errors
      }
      set({ customLanUrl: url });
    },

    clearConnectionError: () => set({ connectionError: null }),

    disconnectSession: () => {
      cleanupConnections();
      set({
        joined: false,
        connected: false,
        snapshot: null,
        activeSkillCheck: null,
        runRewardApplied: false,
        lastRunReward: null,
      });
    },

    connectAndJoin: (name: string, soloQuickTest: boolean) => {
      soundEngine.unlock();
      const cleanName = getSafePlayerName(name);

      // Static hosting (GitHub Pages): boot in-browser engine directly for Solo/Quick-Test
      if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
        startLocalSolo(cleanName, soloQuickTest);
        return;
      }

      // Otherwise attempt local origin Socket.IO server cleanly (up to 5s / 3 attempts)
      const existing = get().socket;
      if (existing && existing.connected) {
        if (soloQuickTest) {
          existing.emit('lobby:quickSolo', { name: cleanName, characterId: 'pip' });
        } else {
          existing.emit('player:join', { name: cleanName, characterId: 'pip' });
        }
        set({ joined: true, connectionMode: 'lan', offlineMode: false });
        return;
      }

      cleanupConnections();
      set({ connectingStatus: 'Connecting to LAN Workshop...', connectionError: null });

      const socket = io({
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 3,
        timeout: 5000,
      });

      let settled = false;
      const fallbackTimer = window.setTimeout(() => {
        if (!settled && !socket.connected) {
          settled = true;
          socket.disconnect();
          startLocalSolo(cleanName, soloQuickTest);
        }
      }, 4500);

      socket.on('connect', () => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        set({
          connected: true,
          offlineMode: false,
          connectionMode: 'lan',
          myId: socket.id ?? null,
          joined: true,
          connectingStatus: null,
        });
        if (soloQuickTest) {
          socket.emit('lobby:quickSolo', { name: cleanName, characterId: 'pip' });
        } else {
          socket.emit('player:join', { name: cleanName, characterId: 'pip' });
        }
      });

      socket.on('connect_error', () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(fallbackTimer);
          socket.disconnect();
          startLocalSolo(cleanName, soloQuickTest);
        }
      });

      socket.on('disconnect', () => {
        set({ connected: false });
      });

      socket.on('game:layout', (payload: { layout: FloorLayout }) => {
        if (payload?.layout) applyLayout(payload.layout);
      });
      socket.on('game:snapshot', (snap: GameSnapshot) => applySnapshot(snap));
      socket.on('game:skillCheck', (prompt: SkillCheckPrompt) => {
        set({ activeSkillCheck: prompt, skillCheckFeedback: null });
      });
      socket.on('game:sound', (payload: SoundEventPayload) => {
        soundEngine.playEvent(payload.type);
      });
      socket.on('game:pickupNotice', (payload: { label?: string }) => {
        showPickupToast(payload?.label);
      });
      socket.on('room:error', (payload: { message?: string }) => {
        set({
          connectionError: payload?.message || 'Unable to join LAN lobby.',
          connectingStatus: null,
        });
      });

      set({ socket });
    },

    connectToLanServer: (serverUrl: string, name: string, soloQuickTest = false) => {
      soundEngine.unlock();
      const cleanName = getSafePlayerName(name);
      let normalized = serverUrl.trim();
      if (!normalized) {
        set({ connectionError: 'Enter a host IP or URL such as 192.168.1.42:3000' });
        return;
      }
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = `http://${normalized}`;
      }
      get().setCustomLanUrl(normalized);
      cleanupConnections();
      set({ connectingStatus: `Connecting to ${normalized}...`, connectionError: null });

      const socket = io(normalized, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 2,
        timeout: 5000,
      });

      let settled = false;
      const failTimer = window.setTimeout(() => {
        if (!settled && !socket.connected) {
          settled = true;
          socket.disconnect();
          set({
            socket: null,
            connectingStatus: null,
            connectionError: `Could not reach ${normalized}. Ensure Start-WiFi-Host.bat is running and both devices share the same Wi-Fi.`,
          });
        }
      }, 5500);

      socket.on('connect', () => {
        settled = true;
        window.clearTimeout(failTimer);
        set({
          connected: true,
          offlineMode: false,
          connectionMode: 'lan',
          myId: socket.id ?? null,
          joined: true,
          connectingStatus: null,
          lanInfo: {
            ip: normalized.replace(/^https?:\/\//, '').split(':')[0],
            port: Number(normalized.split(':').pop()) || 3000,
            url: normalized,
            version: APP_VERSION,
          },
        });
        if (soloQuickTest) {
          socket.emit('lobby:quickSolo', { name: cleanName, characterId: 'pip' });
        } else {
          socket.emit('player:join', { name: cleanName, characterId: 'pip' });
        }
      });

      socket.on('connect_error', (err) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(failTimer);
          socket.disconnect();
          set({
            socket: null,
            connectingStatus: null,
            connectionError: `LAN connect failed (${err?.message || 'unreachable'}). Check Wi-Fi & Firewall TCP port 3000.`,
          });
        }
      });

      socket.on('disconnect', () => set({ connected: false }));
      socket.on('game:layout', (payload: { layout: FloorLayout }) => {
        if (payload?.layout) applyLayout(payload.layout);
      });
      socket.on('game:snapshot', (snap: GameSnapshot) => applySnapshot(snap));
      socket.on('game:skillCheck', (prompt: SkillCheckPrompt) => {
        set({ activeSkillCheck: prompt, skillCheckFeedback: null });
      });
      socket.on('game:sound', (payload: SoundEventPayload) => {
        soundEngine.playEvent(payload.type);
      });
      socket.on('game:pickupNotice', (payload: { label?: string }) => {
        showPickupToast(payload?.label);
      });
      socket.on('room:error', (payload: { message?: string }) => {
        set({
          connectionError: payload?.message || 'Unable to join LAN lobby.',
          connectingStatus: null,
        });
      });

      set({ socket });
    },

    hostLanRoom: (name: string, serverUrl?: string) => {
      soundEngine.unlock();
      connectLanRoomSession('host', getSafePlayerName(name), undefined, serverUrl);
    },

    joinLanRoom: (roomCode: string, name: string, serverUrl?: string) => {
      soundEngine.unlock();
      if (roomCode.trim().length < 4) {
        set({ connectionError: 'Enter a 4-letter Room Code from the host.' });
        return;
      }
      connectLanRoomSession('join', getSafePlayerName(name), roomCode, serverUrl);
    },

    hostWebRtcRoom: (name: string) => {
      if (get().lanInfo) {
        get().hostLanRoom(name);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        void get().hostOfflineQrRoom(name);
        return;
      }
      soundEngine.unlock();
      const cleanName = getSafePlayerName(name);
      cleanupConnections();
      const code = generateRoomCode();
      set({
        connectingStatus: `Opening Co-Op Room ${code}...`,
        connectionError: null,
      });

      let rtcHostRef: WebRtcHostSession | null = null;
      const engine = new LocalGameEngine(
        {
          onLayout: (layout, hash) => {
            applyLayout(layout);
            rtcHostRef?.broadcastLayout(layout, hash);
          },
          onSnapshot: (snap) => {
            applySnapshot(snap);
            rtcHostRef?.broadcastSnapshot(snap);
          },
          onSkillCheck: (targetId, prompt) => {
            if (targetId === 'local-player') {
              set({ activeSkillCheck: prompt, skillCheckFeedback: null });
            } else {
              rtcHostRef?.sendSkillCheck(targetId, prompt);
            }
          },
          onSound: (payload) => {
            soundEngine.playEvent(payload.type);
            rtcHostRef?.broadcastSound(payload);
          },
          onPickupNotice: (targetId, label) => {
            if (targetId === 'local-player') {
              showPickupToast(label);
            } else {
              rtcHostRef?.sendPickupNotice(targetId, label);
            }
          },
        },
        cleanName,
        false
      );

      rtcHostRef = new WebRtcHostSession(
        engine,
        code,
        ({ roomCode, shareUrl }) => {
          set({
            roomCode,
            roomShareUrl: shareUrl,
            connectingStatus: null,
          });
        },
        (msg) => {
          set({
            connectionError: `Co-Op Room warning: ${msg}`,
            connectingStatus: null,
          });
        },
        (peerCount) => set({ rtcPeerCount: peerCount })
      );

      set({
        localEngine: engine,
        rtcHost: rtcHostRef,
        connectionMode: 'webrtc_host',
        offlineMode: false,
        connected: true,
        myId: 'local-player',
        joined: true,
        roomCode: code,
        roomShareUrl: rtcHostRef.shareUrl,
      });
    },

    joinWebRtcRoom: (roomCode: string, name: string) => {
      if (get().lanInfo) {
        get().joinLanRoom(roomCode, name);
        return;
      }
      soundEngine.unlock();
      const cleanCode = roomCode.trim().toUpperCase();
      if (cleanCode.length < 4) {
        set({ connectionError: 'Enter a 4-letter Room Code from the host.' });
        return;
      }
      const cleanName = getSafePlayerName(name);
      cleanupConnections();
      set({
        connectingStatus: `Joining Room ${cleanCode}...`,
        connectionError: null,
      });

      const peerClient = new WebRtcPeerClient(cleanCode, cleanName, 'pip', {
        onConnected: (assignedId) => {
          set({
            connected: true,
            offlineMode: false,
            connectionMode: 'webrtc_peer',
            myId: assignedId,
            joined: true,
            roomCode: cleanCode,
            connectingStatus: null,
            connectionError: null,
          });
        },
        onMessage: (msg) => {
          switch (msg.type) {
            case 'layout':
              applyLayout(msg.layout);
              break;
            case 'snapshot':
              applySnapshot(msg.snapshot);
              break;
            case 'skillCheck':
              set({ activeSkillCheck: msg.prompt, skillCheckFeedback: null });
              break;
            case 'sound':
              soundEngine.playEvent(msg.sound.type);
              break;
            case 'pickupNotice':
              showPickupToast(msg.label);
              break;
          }
        },
        onError: (reason) => {
          cleanupConnections();
          set({
            joined: false,
            connected: false,
            connectingStatus: null,
            connectionError: reason,
          });
        },
        onClose: () => {
          set({
            connected: false,
            connectionError: 'Host closed the Co-Op Room.',
          });
        },
      });

      set({ rtcPeer: peerClient });
    },

    hostOfflineQrRoom: async (name: string) => {
      soundEngine.unlock();
      const cleanName = getSafePlayerName(name);
      cleanupConnections();
      const code = generateRoomCode();
      set({
        offlineBusy: true,
        offlineModalError: null,
        connectionError: null,
      });

      let offlineHostRef: OfflineQrRtcHost | null = null;
      const engine = new LocalGameEngine(
        {
          onLayout: (layout, hash) => {
            applyLayout(layout);
            offlineHostRef?.broadcastLayout(layout, hash);
          },
          onSnapshot: (snap) => {
            applySnapshot(snap);
            offlineHostRef?.broadcastSnapshot(snap);
          },
          onSkillCheck: (targetId, prompt) => {
            if (targetId === 'local-player') {
              set({ activeSkillCheck: prompt, skillCheckFeedback: null });
            } else {
              offlineHostRef?.sendSkillCheck(targetId, prompt);
            }
          },
          onSound: (payload) => {
            soundEngine.playEvent(payload.type);
            offlineHostRef?.broadcastSound(payload);
          },
          onPickupNotice: (targetId, label) => {
            if (targetId === 'local-player') {
              showPickupToast(label);
            } else {
              offlineHostRef?.sendPickupNotice(targetId, label);
            }
          },
        },
        cleanName,
        false
      );

      offlineHostRef = new OfflineQrRtcHost(
        engine,
        code,
        (slots, guestCount) => {
          set({ offlineSlots: slots, rtcPeerCount: guestCount });
        },
        (_slotId, guestName) => {
          soundEngine.playSkillGood();
          showPickupToast(`${guestName} paired over Wi-Fi!`);
          const nextSlot = offlineHostRef?.getNextPairableSlotId() ?? null;
          if (nextSlot) {
            void get().prepareNextOfflineInvite(nextSlot);
          } else {
            set({ offlineInviteToken: null, offlineActiveSlot: null });
          }
        }
      );

      set({
        localEngine: engine,
        offlineHost: offlineHostRef,
        connectionMode: 'offline_rtc_host',
        offlineMode: false,
        connected: true,
        myId: 'local-player',
        joined: true,
        roomCode: code,
        offlinePairingOpen: true,
        offlinePairingRole: 'host',
        offlineSlots: offlineHostRef.getSlotSummaries(),
      });

      await get().prepareNextOfflineInvite(2);
    },

    prepareNextOfflineInvite: async (slotId?: OfflineSlotId) => {
      const host = get().offlineHost;
      if (!host) return;
      set({ offlineBusy: true, offlineModalError: null });
      try {
        const res = await host.prepareSlotInvite(slotId);
        set({
          offlineInviteToken: res.inviteToken,
          offlineActiveSlot: res.slotId,
          offlineSlots: host.getSlotSummaries(),
          offlineBusy: false,
        });
      } catch (err) {
        set({
          offlineBusy: false,
          offlineModalError:
            err instanceof Error ? err.message : 'Failed to prepare invite QR.',
        });
      }
    },

    applyOfflineGuestReply: async (rawToken: string) => {
      const host = get().offlineHost;
      if (!host) return;
      set({ offlineBusy: true, offlineModalError: null });
      try {
        await host.acceptGuestReply(rawToken);
        set({
          offlineSlots: host.getSlotSummaries(),
          rtcPeerCount: host.getConnectedGuestCount(),
          offlineBusy: false,
        });
      } catch (err) {
        set({
          offlineBusy: false,
          offlineModalError:
            err instanceof Error ? err.message : 'Could not pair guest device.',
        });
      }
    },

    openOfflineGuestModal: (name: string) => {
      soundEngine.unlock();
      const cleanName = getSafePlayerName(name);
      cleanupConnections();
      const guest = new OfflineQrRtcGuest(cleanName, 'pip', {
        onConnected: (assignedId, roomCode) => {
          set({
            connected: true,
            offlineMode: false,
            connectionMode: 'offline_rtc_peer',
            myId: assignedId,
            joined: true,
            roomCode,
            offlinePairingOpen: false,
            offlineReplyToken: null,
            offlineBusy: false,
            offlineModalError: null,
          });
          soundEngine.playSkillGood();
        },
        onMessage: (msg) => {
          switch (msg.type) {
            case 'layout':
              applyLayout(msg.layout);
              break;
            case 'snapshot':
              applySnapshot(msg.snapshot);
              break;
            case 'skillCheck':
              set({ activeSkillCheck: msg.prompt, skillCheckFeedback: null });
              break;
            case 'sound':
              soundEngine.playEvent(msg.sound.type);
              break;
            case 'pickupNotice':
              showPickupToast(msg.label);
              break;
          }
        },
        onError: (reason) => {
          set({
            offlineBusy: false,
            offlineReplyToken: null,
            offlineModalError: reason,
            connectionError: reason,
          });
        },
        onClose: () => {
          set({
            connected: false,
            connectionError: 'Host closed the Offline Wi-Fi Room.',
          });
        },
      });

      set({
        offlineGuest: guest,
        offlinePairingOpen: true,
        offlinePairingRole: 'guest',
        offlineReplyToken: null,
        offlineModalError: null,
        connectionError: null,
      });
    },

    acceptOfflineHostInvite: async (rawToken: string, name: string) => {
      const cleanName = getSafePlayerName(name);
      if (!get().offlineGuest) {
        get().openOfflineGuestModal(cleanName);
      }
      const guest = get().offlineGuest;
      if (!guest) return;

      set({ offlineBusy: true, offlineModalError: null });
      try {
        const res = await guest.acceptHostInvite(rawToken);
        set({
          offlineReplyToken: res.answerToken,
          roomCode: res.roomCode,
          offlineBusy: false,
        });
      } catch (err) {
        set({
          offlineBusy: false,
          offlineModalError:
            err instanceof Error ? err.message : 'Invalid Host Invite QR code.',
        });
      }
    },

    setOfflinePairingOpen: (open: boolean) =>
      set({ offlinePairingOpen: open, offlineModalError: null }),

    setCharacter: (charId) => {
      const { progression, connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (!progression.unlockedCharacters.includes(charId)) return;
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.setCharacter(charId);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'setCharacter',
          characterId: charId,
        });
      } else {
        socket?.emit('player:setCharacter', charId);
      }
      soundEngine.playTick();
    },

    unlockCharacter: (charId) => {
      const { progression } = get();
      const status = getCharacterUnlockStatus(progression, charId);
      if (status.unlocked || !status.canUnlock) return false;
      const def = CHARACTERS[charId];
      const nextProg: LocalProgression = {
        ...progression,
        sparkShards: progression.sparkShards - def.unlockCost,
        unlockedCharacters: [...progression.unlockedCharacters, charId],
      };
      saveProgression(nextProg);
      set({ progression: nextProg });
      soundEngine.playSkillGood();
      return true;
    },

    toggleTrinket: (trinketId) => {
      const {
        progression,
        equippedTrinkets,
        connectionMode,
        localEngine,
        socket,
        rtcPeer,
        offlineGuest,
      } = get();
      if (!progression.unlockedTrinkets.includes(trinketId)) return;
      let next: TrinketId[];
      if (equippedTrinkets.includes(trinketId)) {
        next = equippedTrinkets.filter((t) => t !== trinketId);
      } else if (equippedTrinkets.length < 2) {
        next = [...equippedTrinkets, trinketId];
      } else {
        next = [equippedTrinkets[1], trinketId];
      }
      set({ equippedTrinkets: next });
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.setTrinkets(next);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'setTrinkets',
          trinkets: next,
        });
      } else {
        socket?.emit('player:setTrinkets', next);
      }
      soundEngine.playTick();
    },

    unlockTrinket: (trinketId) => {
      const { progression } = get();
      const def = TRINKETS[trinketId];
      if (!def || progression.unlockedTrinkets.includes(trinketId)) return;
      if (progression.sparkShards < def.cost) return;
      const nextProg: LocalProgression = {
        ...progression,
        sparkShards: progression.sparkShards - def.cost,
        unlockedTrinkets: [...progression.unlockedTrinkets, trinketId],
      };
      saveProgression(nextProg);
      set({ progression: nextProg });
      soundEngine.playSkillGood();
    },

    setModelVariant: (id, variant) => {
      const { progression } = get();
      const nextProg: LocalProgression = {
        ...progression,
        selectedVariants: {
          ...progression.selectedVariants,
          [id]: variant,
        },
      };
      saveProgression(nextProg);
      set({ progression: nextProg });
      soundEngine.playTick();
    },

    resetSaveData: () => {
      const fresh = resetProgression(true);
      set({ progression: fresh, equippedTrinkets: [] });
      soundEngine.playTick();
    },

    setBots: (count) => {
      const { connectionMode, localEngine, socket } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.setBots(count);
      } else if (connectionMode === 'lan') {
        socket?.emit('lobby:setBots', count);
      }
      soundEngine.playTick();
    },

    sendInput: (input) => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.setInput(input);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'input',
          input,
        });
      } else {
        socket?.emit('player:input', input);
      }
    },

    triggerAbility: () => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.activateAbility();
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'ability',
        });
      } else {
        socket?.emit('player:ability');
      }
    },

    useItem: (slotIndex) => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.useItem(slotIndex);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'useItem',
          slotIndex,
        });
      } else {
        socket?.emit('player:useItem', slotIndex);
      }
    },

    submitSkillCheck: (result) => {
      const prompt = get().activeSkillCheck;
      if (!prompt) return;
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.submitSkillCheck(prompt.id, result);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'skillCheckResult',
          id: prompt.id,
          result,
        });
      } else {
        socket?.emit('player:skillCheckResult', { id: prompt.id, result });
      }
      set({ activeSkillCheck: null, skillCheckFeedback: result });
      setTimeout(() => {
        set((s) => (s.skillCheckFeedback === result ? { skillCheckFeedback: null } : s));
      }, 900);
    },

    castVote: (perkId) => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.castVote(perkId);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'vote',
          perkId,
        });
      } else {
        socket?.emit('vote:cast', perkId);
      }
      soundEngine.playTick();
    },

    buyShopItem: (itemId) => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.buyShopItem(itemId);
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'shopBuy',
          itemId,
        });
      } else {
        socket?.emit('shop:buy', itemId);
      }
    },

    markShopReady: () => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.markShopReady();
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'shopReady',
        });
      } else {
        socket?.emit('shop:ready');
      }
      soundEngine.playTick();
    },

    returnToLobby: () => {
      const { connectionMode, localEngine, socket, rtcPeer, offlineGuest } = get();
      if (isLocalHostConnection(connectionMode)) {
        localEngine?.returnToLobby();
      } else if (isPeerRtcConnection(connectionMode)) {
        (connectionMode === 'offline_rtc_peer' ? offlineGuest : rtcPeer)?.send({
          type: 'returnLobby',
        });
      } else {
        socket?.emit('game:returnLobby');
      }
    },

    cycleSpectator: () => {
      const { snapshot, myId, spectateTargetId } = get();
      if (!snapshot) return;
      const aliveOthers = snapshot.players.filter((p) => p.alive && p.id !== myId);
      if (aliveOthers.length === 0) {
        set({ spectateTargetId: null });
        return;
      }
      const idx = aliveOthers.findIndex((p) => p.id === spectateTargetId);
      const next = aliveOthers[(idx + 1) % aliveOthers.length];
      set({ spectateTargetId: next.id });
    },

    toggleMute: () => {
      const next = !get().muted;
      soundEngine.setMuted(next);
      set({ muted: next });
    },

    setTouchControlsMode: (mode) => {
      try {
        localStorage.setItem(TOUCH_MODE_KEY, mode);
      } catch {
        // Ignore storage error
      }
      set({ touchControlsMode: mode });
    },
    markTouchDetected: () => {
      if (!get().detectedTouch) {
        set({ detectedTouch: true });
      }
    },
    setLobbyDrawerOpen: (open) => set({ lobbyDrawerOpen: open }),
    setGraphicsQuality: (quality) => {
      try {
        localStorage.setItem(GRAPHICS_KEY, quality);
      } catch {
        // Ignore storage error
      }
      set({ graphicsQuality: quality });
    },
    setMouseLookActive: (active) => {
      liveSceneBridge.mouseLookLocked = active;
      set({ mouseLookActive: active });
    },
    setSettingsOpen: (open) => set({ settingsOpen: open }),
    setShowcaseOpen: (open) => set({ showcaseOpen: open }),

    setAutoUpdateEnabled: (enabled) => {
      try {
        localStorage.setItem(AUTO_UPDATE_KEY, String(enabled));
      } catch {
        // Ignore storage error
      }
      set({ autoUpdateEnabled: enabled });
    },

    setHasActiveFormInput: (active) => set({ hasActiveFormInput: active }),

    initPwaListeners: () => {
      const onBeforeInstall = (e: Event) => {
        e.preventDefault();
        set({ deferredInstallPrompt: e as BeforeInstallPromptEvent });
      };
      const onAppInstalled = () => {
        set({ isAppInstalled: true, deferredInstallPrompt: null });
      };
      window.addEventListener('beforeinstallprompt', onBeforeInstall);
      window.addEventListener('appinstalled', onAppInstalled);
      return () => {
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onAppInstalled);
      };
    },

    promptInstallApp: async () => {
      const promptEvent = get().deferredInstallPrompt;
      if (!promptEvent) return 'unavailable';
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        set({ deferredInstallPrompt: null, isAppInstalled: true });
      }
      return outcome;
    },

    checkForUpdates: async (manual = false) => {
      set({ checkingUpdate: true });
      try {
        let latest = get().installedVersion;
        const urls = [
          `./version.json?t=${Date.now()}`,
          `https://raw.githubusercontent.com/p4kk4s4n/Winding-Works/main/version.json?t=${Date.now()}`,
        ];
        for (const url of urls) {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 4000) : null;
          try {
            const res = await fetch(url, {
              cache: 'no-store',
              signal: ctrl?.signal,
            });
            if (res.ok) {
              const data = (await res.json()) as { version?: string };
              if (data.version && isNewerSemVer(data.version, latest)) {
                latest = data.version;
              }
            }
          } catch {
            // Remote GitHub check may be offline on isolated LAN; ignore gracefully
          } finally {
            if (timer !== null) window.clearTimeout(timer);
          }
        }
        const newer = isNewerSemVer(latest, get().installedVersion);
        set({
          latestVersion: latest,
          updateAvailable: newer,
          lastCheckedAt: Date.now(),
        });
        const state = get();
        if (
          newer &&
          !manual &&
          state.autoUpdateEnabled &&
          !state.hasActiveFormInput &&
          (!state.snapshot || state.snapshot.phase === 'lobby')
        ) {
          state.installUpdateNow();
        }
      } finally {
        set({ checkingUpdate: false });
      }
    },

    installUpdateNow: () => {
      const finishReload = () => {
        if (typeof caches !== 'undefined') {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .finally(() => window.location.reload());
        } else {
          window.location.reload();
        }
      };

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => {
            if (reg?.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            finishReload();
          })
          .catch(finishReload);
      } else {
        finishReload();
      }
    },
  };
});
