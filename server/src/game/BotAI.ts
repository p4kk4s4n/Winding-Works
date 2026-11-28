import { isPointInLift } from '../../../shared/gameData';
import type {
  DynamoCoreState,
  FloorLayout,
  GamePhase,
  PlayerInput,
  PlayerState,
} from '../../../shared/types';
import type { EnemyRuntime } from './EnemyAI';
import { findNextWaypoint } from './FloorGenerator';

export interface BotMemory {
  nextSkillCheckAt: number;
  wanderTarget: { x: number; z: number } | null;
}

export function computeBotInput(
  bot: PlayerState,
  memory: BotMemory,
  phase: GamePhase,
  layout: FloorLayout,
  cores: DynamoCoreState[],
  enemies: EnemyRuntime[],
  now: number
): { input: PlayerInput; skillCheckOutcome: 'none' | 'good' | 'perfect' | 'fail' } {
  let moveX = 0;
  let moveZ = 0;
  let sprint = false;
  let interacting = false;
  let yaw = bot.yaw;
  let skillCheckOutcome: 'none' | 'good' | 'perfect' | 'fail' = 'none';

  if (!bot.alive) {
    return {
      input: { seq: 0, moveX: 0, moveZ: 0, sprint: false, crouch: false, yaw, interacting: false },
      skillCheckOutcome,
    };
  }

  // Lobby behavior: wait near or inside the Service Lift
  if (phase === 'lobby') {
    const liftCenter = {
      x: (layout.liftBounds.minX + layout.liftBounds.maxX) / 2,
      z: (layout.liftBounds.minZ + layout.liftBounds.maxZ) / 2,
    };
    const d = Math.hypot(liftCenter.x - bot.x, liftCenter.z - bot.z);
    if (d > 1.3) {
      const wp = findNextWaypoint(bot.x, bot.z, liftCenter.x, liftCenter.z, layout);
      const dx = wp.x - bot.x;
      const dz = wp.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      moveX = dx / len;
      moveZ = dz / len;
      yaw = Math.atan2(moveX, moveZ);
    }
    return {
      input: { seq: 0, moveX, moveZ, sprint: false, crouch: false, yaw, interacting: false },
      skillCheckOutcome,
    };
  }

  // Panic Mode: race back into the Service Lift
  if (phase === 'panic') {
    if (isPointInLift(bot.x, bot.z, layout)) {
      return {
        input: { seq: 0, moveX: 0, moveZ: 0, sprint: false, crouch: false, yaw, interacting: false },
        skillCheckOutcome,
      };
    }
    const liftCenter = {
      x: (layout.liftBounds.minX + layout.liftBounds.maxX) / 2,
      z: (layout.liftBounds.minZ + layout.liftBounds.maxZ) / 2,
    };
    const wp = findNextWaypoint(bot.x, bot.z, liftCenter.x, liftCenter.z, layout);
    const dx = wp.x - bot.x;
    const dz = wp.z - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    moveX = dx / len;
    moveZ = dz / len;
    yaw = Math.atan2(moveX, moveZ);
    sprint = bot.stamina > 10;
    return {
      input: { seq: 0, moveX, moveZ, sprint, crouch: false, yaw, interacting: false },
      skillCheckOutcome,
    };
  }

  // Playing phase: evade nearby threats first
  let closestEnemy: EnemyRuntime | null = null;
  let closestEnemyDist = Infinity;
  for (const enemy of enemies) {
    const d = Math.hypot(enemy.x - bot.x, enemy.z - bot.z);
    if (d < closestEnemyDist) {
      closestEnemyDist = d;
      closestEnemy = enemy;
    }
  }

  if (closestEnemy && closestEnemyDist < 6.5) {
    const awayX = bot.x - closestEnemy.x;
    const awayZ = bot.z - closestEnemy.z;
    const len = Math.hypot(awayX, awayZ) || 1;
    moveX = awayX / len;
    moveZ = awayZ / len;
    yaw = Math.atan2(moveX, moveZ);
    sprint = bot.stamina > 12;
    return {
      input: { seq: 0, moveX, moveZ, sprint, crouch: false, yaw, interacting: false },
      skillCheckOutcome,
    };
  }

  // Find nearest incomplete Dynamo Core
  let nearestCore: DynamoCoreState | null = null;
  let nearestCoreDist = Infinity;
  for (const core of cores) {
    if (core.completed) continue;
    const d = Math.hypot(core.x - bot.x, core.z - bot.z);
    if (d < nearestCoreDist) {
      nearestCoreDist = d;
      nearestCore = core;
    }
  }

  if (nearestCore) {
    if (nearestCoreDist < 2.2) {
      interacting = true;
      yaw = Math.atan2(nearestCore.x - bot.x, nearestCore.z - bot.z);
      if (now >= memory.nextSkillCheckAt) {
        memory.nextSkillCheckAt = now + 5200 + Math.random() * 2500;
        const roll = Math.random();
        if (roll < 0.16) skillCheckOutcome = 'perfect';
        else if (roll < 0.92) skillCheckOutcome = 'good';
        else skillCheckOutcome = 'fail';
      }
    } else {
      const wp = findNextWaypoint(bot.x, bot.z, nearestCore.x, nearestCore.z, layout);
      const dx = wp.x - bot.x;
      const dz = wp.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      moveX = dx / len;
      moveZ = dz / len;
      yaw = Math.atan2(moveX, moveZ);
      sprint = nearestCoreDist > 12 && bot.stamina > bot.maxStamina * 0.45;
    }
  }

  return {
    input: { seq: 0, moveX, moveZ, sprint, crouch: false, yaw, interacting },
    skillCheckOutcome,
  };
}
