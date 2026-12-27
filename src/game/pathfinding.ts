import {
  GRID_CELL_SIZE,
  GRID_COLS,
  GRID_ROWS,
  ROOM_MAX_X,
  ROOM_MAX_Z,
  ROOM_MIN_X,
  ROOM_MIN_Z,
} from './constants';
import type { DecorItem, GridPoint, Workstation, WorldPoint } from './types';

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const DESK_HALF_W = 0.88;
const DESK_HALF_D = 0.48;
const PLAYER_PAD = 0.24;

export function worldToGrid(x: number, z: number): GridPoint {
  const gx = Math.max(
    0,
    Math.min(GRID_COLS - 1, Math.floor((x - ROOM_MIN_X) / GRID_CELL_SIZE)),
  );
  const gz = Math.max(
    0,
    Math.min(GRID_ROWS - 1, Math.floor((z - ROOM_MIN_Z) / GRID_CELL_SIZE)),
  );
  return { gx, gz };
}

export function gridToWorld(gx: number, gz: number): WorldPoint {
  return {
    x: ROOM_MIN_X + (gx + 0.5) * GRID_CELL_SIZE,
    z: ROOM_MIN_Z + (gz + 0.5) * GRID_CELL_SIZE,
  };
}

export function clampToRoom(x: number, z: number, margin = 0.35): WorldPoint {
  return {
    x: Math.max(ROOM_MIN_X + margin, Math.min(ROOM_MAX_X - margin, x)),
    z: Math.max(ROOM_MIN_Z + margin, Math.min(ROOM_MAX_Z - margin, z)),
  };
}

export function getObstacleBoxes(
  workstations: Workstation[],
  decor: DecorItem[],
): ObstacleBox[] {
  const boxes: ObstacleBox[] = [];

  for (const ws of workstations) {
    if (!ws.owned) continue;
    boxes.push({
      minX: ws.x - DESK_HALF_W,
      maxX: ws.x + DESK_HALF_W,
      minZ: ws.z - DESK_HALF_D,
      maxZ: ws.z + DESK_HALF_D,
    });
  }

  for (const item of decor) {
    if (!item.owned || item.nonBlocking) continue;
    if (item.kind === 'coffee') {
      boxes.push({
        minX: item.x - 0.45,
        maxX: item.x + 0.45,
        minZ: item.z - 0.6,
        maxZ: item.z + 0.6,
      });
    } else if (item.kind === 'bookshelf') {
      boxes.push({
        minX: item.x - 0.38,
        maxX: item.x + 0.38,
        minZ: item.z - 0.85,
        maxZ: item.z + 0.85,
      });
    } else if (item.kind === 'meeting_table') {
      boxes.push({
        minX: item.x - 0.85,
        maxX: item.x + 0.85,
        minZ: item.z - 0.62,
        maxZ: item.z + 0.62,
      });
    } else if (item.kind === 'sofa') {
      boxes.push({
        minX: item.x - 0.45,
        maxX: item.x + 0.45,
        minZ: item.z - 0.78,
        maxZ: item.z + 0.78,
      });
    } else {
      boxes.push({
        minX: item.x - 0.38,
        maxX: item.x + 0.38,
        minZ: item.z - 0.38,
        maxZ: item.z + 0.38,
      });
    }
  }

  return boxes;
}

export function buildWalkableGrid(
  workstations: Workstation[],
  decor: DecorItem[],
): boolean[][] {
  const obstacles = getObstacleBoxes(workstations, decor);
  const grid: boolean[][] = [];

  for (let gz = 0; gz < GRID_ROWS; gz++) {
    const row: boolean[] = [];
    for (let gx = 0; gx < GRID_COLS; gx++) {
      // Keep outer margin against walls unwalkable
      if (gx === 0 || gz === 0) {
        row.push(false);
        continue;
      }
      const { x, z } = gridToWorld(gx, gz);
      let blocked = false;
      for (const box of obstacles) {
        if (
          x > box.minX - PLAYER_PAD &&
          x < box.maxX + PLAYER_PAD &&
          z > box.minZ - PLAYER_PAD &&
          z < box.maxZ + PLAYER_PAD
        ) {
          blocked = true;
          break;
        }
      }
      row.push(!blocked);
    }
    grid.push(row);
  }

  return grid;
}

