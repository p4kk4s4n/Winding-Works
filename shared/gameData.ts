import type {
  CharacterDefinition,
  CharacterId,
  EnemyArchetype,
  EnemyType,
  FloorLayout,
  PerkCardDefinition,
  PerkCardId,
  PlayerState,
  RunRewardBreakdown,
  RunStats,
  ShopItemDefinition,
  ShopItemId,
  TrinketDefinition,
  TrinketId,
} from './types';

export const CHARACTERS: Record<CharacterId, CharacterDefinition> = {
  pip: {
    id: 'pip',
    name: 'Pip',
    subtitle: 'Porcelain Teacup Sprite',
    hearts: 3,
    stars: { skill: 3, speed: 3, stamina: 3, stealth: 3, extract: 3 },
    abilityName: 'Hot Spill',
    abilityType: 'passive',
    abilityCooldownSec: 0,
    abilityDescription: 'Passive: +35% speed burst for 3s whenever taking damage.',
    unlockCost: 0,
    palette: {
      primary: '#f4ecdc',
      secondary: '#349099',
      accent: '#d8b25a',
      glow: '#7fd4dc',
    },
  },
  bram: {
    id: 'bram',
    name: 'Bram',
    subtitle: 'Brass Pocket-Watch Automaton',
    hearts: 3,
    stars: { skill: 4, speed: 2, stamina: 2, stealth: 2, extract: 5 },
    abilityName: 'Overclock',
    abilityType: 'active',
    abilityCooldownSec: 45,
    abilityDescription: 'Active: +25% extraction speed for 8s (45s CD).',
    unlockCost: 15000,
    palette: {
      primary: '#c89c4e',
      secondary: '#7a2b36',
      accent: '#4aa69b',
      glow: '#ffe082',
    },
  },
  kiki: {
    id: 'kiki',
    name: 'Kiki',
    subtitle: 'Roller-Skate Cat Plush',
    hearts: 3,
    stars: { skill: 2, speed: 5, stamina: 4, stealth: 1, extract: 3 },
    abilityName: 'Bell Dash',
    abilityType: 'active',
    abilityCooldownSec: 35,
    abilityDescription: 'Active: Taunts nearby enemies onto Kiki + 4s speed boost (35s CD).',
    unlockCost: 22000,
    palette: {
      primary: '#d98cd2',
      secondary: '#7ae0c8',
      accent: '#ff7ae0',
      glow: '#7ae0c8',
    },
  },
  luma: {
    id: 'luma',
    name: 'Luma',
    subtitle: 'Sea-Glass Firefly Lantern',
    hearts: 3,
    stars: { skill: 2, speed: 3, stamina: 3, stealth: 5, extract: 2 },
    abilityName: 'Dim / Glow',
    abilityType: 'toggle',
    abilityCooldownSec: 2,
    abilityDescription:
      'Toggle: Dim reduces detection range; Glow illuminates Blackouts & outlines enemies.',
    unlockCost: 45000,
    researchReq: { enemy: 'jack', pct: 25 },
    palette: {
      primary: '#ffcf6b',
      secondary: '#7f9478',
      accent: '#e8d9b5',
      glow: '#ffd97d',
    },
  },
  mochi: {
    id: 'mochi',
    name: 'Mochi',
    subtitle: 'Origami Fox',
    hearts: 3,
    stars: { skill: 3, speed: 3, stamina: 3, stealth: 4, extract: 2 },
    abilityName: 'Mend Stitch',
    abilityType: 'active',
    abilityCooldownSec: 60,
    abilityDescription:
      'Active: Spends 50 Brass Tokens to heal 1 Heart on the nearest injured ally (60s CD).',
    unlockCost: 30000,
    palette: {
      primary: '#d36841',
      secondary: '#e8cdb0',
      accent: '#4a3128',
      glow: '#ffb184',
    },
  },
  gordo: {
    id: 'gordo',
    name: 'Gordo',
    subtitle: 'Cast-Iron Kettle Bear',
    hearts: 4,
    stars: { skill: 4, speed: 2, stamina: 3, stealth: 2, extract: 3 },
    abilityName: 'Steam Veil',
    abilityType: 'active',
    abilityCooldownSec: 45,
    abilityDescription:
      'Active: Spawns an opaque 5s steam zone that breaks enemy line-of-sight (45s CD).',
    unlockCost: 58000,
    researchReq: { enemy: 'hound', pct: 35 },
    palette: {
      primary: '#4c5766',
      secondary: '#465c7d',
      accent: '#d47a49',
      glow: '#d8ecff',
    },
  },
  sora: {
    id: 'sora',
    name: 'Sora',
    subtitle: 'Music-Box Songbird',
    hearts: 3,
    stars: { skill: 3, speed: 3, stamina: 2, stealth: 3, extract: 4 },
    abilityName: 'Lullaby Tempo',
    abilityType: 'active',
    abilityCooldownSec: 50,
    abilityDescription:
      'Active: Buffs nearby allies’ Skill Check zone size & stamina regen for 10s (50s CD).',
    unlockCost: 70000,
    researchReq: { enemy: 'hound', pct: 45 },
    palette: {
      primary: '#7bbbe0',
      secondary: '#e5c69e',
      accent: '#d4a243',
      glow: '#a9dcfa',
    },
  },
  vex: {
    id: 'vex',
    name: 'Vex',
    subtitle: 'Mini-CRT Television Imp',
    hearts: 2,
    stars: { skill: 5, speed: 3, stamina: 2, stealth: 2, extract: 4 },
    abilityName: 'Signal Ping',
    abilityType: 'active',
    abilityCooldownSec: 40,
    abilityDescription:
      'Active: Highlights all remaining Dynamo Cores and Unraveled through walls for 6s (40s CD).',
    unlockCost: 85000,
    researchReq: { enemy: 'marionette', pct: 50 },
    palette: {
      primary: '#8ccab0',
      secondary: '#ffd24c',
      accent: '#4a5256',
      glow: '#ffd24c',
    },
  },
};

