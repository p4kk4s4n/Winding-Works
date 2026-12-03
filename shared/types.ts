export type CharacterId =
  | 'pip'
  | 'bram'
  | 'kiki'
  | 'luma'
  | 'mochi'
  | 'gordo'
  | 'sora'
  | 'vex';

export type ModelVariant = 'A' | 'B';

export type TrinketId =
  | 'velvet_slippers'
  | 'winding_key'
  | 'spare_coil'
  | 'rubber_casters'
  | 'magnifying_loupe'
  | 'brass_pocket_charm'
  | 'clockwork_spring'
  | 'porcelain_thimble';

export type PerkCardId =
  | 'oiled_gears'
  | 'extra_fuse'
  | 'backup_battery'
  | 'quiet_floors'
  | 'lift_delay'
  | 'second_wind'
  | 'polished_axles'
  | 'golden_cogs'
  | 'quick_hands'
  | 'tinkers_blessing'
  | 'overcharged_coils'
  | 'reinforced_springs';

export type ShopItemId =
  | 'oil_can'
  | 'bandage_ribbon'
  | 'wind_up_decoy'
  | 'spark_soda';

export type EnemyType = 'jack' | 'hound' | 'marionette';

export type GamePhase =
  | 'lobby'
  | 'playing'
  | 'panic'
  | 'intermission_vote'
  | 'intermission_shop'
  | 'gameover';

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'extract'
  | 'hit'
  | 'dead';

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  subtitle: string;
  hearts: number;
  stars: {
    skill: number;
    speed: number;
    stamina: number;
    stealth: number;
    extract: number;
  };
  abilityName: string;
  abilityType: 'passive' | 'active' | 'toggle';
  abilityCooldownSec: number;
  abilityDescription: string;
  unlockCost: number;
  researchReq?: { enemy: EnemyType; pct: number };
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    glow: string;
  };
}

export interface TrinketDefinition {
  id: TrinketId;
  name: string;
  description: string;
  cost: number;
  stealthBonus?: number;
  extractBonus?: number;
  staminaBonus?: number;
  speedBonus?: number;
  skillZoneBonus?: number;
  brassBonus?: number;
  cooldownReduction?: number;
  staminaRegenBonus?: number;
}

export interface PerkCardDefinition {
  id: PerkCardId;
  name: string;
  description: string;
  badgeColor: string;
}

export interface ShopItemDefinition {
  id: ShopItemId;
  name: string;
  description: string;
  cost: number;
}

export interface EnemyArchetype {
  type: EnemyType;
  name: string;
  minFloor: number;
  speed: number;
  visionRange: number;
  visionAngleDeg: number;
  attentionSpanSec: number;
  description: string;
  counterTip: string;
}

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  characterId: CharacterId;
  trinkets: TrinketId[];
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hearts: number;
  maxHearts: number;
  stamina: number;
  maxStamina: number;
  isSprinting: boolean;
  isCrouching: boolean;
  exhaustedUntil: number;
  staminaRegenBlockedUntil: number;
  isExtracting: boolean;
  extractingCoreId: string | null;
  alive: boolean;
  inLift: boolean;
  brassTokens: number;
  abilityCooldown: number;
  abilityActiveUntil: number;
  lumaGlow: boolean;
  hitFlashUntil: number;
  speedBoostUntil: number;
  inventory: (ShopItemId | null)[];
  animationState: AnimationState;
}

export interface EnemyState {
  id: string;
  type: EnemyType;
  x: number;
  z: number;
  yaw: number;
  state: 'patrol' | 'alert' | 'chase' | 'investigate';
  targetId: string | null;
  speed: number;
  alertUntil: number;
}

export interface DynamoCoreState {
  id: string;
  x: number;
  z: number;
  progress: number;
  completed: boolean;
  activePlayerIds: string[];
}

export interface SteamZoneState {
  id: string;
  x: number;
  z: number;
  radius: number;
  expiresAt: number;
}

export interface DecoyState {
  id: string;
  x: number;
  z: number;
  expiresAt: number;
}

export interface CapsuleState {
  id: string;
  x: number;
  z: number;
  enemyType: EnemyType;
  collected: boolean;
}

export type FloorPickupType = 'oil_drop' | 'spark_battery' | 'bandage_spool';

export interface FloorPickupState {
  id: string;
  type: FloorPickupType;
  x: number;
  z: number;
  collected: boolean;
}

export type ObstacleVariant =
  | 'tall_shelf'
  | 'crate_stack'
  | 'workbench'
  | 'gear_pillar'
  | 'armoire';

export interface ObstacleProp {
  row: number;
  col: number;
  variant: ObstacleVariant;
  rotationY: number;
  blocksFullLos: boolean;
}

export interface FloorLayout {
  width: number;
  height: number;
  tileSize: number;
  grid: number[][]; // 0 = floor, 1 = wall, 2 = obstacle, 3 = liftFloor
  obstacles: ObstacleProp[];
  liftBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  liftDoorZ: number;
  spawnPoint: { x: number; z: number };
}

export interface SkillCheckPrompt {
  id: string;
  coreId: string;
  startedAt: number;
  durationMs: number;
  safeStart: number; // 0..1 fraction around circle
  safeSize: number;
  perfectStart: number;
  perfectSize: number;
}

export interface CardVoteState {
  options: PerkCardId[];
  votes: Record<string, PerkCardId>;
  endsAt: number;
}

export interface ShopState {
  items: ShopItemId[];
  endsAt: number;
  readyPlayerIds: string[];
}

export interface RunStats {
  coresCompleted: number;
  capsulesCollected: Record<EnemyType, number>;
  floorsCleared: number;
  sparkShardsEarned: number;
  perfectSkillChecks: number;
  encounters: Record<EnemyType, number>;
  floorsClearedWithEnemy: Record<EnemyType, number>;
}

export interface RunRewardBreakdown {
  baseShards: number;
  shardBonusPct: number;
  researchBonusShards: number;
  totalShards: number;
  researchGains: Record<EnemyType, number>;
}

export interface GameSnapshot {
  tick: number;
  serverTime: number;
  phase: GamePhase;
  floor: number;
  isBlackout: boolean;
  liftCountdown: number | null;
  panicEndsAt: number | null;
  players: PlayerState[];
  enemies: EnemyState[];
  cores: DynamoCoreState[];
  capsules: CapsuleState[];
  pickups: FloorPickupState[];
  steamZones: SteamZoneState[];
  decoys: DecoyState[];
  activePerks: PerkCardId[];
  voteState: CardVoteState | null;
  shopState: ShopState | null;
  vexPingUntil: number;
  floorLayoutHash: string;
  hostId: string | null;
  botCount: number;
  runStats: RunStats;
}

export interface PlayerInput {
  seq: number;
  moveX: number;
  moveZ: number;
  sprint: boolean;
  crouch: boolean;
  yaw: number;
  interacting: boolean;
}

export type SoundEventType =
  | 'tick'
  | 'skill_good'
  | 'skill_perfect'
  | 'skill_fail'
  | 'hit'
  | 'panic'
  | 'lift_bell'
  | 'ability'
  | 'core_done'
  | 'capsule'
  | 'pickup';

export interface SoundEventPayload {
  type: SoundEventType;
  x?: number;
  z?: number;
}

export interface LanInfoResponse {
  ip: string;
  port: number;
  url: string;
  candidates?: string[];
  version: string;
}
