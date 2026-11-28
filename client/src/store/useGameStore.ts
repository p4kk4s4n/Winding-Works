import { io, Socket } from 'socket.io-client';
import { create } from 'zustand';
import { TRINKETS, getLobbyLayout } from '../../../shared/gameData';
import type {
  CharacterId,
  EnemyType,
  FloorLayout,
  GameSnapshot,
  LanInfoResponse,
  PerkCardId,
  PlayerInput,
  ShopItemId,
  SkillCheckPrompt,
  SoundEventPayload,
  TrinketId,
} from '../../../shared/types';
import { soundEngine } from '../audio/soundEngine';
import { LocalGameEngine } from '../engine/LocalGameEngine';
import {
  LocalProgression,
  loadProgression,
  saveProgression,
} from '../utils/progression';

export const APP_VERSION = '1.1.2';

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

interface GameStoreState {
  socket: Socket | null;
  localEngine: LocalGameEngine | null;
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
  runRewardAppliedForFloor: number;

  connectAndJoin: (name: string, soloQuickTest: boolean) => void;
  fetchLanInfo: () => Promise<void>;
  setCharacter: (charId: CharacterId) => void;
  toggleTrinket: (trinketId: TrinketId) => void;
  unlockTrinket: (trinketId: TrinketId) => void;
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
  setAutoUpdateEnabled: (enabled: boolean) => void;
  setHasActiveFormInput: (active: boolean) => void;
  initPwaListeners: () => () => void;
  promptInstallApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  installUpdateNow: () => void;
}

const AUTO_UPDATE_KEY = 'winding_works_auto_update';
const GRAPHICS_KEY = 'winding_works_graphics_quality';
const TOUCH_MODE_KEY = 'winding_works_touch_mode';

function readTouchModePref(): 'auto' | 'on' | 'off' {
  try {
    const val = localStorage.getItem(TOUCH_MODE_KEY);
    return val === 'on' || val === 'off' ? val : 'auto';
  } catch {
    return 'auto';
  }
}