export const CHARACTER_LIST: CharacterDefinition[] = Object.values(CHARACTERS);

export const TRINKETS: Record<TrinketId, TrinketDefinition> = {
  velvet_slippers: {
    id: 'velvet_slippers',
    name: 'Velvet Slippers',
    description: '+10% Stealth (reduces Unraveled detection range).',
    cost: 15000,
    stealthBonus: 0.1,
  },
  winding_key: {
    id: 'winding_key',
    name: 'Winding Key',
    description: '+15% Dynamo Core extraction speed.',
    cost: 20000,
    extractBonus: 0.15,
  },
  spare_coil: {
    id: 'spare_coil',
    name: 'Spare Coil',
    description: '+35 Maximum Stamina.',
    cost: 25000,
    staminaBonus: 35,
  },
  rubber_casters: {
    id: 'rubber_casters',
    name: 'Rubber Casters',
    description: '+8% Run & Sprint Speed.',
    cost: 30000,
    speedBonus: 0.08,
  },
  magnifying_loupe: {
    id: 'magnifying_loupe',
    name: 'Magnifying Loupe',
    description: '+18% Skill Check Safe Zone width.',
    cost: 40000,
    skillZoneBonus: 0.18,
  },
  brass_pocket_charm: {
    id: 'brass_pocket_charm',
    name: 'Brass Pocket Charm',
    description: '+25% Brass Tokens earned from Cores & Capsules.',
    cost: 55000,
    brassBonus: 0.25,
  },
  clockwork_spring: {
    id: 'clockwork_spring',
    name: 'Clockwork Spring',
    description: '-15% Active Ability cooldown duration.',
    cost: 75000,
    cooldownReduction: 0.15,
  },
  porcelain_thimble: {
    id: 'porcelain_thimble',
    name: 'Porcelain Thimble',
    description: '+20% Stamina regeneration rate.',
    cost: 90000,
    staminaRegenBonus: 0.2,
  },
};

export const TRINKET_LIST: TrinketDefinition[] = Object.values(TRINKETS);

