import { ENEMY_ARCHETYPES } from '../../../shared/gameData';
import type {
  CapsuleState,
  DynamoCoreState,
  EnemyType,
  FloorLayout,
  FloorPickupState,
  FloorPickupType,
  ObstacleProp,
  ObstacleVariant,
  SteamZoneState,
} from '../../../shared/types';

export interface GeneratedFloor {
  layout: FloorLayout;
  cores: DynamoCoreState[];
  capsules: CapsuleState[];
  pickups: FloorPickupState[];
  enemySpawns: { type: EnemyType; x: number; z: number; patrolPoints: { x: number; z: number }[] }[];
}

function tileCenter(col: number, row: number, tileSize: number): { x: number; z: number } {
  return {
    x: (col + 0.5) * tileSize,
    z: (row + 0.5) * tileSize,
  };
}

function distSq(a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

export function generateFloor(floorNumber: number): GeneratedFloor {
  const width = 24;
  const height = 24;
  const tileSize = 2.5;

  // Start all open floor, bordered by walls
  const grid: number[][] = Array.from({ length: height }, (_, r) =>
    Array.from({ length: width }, (_, c) =>
      r === 0 || r === height - 1 || c === 0 || c === width - 1 ? 1 : 0
    )
  );

  // Build workroom divider walls with generous 2-tile doorways
  const roomRows = [7, 15];
  const roomCols = [8, 16];

  for (const r of roomRows) {
    for (let c = 1; c < width - 1; c++) {
      grid[r][c] = 1;
    }
  }
  for (const c of roomCols) {
    for (let r = 1; r < height - 1; r++) {
      grid[r][c] = 1;
    }
  }

  // Carve wide doorways through each wall segment
  const carveHorizontalDoor = (row: number, minC: number, maxC: number) => {
    const mid = minC + 1 + Math.floor(Math.random() * Math.max(1, maxC - minC - 3));
    grid[row][mid] = 0;
    grid[row][mid + 1] = 0;
  };
  const carveVerticalDoor = (col: number, minR: number, maxR: number) => {
    const mid = minR + 1 + Math.floor(Math.random() * Math.max(1, maxR - minR - 3));
    grid[mid][col] = 0;
    grid[mid + 1][col] = 0;
  };

  // Horizontal wall openings across cols 1..7, 9..15, 17..22
  for (const r of roomRows) {
    carveHorizontalDoor(r, 1, 7);
    carveHorizontalDoor(r, 9, 15);
    carveHorizontalDoor(r, 17, 22);
  }
  // Vertical wall openings across rows 1..6, 8..14, 16..22
  for (const c of roomCols) {
    carveVerticalDoor(c, 1, 6);
    carveVerticalDoor(c, 8, 14);
    carveVerticalDoor(c, 16, 22);
  }

  // Carve Service Lift alcove at top-center (rows 1..2, cols 10..13)
  for (let r = 1; r <= 2; r++) {
    for (let c = 10; c <= 13; c++) {
      grid[r][c] = 3;
    }
  }
  grid[1][9] = 1;
  grid[2][9] = 1;
  grid[1][14] = 1;
  grid[2][14] = 1;
  // Clear staging area outside lift door (rows 3..5, cols 10..13)
  for (let r = 3; r <= 5; r++) {
    for (let c = 10; c <= 13; c++) {
      grid[r][c] = 0;
    }
  }

  // Procedurally generate varied Toy Factory cover islands across the 9 room sectors
  const rawObstacles: ObstacleProp[] = [];
  const variantSpecs: { variant: ObstacleVariant; blocksFullLos: boolean }[] = [
    { variant: 'tall_shelf', blocksFullLos: true },
    { variant: 'crate_stack', blocksFullLos: true },
    { variant: 'workbench', blocksFullLos: false },
    { variant: 'gear_pillar', blocksFullLos: true },
    { variant: 'armoire', blocksFullLos: true },
  ];

  const sectors = [
    { r0: 2, r1: 5, c0: 2, c1: 6 },
    { r0: 2, r1: 5, c0: 10, c1: 14, skipLift: true },
    { r0: 2, r1: 5, c0: 18, c1: 21 },
    { r0: 9, r1: 13, c0: 2, c1: 6 },
    { r0: 9, r1: 13, c0: 10, c1: 14 },
    { r0: 9, r1: 13, c0: 18, c1: 21 },
    { r0: 17, r1: 21, c0: 2, c1: 6 },
    { r0: 17, r1: 21, c0: 10, c1: 14 },
    { r0: 17, r1: 21, c0: 18, c1: 21 },
  ];

  const placeCover = (r: number, c: number, specIdx: number, rotY: number) => {
    if (r <= 5 && c >= 9 && c <= 14) return; // Never block Lift staging area
    if (grid[r]?.[c] !== 0) return;
    // Do not plug wall doorway openings
    if (roomRows.includes(r) || roomCols.includes(c)) return;
    grid[r][c] = 2;
    const spec = variantSpecs[specIdx % variantSpecs.length];
    rawObstacles.push({
      row: r,
      col: c,
      variant: spec.variant,
      rotationY: rotY,
      blocksFullLos: spec.blocksFullLos,
    });
  };

  for (const sec of sectors) {
    if (sec.skipLift) continue;
    const midR = Math.floor((sec.r0 + sec.r1) / 2);
    const midC = Math.floor((sec.c0 + sec.c1) / 2);
    const pattern = Math.floor(Math.random() * 4);
    const rot = Math.floor(Math.random() * 4) * (Math.PI / 2);

    if (pattern === 0) {
      // 2-tile looping island in room center
      placeCover(midR, midC, Math.floor(Math.random() * 5), rot);
      placeCover(midR, midC + 1, Math.floor(Math.random() * 5), rot);
    } else if (pattern === 1) {
      // L-shaped kiting corner
      placeCover(midR, midC, 1, 0);
      placeCover(midR + 1, midC, 0, Math.PI / 2);
      placeCover(midR, midC + 1, 2, 0);
    } else if (pattern === 2) {
      // Diagonal dual pillars + workbench
      placeCover(midR - 1, midC - 1, 3, 0);
      placeCover(midR + 1, midC + 1, 4, Math.PI);
      placeCover(midR, midC, 2, rot);
    } else {
      // Vertical shelf & crate cluster
      placeCover(midR - 1, midC, 0, Math.PI / 2);
      placeCover(midR, midC, 1, 0);
      placeCover(midR + 1, midC + 1, 2, rot);
    }
  }

  // Guarantee connectivity from Lift entrance via BFS
  ensureFloorConnectivity(grid, 11, 3, width, height);
  const obstacles = rawObstacles.filter((o) => grid[o.row]?.[o.col] === 2);

  const layout: FloorLayout = {
    width,
    height,
    tileSize,
    grid,
    obstacles,
    liftBounds: {
      minX: 10 * tileSize,
      maxX: 14 * tileSize,
      minZ: 1 * tileSize,
      maxZ: 3 * tileSize,
    },
    liftDoorZ: 3 * tileSize,
    spawnPoint: { x: 12 * tileSize, z: 3.7 * tileSize },
  };

  // Gather candidate floor tiles away from the lift staging area
  const openTiles: { r: number; c: number; x: number; z: number }[] = [];
  for (let r = 2; r < height - 2; r++) {
    for (let c = 2; c < width - 2; c++) {
      if (grid[r][c] !== 0) continue;
      if (r <= 5 && c >= 9 && c <= 14) continue; // Keep lift doorway clear
      // Ensure at least 3 open orthogonal neighbors so cores/capsules aren't wedged
      let openNeighbors = 0;
      if (grid[r - 1][c] === 0) openNeighbors++;
      if (grid[r + 1][c] === 0) openNeighbors++;
      if (grid[r][c - 1] === 0) openNeighbors++;
      if (grid[r][c + 1] === 0) openNeighbors++;
      if (openNeighbors < 3) continue;

      const pos = tileCenter(c, r, tileSize);
      openTiles.push({ r, c, ...pos });
    }
  }

  // Shuffle open tiles
  for (let i = openTiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [openTiles[i], openTiles[j]] = [openTiles[j], openTiles[i]];
  }

  // Spawn 3 + floorNumber Dynamo Cores (capped at 8)
  const coreCount = Math.min(8, 3 + floorNumber);
  const cores: DynamoCoreState[] = [];
  const liftDoor = { x: 12 * tileSize, z: 3.5 * tileSize };

  for (const tile of openTiles) {
    if (cores.length >= coreCount) break;
    if (distSq(tile, liftDoor) < 9 * 9) continue;
    const tooClose = cores.some((core) => distSq(tile, core) < 7.5 * 7.5);
    if (tooClose) continue;
    cores.push({
      id: `core-${cores.length + 1}`,
      x: tile.x,
      z: tile.z,
      progress: 0,
      completed: false,
      activePlayerIds: [],
    });
  }

  // Fallback if map was tight
  for (const tile of openTiles) {
    if (cores.length >= coreCount) break;
    if (cores.some((c) => distSq(tile, c) < 4 * 4)) continue;
    cores.push({
      id: `core-${cores.length + 1}`,
      x: tile.x,
      z: tile.z,
      progress: 0,
      completed: false,
      activePlayerIds: [],
    });
  }

  // Spawn 3-4 Research Capsules
  const availableTypes = (Object.keys(ENEMY_ARCHETYPES) as EnemyType[]).filter(
    (t) => ENEMY_ARCHETYPES[t].minFloor <= Math.max(1, floorNumber)
  );
  const capsuleCount = Math.min(4, 2 + Math.floor(floorNumber / 2));
  const capsules: CapsuleState[] = [];
  for (const tile of openTiles) {
    if (capsules.length >= capsuleCount) break;
    if (cores.some((c) => distSq(tile, c) < 3.5 * 3.5)) continue;
    if (capsules.some((cap) => distSq(tile, cap) < 8 * 8)) continue;
    const enemyType =
      availableTypes[capsules.length % availableTypes.length] ?? 'jack';
    capsules.push({
      id: `cap-${capsules.length + 1}`,
      x: tile.x,
      z: tile.z,
      enemyType,
      collected: false,
    });
  }

  // Spawn 5-7 glowing Floor Pickups (Oil Cans, Spark Batteries, Bandage Ribbons)
  const pickupTypes: FloorPickupType[] = [
    'oil_drop',
    'oil_drop',
    'spark_battery',
    'oil_drop',
    'bandage_spool',
    'spark_battery',
    'oil_drop',
  ];
  const pickupCount = 5 + Math.min(2, Math.floor(floorNumber / 2));
  const pickups: FloorPickupState[] = [];
  for (const tile of openTiles) {
    if (pickups.length >= pickupCount) break;
    if (cores.some((c) => distSq(tile, c) < 3.0 * 3.0)) continue;
    if (capsules.some((cap) => distSq(tile, cap) < 3.0 * 3.0)) continue;
    if (pickups.some((pk) => distSq(tile, pk) < 6.0 * 6.0)) continue;
    pickups.push({
      id: `pickup-${pickups.length + 1}`,
      type: pickupTypes[pickups.length % pickupTypes.length],
      x: tile.x,
      z: tile.z,
      collected: false,
    });
  }

  // Spawn Unraveled enemies based on floor depth
  const enemyPool: EnemyType[] = ['jack'];
  if (floorNumber >= 2) enemyPool.push('hound');
  if (floorNumber >= 3) enemyPool.push('marionette');
  const enemyCount = Math.min(4, 1 + Math.floor(floorNumber * 0.75));

  const enemySpawns: GeneratedFloor['enemySpawns'] = [];
  const farTiles = openTiles
    .filter((t) => distSq(t, liftDoor) > 16 * 16)
    .sort((a, b) => distSq(b, liftDoor) - distSq(a, liftDoor));

  for (let i = 0; i < enemyCount; i++) {
    const type = enemyPool[i % enemyPool.length];
    const spawnTile = farTiles[i * 3] ?? openTiles[i] ?? { x: 40, z: 40 };
    const patrolPoints: { x: number; z: number }[] = [{ x: spawnTile.x, z: spawnTile.z }];

    for (let p = 0; p < 4; p++) {
      const candidate =
        openTiles[Math.floor(Math.random() * openTiles.length)] ?? spawnTile;
      patrolPoints.push({ x: candidate.x, z: candidate.z });
    }

    enemySpawns.push({
      type,
      x: spawnTile.x,
      z: spawnTile.z,
      patrolPoints,
    });
  }

  return { layout, cores, capsules, pickups, enemySpawns };
}

function ensureFloorConnectivity(
  grid: number[][],
  startC: number,
  startR: number,
  width: number,
  height: number
): void {
  const visited = Array.from({ length: height }, () =>
    new Array<boolean>(width).fill(false)
  );
  const queue: [number, number][] = [[startR, startC]];
  visited[startR][startC] = true;

  const isPassable = (r: number, c: number) => grid[r][c] === 0 || grid[r][c] === 3;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (
        nr > 0 &&
        nr < height - 1 &&
        nc > 0 &&
        nc < width - 1 &&
        !visited[nr][nc] &&
        isPassable(nr, nc)
      ) {
        visited[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
  }

  // If any passable tile is unreachable, carve a corridor from it toward center
  for (let r = 1; r < height - 1; r++) {
    for (let c = 1; c < width - 1; c++) {
      if (isPassable(r, c) && !visited[r][c]) {
        let cr = r;
        let cc = c;
        while (cr !== startR || cc !== startC) {
          if (grid[cr][cc] === 1 || grid[cr][cc] === 2) {
            grid[cr][cc] = 0;
          }
          if (cr !== startR) cr += cr < startR ? 1 : -1;
          else if (cc !== startC) cc += cc < startC ? 1 : -1;
        }
        ensureFloorConnectivity(grid, startC, startR, width, height);
        return;
      }
    }
  }
}

export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  layout: FloorLayout,
  steamZones: SteamZoneState[],
  now: number,
  targetCrouching = false
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) return true;

  const stepSize = 0.4;
  const steps = Math.ceil(dist / stepSize);
  const activeSteam = steamZones.filter((s) => s.expiresAt > now);

  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const pz = z1 + dz * t;

    const col = Math.floor(px / layout.tileSize);
    const row = Math.floor(pz / layout.tileSize);
    const cell = layout.grid[row]?.[col];
    if (cell === undefined || cell === 1) {
      return false;
    }
    if (cell === 2) {
      const prop = layout.obstacles?.find((o) => o.row === row && o.col === col);
      // Full-height props always block LOS; mid-height workbenches block LOS when crouching
      if (!prop || prop.blocksFullLos || targetCrouching) {
        return false;
      }
    }

    for (const steam of activeSteam) {
      const sdx = px - steam.x;
      const sdz = pz - steam.z;
      if (sdx * sdx + sdz * sdz <= steam.radius * steam.radius) {
        return false;
      }
    }
  }

  return true;
}

