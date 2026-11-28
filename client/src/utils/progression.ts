import { TRINKETS } from '../../../shared/gameData';
import type { EnemyType, TrinketId } from '../../../shared/types';

export interface LocalProgression {
  sparkShards: number;
  deepestFloor: number;
  research: Record<EnemyType, number>;
  unlockedTrinkets: TrinketId[];
  playerName: string;
}

const STORAGE_KEY = 'winding_works_progression_v1';

const DEFAULT_UNLOCKED: TrinketId[] = [
  'velvet_slippers',
  'winding_key',
  'spare_coil',
  'rubber_casters',
];

export function loadProgression(): LocalProgression {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        sparkShards: 30,
        deepestFloor: 0,
        research: { jack: 0, hound: 0, marionette: 0 },
        unlockedTrinkets: [...DEFAULT_UNLOCKED],
        playerName: 'Tinker',
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalProgression>;
    return {
      sparkShards: typeof parsed.sparkShards === 'number' ? parsed.sparkShards : 30,
      deepestFloor: typeof parsed.deepestFloor === 'number' ? parsed.deepestFloor : 0,
      research: {
        jack: parsed.research?.jack ?? 0,
        hound: parsed.research?.hound ?? 0,
        marionette: parsed.research?.marionette ?? 0,
      },
      unlockedTrinkets: Array.isArray(parsed.unlockedTrinkets)
        ? Array.from(new Set([...DEFAULT_UNLOCKED, ...parsed.unlockedTrinkets]))
        : [...DEFAULT_UNLOCKED],
      playerName: typeof parsed.playerName === 'string' && parsed.playerName ? parsed.playerName : 'Tinker',
    };
  } catch {
    return {
      sparkShards: 30,
      deepestFloor: 0,
      research: { jack: 0, hound: 0, marionette: 0 },
      unlockedTrinkets: [...DEFAULT_UNLOCKED],
      playerName: 'Tinker',
    };
  }
}

export function saveProgression(data: LocalProgression): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function canUnlockTrinket(prog: LocalProgression, trinketId: TrinketId): boolean {
  if (prog.unlockedTrinkets.includes(trinketId)) return false;
  const def = TRINKETS[trinketId];
  return Boolean(def && prog.sparkShards >= def.cost);
}