export const PERK_CARDS: Record<PerkCardId, PerkCardDefinition> = {
  oiled_gears: {
    id: 'oiled_gears',
    name: 'Oiled Gears',
    description: 'All players gain +15% Dynamo Core extraction speed.',
    badgeColor: '#e6a23c',
  },
  extra_fuse: {
    id: 'extra_fuse',
    name: 'Extra Fuse',
    description: 'Skill Check Perfect hits grant +6% extra Core progress.',
    badgeColor: '#f7ba2a',
  },
  backup_battery: {
    id: 'backup_battery',
    name: 'Backup Battery',
    description: 'Brighter flashlights and +25 Max Stamina for the team.',
    badgeColor: '#4cc9f0',
  },
  quiet_floors: {
    id: 'quiet_floors',
    name: 'Quiet Floors',
    description: 'Unraveled vision and footstep detection range reduced by 12%.',
    badgeColor: '#9b72cf',
  },
  lift_delay: {
    id: 'lift_delay',
    name: 'Lift Delay +10s',
    description: 'Adds +10 seconds to the Panic Mode Service Lift countdown.',
    badgeColor: '#ef476f',
  },
  second_wind: {
    id: 'second_wind',
    name: 'Second Wind',
    description: 'Everyone immediately heals 1 Heart (up to max) and gains +15% Stamina regen.',
    badgeColor: '#06d6a0',
  },
  polished_axles: {
    id: 'polished_axles',
    name: 'Polished Axles',
    description: 'Team movement speed increased by +8%.',
    badgeColor: '#38bdf8',
  },
  golden_cogs: {
    id: 'golden_cogs',
    name: 'Golden Cogs',
    description: 'Every completed Core awards +20 bonus Brass Tokens to the whole team.',
    badgeColor: '#fbbf24',
  },
  quick_hands: {
    id: 'quick_hands',
    name: 'Quick Hands',
    description: 'Skill Check Safe Zones are 20% wider for all players.',
    badgeColor: '#34d399',
  },
  tinkers_blessing: {
    id: 'tinkers_blessing',
    name: "Tinker's Blessing",
    description: 'Active ability cooldowns recover 15% faster.',
    badgeColor: '#a78bfa',
  },
  overcharged_coils: {
    id: 'overcharged_coils',
    name: 'Overcharged Coils',
    description: 'Start every floor with the first Core already 20% wound.',
    badgeColor: '#f59e0b',
  },
  reinforced_springs: {
    id: 'reinforced_springs',
    name: 'Reinforced Springs',
    description: '+20% Stamina regeneration for the whole team.',
    badgeColor: '#60a5fa',
  },
};

export const PERK_CARD_LIST: PerkCardDefinition[] = Object.values(PERK_CARDS);

export const SHOP_ITEMS: Record<ShopItemId, ShopItemDefinition> = {
  oil_can: {
    id: 'oil_can',
    name: 'Oil Can',
    description: 'Instantly refills 100% of your Stamina.',
    cost: 30,
  },
  bandage_ribbon: {
    id: 'bandage_ribbon',
    name: 'Bandage Ribbon',
    description: 'Restores 1 Heart immediately.',
    cost: 65,
  },
  wind_up_decoy: {
    id: 'wind_up_decoy',
    name: 'Wind-Up Decoy',
    description: 'Drops a chattering toy that lures nearby Unraveled for 7s.',
    cost: 45,
  },
  spark_soda: {
    id: 'spark_soda',
    name: 'Spark Soda',
    description: '+35% Sprint & Walk speed boost for 6s.',
    cost: 40,
  },
};

export const SHOP_ITEM_LIST: ShopItemDefinition[] = Object.values(SHOP_ITEMS);

export const ENEMY_ARCHETYPES: Record<EnemyType, EnemyArchetype> = {
  jack: {
    type: 'jack',
    name: 'Unraveled Jack-in-the-Box',
    minFloor: 1,
    speed: 4.6,
    visionRange: 11.5,
    visionAngleDeg: 75,
    attentionSpanSec: 3.5,
    description: 'Sprung clockwork patroller with steady pursuit and line-of-sight tracking.',
    counterTip: 'Duck behind tall shelves or workbenches for 2s to break its spring lock-on.',
  },
  hound: {
    type: 'hound',
    name: 'Unraveled Wind-Up Hound',
    minFloor: 2,
    speed: 6.0,
    visionRange: 9.5,
    visionAngleDeg: 65,
    attentionSpanSec: 3.0,
    description: 'Fast sprinter with a shorter attention span. Hard to outrun in hallways.',
    counterTip: 'Narrow 65° FOV — cut sharp 90° corners or drop a Steam Veil before sprinting.',
  },
  marionette: {
    type: 'marionette',
    name: 'Unraveled Porcelain Marionette',
    minFloor: 3,
    speed: 5.2,
    visionRange: 14.5,
    visionAngleDeg: 105,
    attentionSpanSec: 4.0,
    description: 'High-threat stalker with a sweeping vision cone and erratic patrol cadence.',
    counterTip: 'Wide 105° cone — crouch early when its cyan eyes sweep down a corridor.',
  },
};