export function findNearestWalkableCell(
  grid: boolean[][],
  target: GridPoint,
): GridPoint {
  if (
    target.gz >= 0 &&
    target.gz < GRID_ROWS &&
    target.gx >= 0 &&
    target.gx < GRID_COLS &&
    grid[target.gz][target.gx]
  ) {
    return target;
  }

  let best: GridPoint = target;
  let bestDist = Infinity;

  for (let r = 1; r <= 6; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = target.gx + dx;
        const nz = target.gz + dz;
        if (nx < 0 || nx >= GRID_COLS || nz < 0 || nz >= GRID_ROWS) continue;
        if (!grid[nz][nx]) continue;
        const dist = dx * dx + dz * dz;
        if (dist < bestDist) {
          bestDist = dist;
          best = { gx: nx, gz: nz };
        }
      }
    }
    if (bestDist < Infinity) return best;
  }

  return target;
}

const NEIGHBORS = [
  { dx: 1, dz: 0, cost: 1 },
  { dx: -1, dz: 0, cost: 1 },
  { dx: 0, dz: 1, cost: 1 },
  { dx: 0, dz: -1, cost: 1 },
  { dx: 1, dz: 1, cost: 1.414 },
  { dx: -1, dz: 1, cost: 1.414 },
  { dx: 1, dz: -1, cost: 1.414 },
  { dx: -1, dz: -1, cost: 1.414 },
];

export function findPath(
  grid: boolean[][],
  startWorld: WorldPoint,
  goalWorld: WorldPoint,
): WorldPoint[] {
  const startCell = findNearestWalkableCell(grid, worldToGrid(startWorld.x, startWorld.z));
  const goalCell = findNearestWalkableCell(grid, worldToGrid(goalWorld.x, goalWorld.z));

  if (startCell.gx === goalCell.gx && startCell.gz === goalCell.gz) {
    return [gridToWorld(goalCell.gx, goalCell.gz)];
  }

  const key = (gx: number, gz: number) => `${gx},${gz}`;
  const openSet: Array<{ gx: number; gz: number; f: number }> = [
    { gx: startCell.gx, gz: startCell.gz, f: 0 },
  ];
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, GridPoint>();
  const closed = new Set<string>();

  gScore.set(key(startCell.gx, startCell.gz), 0);

  while (openSet.length > 0) {
    openSet.sort((a, b) => a.f - b.f);
    const current = openSet.shift()!;
    const currKey = key(current.gx, current.gz);

    if (current.gx === goalCell.gx && current.gz === goalCell.gz) {
      const cells: GridPoint[] = [];
      let trace: GridPoint | undefined = { gx: current.gx, gz: current.gz };
      while (trace) {
        cells.push(trace);
        const tk = key(trace.gx, trace.gz);
        trace = cameFrom.get(tk);
      }
      cells.reverse();
      // Drop starting cell if we have at least one step
      const result = cells.slice(1).map((c) => gridToWorld(c.gx, c.gz));
      return result.length > 0 ? result : [gridToWorld(goalCell.gx, goalCell.gz)];
    }

    if (closed.has(currKey)) continue;
    closed.add(currKey);

    const currG = gScore.get(currKey) ?? Infinity;

    for (const n of NEIGHBORS) {
      const nx = current.gx + n.dx;
      const nz = current.gz + n.dz;
      if (nx < 0 || nx >= GRID_COLS || nz < 0 || nz >= GRID_ROWS) continue;
      if (!grid[nz][nx]) continue;

      // Prevent diagonal corner cutting through furniture
      if (n.dx !== 0 && n.dz !== 0) {
        if (!grid[current.gz][nx] || !grid[nz][current.gx]) continue;
      }

      const nKey = key(nx, nz);
      if (closed.has(nKey)) continue;

      const tentativeG = currG + n.cost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, { gx: current.gx, gz: current.gz });
        gScore.set(nKey, tentativeG);
        const h = Math.hypot(goalCell.gx - nx, goalCell.gz - nz);
        openSet.push({ gx: nx, gz: nz, f: tentativeG + h });
      }
    }
  }

  return [];
}