function readAutoUpdatePref(): boolean {
  try {
    const val = localStorage.getItem(AUTO_UPDATE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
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

export const useGameStore = create<GameStoreState>((set, get) => ({
  socket: null,
  localEngine: null,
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
  runRewardAppliedForFloor: -1,

  fetchLanInfo: async () => {
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
      return;
    }
    try {
      const res = await fetch('./api/lan-info');
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = (await res.json()) as LanInfoResponse;
        set({ lanInfo: data });
      }
    } catch {
      // Static hosting without LAN server
    }
  },

  connectAndJoin: (name: string, soloQuickTest: boolean) => {
    soundEngine.unlock();
    const cleanName = name.trim().slice(0, 16) || 'Tinker';
    const prog = { ...get().progression, playerName: cleanName };
    saveProgression(prog);
    set({ progression: prog });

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
      if (
        (snap.phase === 'gameover' ||
          snap.phase === 'intermission_vote' ||
          snap.phase === 'intermission_shop') &&
        snap.floor > state.runRewardAppliedForFloor
      ) {
        const nextProg = { ...state.progression };
        if (snap.floor > nextProg.deepestFloor) {
          nextProg.deepestFloor = snap.floor;
        }
        if (snap.phase === 'gameover') {
          nextProg.sparkShards += snap.runStats.sparkShardsEarned;
          for (const type of ['jack', 'hound', 'marionette'] as EnemyType[]) {
            const gained = (snap.runStats.capsulesCollected[type] ?? 0) * 15 + 5;
            nextProg.research[type] = Math.min(100, (nextProg.research[type] ?? 0) + gained);
          }
        }
        saveProgression(nextProg);
        set({
          progression: nextProg,
          runRewardAppliedForFloor: snap.phase === 'gameover' ? -1 : snap.floor,
        });
      } else if (snap.phase === 'lobby' && state.runRewardAppliedForFloor !== -1) {
        set({ runRewardAppliedForFloor: -1 });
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

    const startLocalFallback = () => {
      const prevLocal = get().localEngine;
      if (prevLocal) {
        prevLocal.stop();
      }
      const engine = new LocalGameEngine(
        {
          onLayout: (layout) => applyLayout(layout),
          onSnapshot: (snap) => applySnapshot(snap),
          onSkillCheck: (prompt) =>
            set({ activeSkillCheck: prompt, skillCheckFeedback: null }),
          onSound: (payload) => soundEngine.playEvent(payload.type),
          onPickupNotice: (label) => showPickupToast(label),
        },
        cleanName,
        soloQuickTest
      );
      set({
        localEngine: engine,
        offlineMode: true,
        connected: true,
        myId: 'local-player',
        joined: true,
      });
    };

    // Static hosting (GitHub Pages or non-server preview): boot in-browser engine directly
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
      startLocalFallback();
      return;
    }

    const existing = get().socket;
    if (existing) {
      if (soloQuickTest) {
        existing.emit('lobby:quickSolo', { name: cleanName, characterId: 'pip' });
      } else {
        existing.emit('player:join', { name: cleanName, characterId: 'pip' });
      }
      set({ joined: true });
      return;
    }

    if (get().localEngine) {
      startLocalFallback();
      return;
    }

    const socket = io({
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 1,
      timeout: 1500,
    });

    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!settled && !socket.connected) {
        settled = true;
        socket.disconnect();
        set({ socket: null });
        startLocalFallback();
      }
    }, 1500);

    socket.on('connect', () => {
      settled = true;
      window.clearTimeout(fallbackTimer);
      set({ connected: true, offlineMode: false, myId: socket.id ?? null, joined: true });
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
        set({ socket: null });
        startLocalFallback();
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

    set({ socket });
  },

  setCharacter: (charId) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.setCharacter(charId);
    else socket?.emit('player:setCharacter', charId);
    soundEngine.playTick();
  },

  toggleTrinket: (trinketId) => {
    const { progression, equippedTrinkets, offlineMode, localEngine, socket } = get();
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
    if (offlineMode) localEngine?.setTrinkets(next);
    else socket?.emit('player:setTrinkets', next);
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

  setBots: (count) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.setBots(count);
    else socket?.emit('lobby:setBots', count);
    soundEngine.playTick();
  },

  sendInput: (input) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.setInput(input);
    else socket?.emit('player:input', input);
  },

  triggerAbility: () => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.activateAbility();
    else socket?.emit('player:ability');
  },

  useItem: (slotIndex) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.useItem(slotIndex);
    else socket?.emit('player:useItem', slotIndex);
  },

  submitSkillCheck: (result) => {
    const prompt = get().activeSkillCheck;
    if (!prompt) return;
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.submitSkillCheck(prompt.id, result);
    else socket?.emit('player:skillCheckResult', { id: prompt.id, result });
    set({ activeSkillCheck: null, skillCheckFeedback: result });
    setTimeout(() => {
      set((s) => (s.skillCheckFeedback === result ? { skillCheckFeedback: null } : s));
    }, 900);
  },

  castVote: (perkId) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.castVote(perkId);
    else socket?.emit('vote:cast', perkId);
    soundEngine.playTick();
  },

  buyShopItem: (itemId) => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.buyShopItem(itemId);
    else socket?.emit('shop:buy', itemId);
  },

  markShopReady: () => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.markShopReady();
    else socket?.emit('shop:ready');
    soundEngine.playTick();
  },

  returnToLobby: () => {
    const { offlineMode, localEngine, socket } = get();
    if (offlineMode) localEngine?.returnToLobby();
    else socket?.emit('game:returnLobby');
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
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const data = (await res.json()) as { version?: string };
            if (data.version && isNewerSemVer(data.version, latest)) {
              latest = data.version;
            }
          }
        } catch {
          // Remote GitHub check may be offline on isolated LAN; ignore gracefully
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
}));