export function computeRunRewards(
  stats: RunStats,
  existingResearch: Record<EnemyType, number>
): RunRewardBreakdown {
  const capsulesTotal =
    (stats.capsulesCollected.jack ?? 0) +
    (stats.capsulesCollected.hound ?? 0) +
    (stats.capsulesCollected.marionette ?? 0);

  let floorBonus = 0;
  for (let f = 1; f <= stats.floorsCleared; f++) {
    floorBonus += 1400 + Math.max(0, f - 1) * 350;
  }

  const baseShards =
    350 +
    stats.coresCompleted * 450 +
    floorBonus +
    capsulesTotal * 250 +
    (stats.perfectSkillChecks ?? 0) * 150;

  let shardBonusPct = 0;
  const researchGains: Record<EnemyType, number> = {
    jack: 0,
    hound: 0,
    marionette: 0,
  };

  for (const type of ['jack', 'hound', 'marionette'] as EnemyType[]) {
    const cap = stats.capsulesCollected[type] ?? 0;
    const enc = stats.encounters?.[type] ?? 0;
    const clr = stats.floorsClearedWithEnemy?.[type] ?? 0;
    const pct = existingResearch[type] ?? 0;

    if (cap > 0 || enc > 0 || clr > 0) {
      if (pct >= 100) shardBonusPct += 15;
      else if (pct >= 50) shardBonusPct += 10;
    }

    const rawGain = cap * 3 + enc * 2 + clr * 2;
    researchGains[type] = Math.min(Math.max(0, 100 - pct), rawGain);
  }

  const researchBonusShards = Math.round((baseShards * shardBonusPct) / 100);
  return {
    baseShards,
    shardBonusPct,
    researchBonusShards,
    totalShards: baseShards + researchBonusShards,
    researchGains,
  };
}

export const MAX_PARTY_SIZE = 4;
export const PLAYER_RADIUS = 0.48;

export function getCharacterMaxStamina(
  charId: CharacterId,
  trinkets: TrinketId[],
  perks: PerkCardId[]
): number {
  const def = CHARACTERS[charId];
  let max = 85 + def.stars.stamina * 18;
  for (const t of trinkets) {
    max += TRINKETS[t]?.staminaBonus ?? 0;
  }
  if (perks.includes('backup_battery')) max += 25;
  return max;
}

export function getPlayerMoveSpeed(
  player: Pick<PlayerState, 'characterId' | 'trinkets' | 'speedBoostUntil'>,
  sprinting: boolean,
  crouching: boolean,
  perks: PerkCardId[],
  now: number
): number {
  const def = CHARACTERS[player.characterId];
  let base = 4.1 + def.stars.speed * 0.45;
  if (sprinting) base *= 1.48;
  else if (crouching) base *= 0.62;
  let mult = 1;
  for (const t of player.trinkets) {
    mult += TRINKETS[t]?.speedBonus ?? 0;
  }
  if (perks.includes('polished_axles')) mult += 0.08;
  if (player.speedBoostUntil > now) mult += 0.35;
  return base * mult;
}

export function getPlayerStealthScore(
  player: Pick<PlayerState, 'characterId' | 'trinkets' | 'lumaGlow' | 'isSprinting'> & {
    isCrouching?: boolean;
  },
  perks: PerkCardId[]
): number {
  const def = CHARACTERS[player.characterId];
  let score = def.stars.stealth;
  for (const t of player.trinkets) {
    if (TRINKETS[t]?.stealthBonus) score += 0.7;
  }
  if (player.characterId === 'luma') {
    score += player.lumaGlow ? -1.1 : 0.9;
  }
  if (player.isSprinting) score -= 0.75;
  if (player.isCrouching) score += 1.6;
  if (perks.includes('quiet_floors')) score += 0.5;
  return Math.max(0.2, score);
}

export function getPlayerExtractionRate(
  player: Pick<PlayerState, 'characterId' | 'trinkets' | 'abilityActiveUntil'>,
  perks: PerkCardId[],
  now: number
): number {
  const def = CHARACTERS[player.characterId];
  let rate = 5.5 + def.stars.extract * 1.45; // % per second
  let mult = 1;
  for (const t of player.trinkets) {
    mult += TRINKETS[t]?.extractBonus ?? 0;
  }
  if (perks.includes('oiled_gears')) mult += 0.15;
  if (player.characterId === 'bram' && player.abilityActiveUntil > now) {
    mult += 0.25;
  }
  return rate * mult;
}

