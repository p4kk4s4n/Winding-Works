import { CHARACTERS, TRINKETS } from '../../../shared/gameData';
import type {
  CharacterId,
  EnemyType,
  ModelVariant,
  TrinketId,
} from '../../../shared/types';

export type ModelSelectionMap = Record<CharacterId | EnemyType, ModelVariant>;

export interface LocalProgression {
  sparkShards: number;
  deepestFloor: number;
  totalRuns: number;
  research: Record<EnemyType, number>;
  unlockedCharacters: CharacterId[];
  unlockedTrinkets: TrinketId[];
  selectedVariants: ModelSelectionMap;
  playerName: string;
}

const LEGACY_STORAGE_KEY = 'winding_works_progression_v1';
const STORAGE_KEY = 'winding_works_progression_v2';

export const DEFAULT_SELECTED_VARIANTS: ModelSelectionMap = {
  pip: 'A',
  bram: 'A',
  kiki: 'A',
  luma: 'A',
  mochi: 'A',
  gordo: 'A',
  sora: 'A',
  vex: 'A',
  jack: 'A',
  hound: 'A',
  marionette: 'A',
};

export function createDefaultProgression(playerName = 'Tinker'): LocalProgression {
  return {
    sparkShards: 5000,
    deepestFloor: 0,
    totalRuns: 0,
    research: { jack: 0, hound: 0, marionette: 0 },
    unlockedCharacters: ['pip'],
    unlockedTrinkets: [],
    selectedVariants: { ...DEFAULT_SELECTED_VARIANTS },
    playerName,
  };
}

export function loadProgression(): LocalProgression {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Cleanly migrate player name & deepest floor from v1 while resetting inflated shards/research
      let inheritedName = 'Tinker';
      let inheritedFloor = 0;
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        try {
          const legacy = JSON.parse(legacyRaw) as Partial<LocalProgression>;
          if (typeof legacy.playerName === 'string' && legacy.playerName.trim()) {
            inheritedName = legacy.playerName.trim().slice(0, 16);
          }
          if (typeof legacy.deepestFloor === 'number' && legacy.deepestFloor >= 0) {
            inheritedFloor = legacy.deepestFloor;
          }
        } catch {
          // Ignore malformed legacy save
        }
      }
      const migrated = createDefaultProgression(inheritedName);
      migrated.deepestFloor = inheritedFloor;
      saveProgression(migrated);
      return migrated;
    }

    const parsed = JSON.parse(raw) as Partial<LocalProgression>;
    const unlockedChars = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(
          new Set([
            'pip' as CharacterId,
            ...parsed.unlockedCharacters.filter((c): c is CharacterId => Boolean(CHARACTERS[c])),
          ])
        )
      : (['pip'] as CharacterId[]);

    const unlockedTrinkets = Array.isArray(parsed.unlockedTrinkets)
      ? Array.from(
          new Set(parsed.unlockedTrinkets.filter((t): t is TrinketId => Boolean(TRINKETS[t])))
        )
      : [];

    const variants: ModelSelectionMap = {
      ...DEFAULT_SELECTED_VARIANTS,
      ...(parsed.selectedVariants ?? {}),
    };

    return {
      sparkShards: typeof parsed.sparkShards === 'number' ? Math.max(0, parsed.sparkShards) : 5000,
      deepestFloor: typeof parsed.deepestFloor === 'number' ? Math.max(0, parsed.deepestFloor) : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, parsed.totalRuns) : 0,
      research: {
        jack: Math.min(100, Math.max(0, parsed.research?.jack ?? 0)),
        hound: Math.min(100, Math.max(0, parsed.research?.hound ?? 0)),
        marionette: Math.min(100, Math.max(0, parsed.research?.marionette ?? 0)),
      },
      unlockedCharacters: unlockedChars,
      unlockedTrinkets,
      selectedVariants: variants,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim().slice(0, 16)
          : 'Tinker',
    };
  } catch {
    return createDefaultProgression();
  }
}

export function saveProgression(data: LocalProgression): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgression(keepName = true): LocalProgression {
  const current = loadProgression();
  const next = createDefaultProgression(keepName ? current.playerName : 'Tinker');
  saveProgression(next);
  return next;
}

export function canUnlockTrinket(prog: LocalProgression, trinketId: TrinketId): boolean {
  if (prog.unlockedTrinkets.includes(trinketId)) return false;
  const def = TRINKETS[trinketId];
  return Boolean(def && prog.sparkShards >= def.cost);
}

export function getCharacterUnlockStatus(
  prog: LocalProgression,
  charId: CharacterId
): { unlocked: boolean; canUnlock: boolean; missingShards: number; missingResearch?: string } {
  if (prog.unlockedCharacters.includes(charId)) {
    return { unlocked: true, canUnlock: false, missingShards: 0 };
  }
  const def = CHARACTERS[charId];
  const missingShards = Math.max(0, def.unlockCost - prog.sparkShards);
  let missingResearch: string | undefined;
  if (def.researchReq) {
    const cur = prog.research[def.researchReq.enemy] ?? 0;
    if (cur < def.researchReq.pct) {
      missingResearch = `Needs ${def.researchReq.pct}% ${def.researchReq.enemy.toUpperCase()} Research (currently ${cur}%)`;
    }
  }
  return {
    unlocked: false,
    canUnlock: missingShards === 0 && !missingResearch,
    missingShards,
    missingResearch,
  };
}