export function findNextWaypoint(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  layout: FloorLayout
): { x: number; z: number } {
  const { tileSize, width, height, grid } = layout;
  const startC = Math.max(0, Math.min(width - 1, Math.floor(fromX / tileSize)));
  const startR = Math.max(0, Math.min(height - 1, Math.floor(fromZ / tileSize)));
  const goalC = Math.max(0, Math.min(width - 1, Math.floor(toX / tileSize)));
  const goalR = Math.max(0, Math.min(height - 1, Math.floor(toZ / tileSize)));

  if (startR === goalR && startC === goalC) {
    return { x: toX, z: toZ };
  }

  const total = width * height;
  const parent = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const startIdx = startR * width + startC;
  const goalIdx = goalR * width + goalC;
  queue[tail++] = startIdx;
  visited[startIdx] = 1;

  let found = false;
  while (head < tail) {
    const curr = queue[head++];
    if (curr === goalIdx) {
      found = true;
      break;
    }
    const r = Math.floor(curr / width);
    const c = curr % width;

    const neighbors = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const cell = grid[nr][nc];
      if (cell === 1 || cell === 2) continue;
      const nIdx = nr * width + nc;
      if (visited[nIdx]) continue;
      visited[nIdx] = 1;
      parent[nIdx] = curr;
      queue[tail++] = nIdx;
    }
  }

  if (!found) {
    return { x: toX, z: toZ };
  }

  // Backtrack from goal to find the immediate next tile after start
  let step = goalIdx;
  while (parent[step] !== -1 && parent[step] !== startIdx) {
    step = parent[step];
  }

  const nextR = Math.floor(step / width);
  const nextC = step % width;
  return tileCenter(nextC, nextR, tileSize);
}
