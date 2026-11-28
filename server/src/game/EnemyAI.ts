import {
  ENEMY_ARCHETYPES,
  getPlayerStealthScore,
  resolveCircleGridCollision,
} from '../../../shared/gameData';
import type {
  DecoyState,
  EnemyState,
  FloorLayout,
  GamePhase,
  PerkCardId,
  PlayerState,
  SoundEventPayload,
  SteamZoneState,
} from '../../../shared/types';
import { findNextWaypoint, hasLineOfSight } from './FloorGenerator';

export interface EnemyRuntime extends EnemyState {
  patrolPoints: { x: number; z: number }[];
  patrolIdx: number;
  losLostAt: number;
  investigatePos: { x: number; z: number } | null;
}

export function createEnemyRuntime(
  id: string,
  type: EnemyState['type'],
  x: number,
  z: number,
  patrolPoints: { x: number; z: number }[]
): EnemyRuntime {
  return {
    id,
    type,
    x,
    z,
    yaw: 0,
    state: 'patrol',
    targetId: null,
    speed: ENEMY_ARCHETYPES[type].speed,
    alertUntil: 0,
    patrolPoints,
    patrolIdx: 0,
    losLostAt: 0,
    investigatePos: null,
  };
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function updateEnemies(
  enemies: EnemyRuntime[],
  players: PlayerState[],
  layout: FloorLayout,
  steamZones: SteamZoneState[],
  decoys: DecoyState[],
  perks: PerkCardId[],
  phase: GamePhase,
  dt: number,
  now: number,
  playerInvulnUntil: Map<string, number>,
  onSound: (sound: SoundEventPayload) => void
): void {
  const quietFactor = perks.includes('quiet_floors') ? 0.88 : 1;
  const panicMult = phase === 'panic' ? 1.2 : 1;
  const livingTargets = players.filter((p) => p.alive && !p.inLift);

  for (const enemy of enemies) {
    const arch = ENEMY_ARCHETYPES[enemy.type];
    const halfConeRad = ((arch.visionAngleDeg / 2) * Math.PI) / 180;

    // 1. Check active Wind-Up Decoy distraction first
    let activeDecoy: DecoyState | null = null;
    let bestDecoyDist = 13;
    for (const decoy of decoys) {
      if (decoy.expiresAt <= now) continue;
      const d = Math.hypot(decoy.x - enemy.x, decoy.z - enemy.z);
      if (
        d < bestDecoyDist &&
        hasLineOfSight(enemy.x, enemy.z, decoy.x, decoy.z, layout, steamZones, now)
      ) {
        bestDecoyDist = d;
        activeDecoy = decoy;
      }
    }

    if (activeDecoy) {
      enemy.state = 'investigate';
      enemy.targetId = null;
      enemy.investigatePos = { x: activeDecoy.x, z: activeDecoy.z };
    } else {
      // 2. Evaluate all visible players and apply Stealth-priority targeting
      let chosenTarget: PlayerState | null = null;
      let chosenPriority = Infinity; // Lower = higher aggro priority

      for (const player of livingTargets) {
        const dx = player.x - enemy.x;
        const dz = player.z - enemy.z;
        const dist = Math.hypot(dx, dz);

        // Kiki's Bell Dash taunts enemies within 14 units
        const isTauntedKiki =
          player.characterId === 'kiki' &&
          player.abilityActiveUntil > now &&
          dist < 14;

        const stealthScore = getPlayerStealthScore(player, perks);
        // Stealth reduces vision distance (crouching adds an extra 0.68x concealment)
        const stealthRangeMult = Math.max(0.55, 1.25 - stealthScore * 0.11);
        const crouchRangeMult = player.isCrouching ? 0.68 : 1;
        const maxRange = arch.visionRange * stealthRangeMult * crouchRangeMult * quietFactor;

        if (!isTauntedKiki && dist > maxRange) continue;

        // Check angle unless very close (footstep proximity: tighter when crouched) or taunted
        const proximityRadius = player.isCrouching ? 1.35 : 2.3;
        if (!isTauntedKiki && dist > proximityRadius) {
          const angleToPlayer = Math.atan2(dx, dz);
          const diff = Math.abs(normalizeAngle(angleToPlayer - enemy.yaw));
          if (diff > halfConeRad) continue;
        }

        if (
          !isTauntedKiki &&
          !hasLineOfSight(
            enemy.x,
            enemy.z,
            player.x,
            player.z,
            layout,
            steamZones,
            now,
            player.isCrouching
          )
        ) {
          continue;
        }

        // Stealth Priority Targeting: lowest stealth score wins aggro!
        const priority = isTauntedKiki ? -100 : stealthScore;
        if (priority < chosenPriority) {
          chosenPriority = priority;
          chosenTarget = player;
        }
      }

      if (chosenTarget) {
        enemy.state = 'chase';
        enemy.targetId = chosenTarget.id;
        enemy.losLostAt = 0;
        enemy.investigatePos = { x: chosenTarget.x, z: chosenTarget.z };
      } else if (enemy.state === 'chase') {
        if (enemy.losLostAt === 0) {
          enemy.losLostAt = now;
        }
        const targetPlayer = livingTargets.find((p) => p.id === enemy.targetId);
        const dropDelayMs = targetPlayer?.isCrouching
          ? Math.min(2000, arch.attentionSpanSec * 600)
          : arch.attentionSpanSec * 1000;
        if (now - enemy.losLostAt >= dropDelayMs) {
          enemy.state = 'patrol';
          enemy.targetId = null;
          enemy.investigatePos = null;
          enemy.losLostAt = 0;
        }
      }
    }

    // 3. Determine steering destination
    let goalX = enemy.x;
    let goalZ = enemy.z;
    let moveSpeed = arch.speed * panicMult;

    if (enemy.state === 'chase' && enemy.targetId) {
      const target = livingTargets.find((p) => p.id === enemy.targetId);
      if (target) {
        enemy.investigatePos = { x: target.x, z: target.z };
        goalX = target.x;
        goalZ = target.z;
      } else if (enemy.investigatePos) {
        goalX = enemy.investigatePos.x;
        goalZ = enemy.investigatePos.z;
      }
      moveSpeed *= 1.08;
    } else if (enemy.state === 'investigate' && enemy.investigatePos) {
      goalX = enemy.investigatePos.x;
      goalZ = enemy.investigatePos.z;
      if (Math.hypot(goalX - enemy.x, goalZ - enemy.z) < 1.1) {
        enemy.state = 'patrol';
        enemy.investigatePos = null;
      }
    } else {
      // Patrol
      const wp = enemy.patrolPoints[enemy.patrolIdx];
      if (wp) {
        if (Math.hypot(wp.x - enemy.x, wp.z - enemy.z) < 1.25) {
          enemy.patrolIdx = (enemy.patrolIdx + 1) % enemy.patrolPoints.length;
        }
        const nextWp = enemy.patrolPoints[enemy.patrolIdx] ?? wp;
        goalX = nextWp.x;
        goalZ = nextWp.z;
      }
      moveSpeed *= 0.72;
    }

    //Marionette erratic sway
    if (enemy.type === 'marionette' && enemy.state === 'patrol') {
      moveSpeed *= 0.85 + 0.3 * Math.sin(now * 0.004 + enemy.patrolIdx);
    }

    enemy.speed = moveSpeed;

    const waypoint = findNextWaypoint(enemy.x, enemy.z, goalX, goalZ, layout);
    const dirX = waypoint.x - enemy.x;
    const dirZ = waypoint.z - enemy.z;
    const len = Math.hypot(dirX, dirZ);

    if (len > 0.05) {
      const nx = dirX / len;
      const nz = dirZ / len;
      const nextPos = resolveCircleGridCollision(
        enemy.x + nx * moveSpeed * dt,
        enemy.z + nz * moveSpeed * dt,
        0.52,
        layout,
        true
      );
      enemy.x = nextPos.x;
      enemy.z = nextPos.z;
      enemy.yaw = Math.atan2(nx, nz);
    }

    // 4. Contact damage check
    for (const player of livingTargets) {
      const d = Math.hypot(player.x - enemy.x, player.z - enemy.z);
      const invuln = playerInvulnUntil.get(player.id) ?? 0;
      if (d < 0.95 && now > invuln) {
        player.hearts = Math.max(0, player.hearts - 1);
        player.hitFlashUntil = now + 450;
        playerInvulnUntil.set(player.id, now + 2200);
        if (player.characterId === 'pip') {
          // Pip Passive: Hot Spill (+35% speed burst for 3s)
          player.speedBoostUntil = now + 3000;
        }
        if (player.hearts <= 0) {
          player.alive = false;
          player.isExtracting = false;
          player.extractingCoreId = null;
          player.animationState = 'dead';
        } else {
          player.animationState = 'hit';
        }
        onSound({ type: 'hit', x: player.x, z: player.z });
      }
    }
  }
}
