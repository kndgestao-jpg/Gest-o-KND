import { CLIENT_POOL, PROJECT_TEMPLATES } from './constants';
import type { GameState, Project, ProjectComplexity, ProjectSource } from './types';

function pickDeterministic<T>(items: T[], seed: number): T {
  const index = Math.abs(Math.floor(seed)) % items.length;
  return items[index];
}

export function hasMeetingRoom(state: GameState): boolean {
  return state.decor.some((d) => d.kind === 'meeting_table' && d.owned);
}

export function generateProject(
  state: GameState,
  opts?: {
    complexity?: ProjectComplexity;
    source?: ProjectSource;
    preferSimple?: boolean;
  },
): { state: GameState; project: Project } {
  const seq = state.nextProjectSeq;
  const client = pickDeterministic(CLIENT_POOL, seq * 3 + state.day);

  const meetingReady = hasMeetingRoom(state);
  let pool = PROJECT_TEMPLATES;

  if (opts?.complexity) {
    pool = PROJECT_TEMPLATES.filter((t) => t.complexity === opts.complexity);
  } else if (opts?.preferSimple) {
    pool = PROJECT_TEMPLATES.filter((t) => t.complexity === 'simples');
  } else {
    pool = PROJECT_TEMPLATES.filter((t) => {
      if (t.requiresMeetingRoom && !meetingReady) return false;
      if (t.requiredReputation > state.reputation + 10) return false;
      return true;
    });
  }

  if (pool.length === 0) {
    pool = PROJECT_TEMPLATES.filter((t) => t.complexity === 'simples');
  }

  const template = pickDeterministic(pool, seq * 7 + state.day * 2);
  const repMultiplier = 1 + Math.min(0.25, Math.max(0, state.reputation - 20) * 0.003);
  const rewardVariance = ((seq * 13) % 3) * 40 - 40;
  const reward = Math.max(450, Math.round((template.rewardBase + rewardVariance) * repMultiplier));

  const project: Project = {
    id: `proj-${seq}`,
    title: template.title,
    clientName: client.name,
    clientSector: client.sector,
    description: template.description,
    complexity: template.complexity,
    reward,
    workRequired: template.workRequired,
    workDone: 0,
    deadlineDay: state.day + template.deadlineOffset,
    createdDay: state.day,
    status: 'available',
    assignedTo: null,
    requiredReputation: template.requiredReputation,
    requiresMeetingRoom: template.requiresMeetingRoom,
    earlyBonusPct: template.earlyBonusPct,
    latePenaltyPct: template.latePenaltyPct,
    source: opts?.source ?? 'organico',
  };

  return {
    state: {
      ...state,
      nextProjectSeq: seq + 1,
      projects: [project, ...state.projects],
    },
    project,
  };
}

/** Organic inflow stays intentionally modest — players need Salesperson or Lead Packages to scale! */
export function ensureAvailableProjects(state: GameState, minAvailable = 2): GameState {
  let next = state;
  const availableCount = next.projects.filter((p) => p.status === 'available').length;
  const needed = Math.max(0, minAvailable - availableCount);
  for (let i = 0; i < needed; i++) {
    const preferSimple = next.projectsDelivered < 2 || availableCount + i === 0;
    next = generateProject(next, { preferSimple, source: 'organico' }).state;
  }
  return next;
}

export function getProjectProgressPercent(project: Project): number {
  if (project.workRequired <= 0) return 100;
  return Math.min(100, Math.round((project.workDone / project.workRequired) * 100));
}

export function getProductivityMultiplier(state: GameState): number {
  let bonus = 0;
  for (const item of state.decor) {
    if (item.owned) bonus += item.productivityBonus;
  }
  // Progressive financial pressure: mild slowdown during overdue warning days
  if (state.rentOverdueDays === 1) bonus -= 0.2;
  else if (state.rentOverdueDays === 2) bonus -= 0.35;
  return Math.max(0.5, Number((1 + bonus).toFixed(2)));
}

export function estimateContractSeconds(
  project: Project,
  workPerHour: number,
  speedMultiplier = 1,
): number {
  const workPerSec = Math.max(0.5, workPerHour * 0.4 * speedMultiplier);
  return Math.max(5, Math.round(project.workRequired / workPerSec));
}

export function advanceProjectWork(
  project: Project,
  workUnits: number,
): Project {
  if (project.status !== 'accepted') return project;
  const nextDone = Math.min(project.workRequired, project.workDone + workUnits);
  const completed = nextDone >= project.workRequired;
  return {
    ...project,
    workDone: nextDone,
    status: completed ? 'completed' : 'accepted',
  };
}

export function expireOverdueProjects(state: GameState): {
  state: GameState;
  expiredTitles: string[];
  reputationLost: number;
} {
  const expiredTitles: string[] = [];
  let failedDelta = 0;
  let reputationLost = 0;
  let clearPlayerProject = false;

  const projects = state.projects.map((p) => {
    if (p.status === 'accepted' && state.day > p.deadlineDay) {
      expiredTitles.push(p.title);
      failedDelta += 1;
      reputationLost += p.complexity === 'complexo' ? 14 : p.complexity === 'medio' ? 10 : 6;
      if (state.playerActiveProjectId === p.id) {
        clearPlayerProject = true;
      }
      return {
        ...p,
        status: 'expired' as const,
        assignedTo: null,
      };
    }
    if (p.status === 'available' && state.day > p.createdDay + 5) {
      return {
        ...p,
        status: 'expired' as const,
      };
    }
    return p;
  });

  if (expiredTitles.length === 0 && projects.every((p, i) => p === state.projects[i])) {
    return { state, expiredTitles, reputationLost: 0 };
  }

  const employees = state.employees.map((emp) => {
    const stillActive = projects.find(
      (p) => p.id === emp.currentProjectId && p.status === 'accepted',
    );
    if (!stillActive) {
      return { ...emp, currentProjectId: null, status: 'idle' as const };
    }
    return emp;
  });

  return {
    state: {
      ...state,
      reputation: Math.max(0, state.reputation - reputationLost),
      projects,
      employees,
      projectsFailed: state.projectsFailed + failedDelta,
      playerActiveProjectId: clearPlayerProject ? null : state.playerActiveProjectId,
      playerWorking: clearPlayerProject ? false : state.playerWorking,
    },
    expiredTitles,
    reputationLost,
  };
}