export function getLobbyLayout(): FloorLayout {
  const width = 12;
  const height = 12;
  const tileSize = 2.5;
  const grid: number[][] = [];
  for (let r = 0; r < height; r++) {
    const row: number[] = [];
    for (let c = 0; c < width; c++) {
      if (r === 0 || r === height - 1 || c === 0 || c === width - 1) {
        row.push(1);
      } else {
        row.push(0);
      }
    }
    grid.push(row);
  }
  // Lift alcove at top center (rows 1..2, cols 4..7)
  for (let r = 1; r <= 2; r++) {
    for (let c = 4; c <= 7; c++) {
      grid[r][c] = 3;
    }
  }
  // Side walls framing the lift entrance
  grid[1][3] = 1;
  grid[2][3] = 1;
  grid[1][8] = 1;
  grid[2][8] = 1;

  // Decorative workbenches/shelves in the corners of the Lobby
  grid[5][2] = 2;
  grid[6][2] = 2;
  grid[5][9] = 2;
  grid[6][9] = 2;
  grid[9][4] = 2;
  grid[9][7] = 2;

  return {
    width,
    height,
    tileSize,
    grid,
    obstacles: [
      { row: 5, col: 2, variant: 'tall_shelf', rotationY: Math.PI / 2, blocksFullLos: true },
      { row: 6, col: 2, variant: 'crate_stack', rotationY: 0, blocksFullLos: true },
      { row: 5, col: 9, variant: 'armoire', rotationY: -Math.PI / 2, blocksFullLos: true },
      { row: 6, col: 9, variant: 'tall_shelf', rotationY: -Math.PI / 2, blocksFullLos: true },
      { row: 9, col: 4, variant: 'workbench', rotationY: 0, blocksFullLos: false },
      { row: 9, col: 7, variant: 'workbench', rotationY: Math.PI, blocksFullLos: false },
    ],
    liftBounds: {
      minX: 4 * tileSize,
      maxX: 8 * tileSize,
      minZ: 1 * tileSize,
      maxZ: 3 * tileSize,
    },
    liftDoorZ: 3 * tileSize,
    spawnPoint: { x: 6 * tileSize, z: 7 * tileSize },
  };
}

export function isPointInLift(x: number, z: number, layout: FloorLayout): boolean {
  const { minX, maxX, minZ, maxZ } = layout.liftBounds;
  return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
}

export function resolveCircleGridCollision(
  x: number,
  z: number,
  radius: number,
  layout: FloorLayout,
  liftDoorClosed = false
): { x: number; z: number } {
  const { width, height, tileSize, grid } = layout;
  let rx = x;
  let rz = z;

  const minCol = Math.max(0, Math.floor((rx - radius) / tileSize) - 1);
  const maxCol = Math.min(width - 1, Math.floor((rx + radius) / tileSize) + 1);
  const minRow = Math.max(0, Math.floor((rz - radius) / tileSize) - 1);
  const maxRow = Math.min(height - 1, Math.floor((rz + radius) / tileSize) + 1);

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      const cell = grid[r][c];
      const solid = cell === 1 || cell === 2 || (liftDoorClosed && cell === 3);
      if (!solid) continue;

      const tileMinX = c * tileSize;
      const tileMaxX = (c + 1) * tileSize;
      const tileMinZ = r * tileSize;
      const tileMaxZ = (r + 1) * tileSize;

      const closestX = Math.max(tileMinX, Math.min(rx, tileMaxX));
      const closestZ = Math.max(tileMinZ, Math.min(rz, tileMaxZ));

      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Center inside solid tile: push out along shallowest axis
          const leftPen = rx - tileMinX;
          const rightPen = tileMaxX - rx;
          const topPen = rz - tileMinZ;
          const botPen = tileMaxZ - rz;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === leftPen) rx = tileMinX - radius;
          else if (minPen === rightPen) rx = tileMaxX + radius;
          else if (minPen === topPen) rz = tileMinZ - radius;
          else rz = tileMaxZ + radius;
        }
      }
    }
  }

  return {
    x: Math.max(radius, Math.min(width * tileSize - radius, rx)),
    z: Math.max(radius, Math.min(height * tileSize - radius, rz)),
  };
}
