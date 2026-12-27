import {
  BANKRUPTCY_GRACE_DAYS,
  BANKRUPTCY_LIMIT,
  BASE_DAILY_MAINTENANCE,
  COMPLETE_STATION_COST,
  DESK_UPGRADE_COSTS,
  DESK_UPGRADE_LABELS,
  DESK_UPGRADE_MULTIPLIERS,
  EVICTION_MAX_OVERDUE_DAYS,
  EXTRA_COMPUTER_COST,
  EXTRA_DESK_COST,
  GAME_HOURS_PER_SECOND,
  LEAD_PACKAGES,
  MAINTENANCE_PER_STATION,
  PLAYER_WORK_PER_HOUR,
  RENT_CYCLE_DAYS,
  RENT_LATE_FEE_PER_DAY,
  SUSPEND_AFTER_OVERDUE_DAYS,
} from './constants';
import {
  advanceProjectWork,
  ensureAvailableProjects,
  expireOverdueProjects,
  generateProject,
  getProductivityMultiplier,
  hasMeetingRoom,
} from './projects';
import { syncAchievements, syncQuestProgress } from './quests';
import type {
  Achievement,
  Candidate,
  Employee,
  GameState,
  LeadPackageId,
  LedgerEntry,
  Project,
  ProjectComplexity,
} from './types';

function addLedger(
  state: GameState,
  entry: Omit<LedgerEntry, 'id' | 'day'>,
): GameState {
  const newEntry: LedgerEntry = {
    ...entry,
    id: `led-${state.nextLedgerSeq}`,
    day: state.day,
  };
  return {
    ...state,
    nextLedgerSeq: state.nextLedgerSeq + 1,
    ledger: [newEntry, ...state.ledger].slice(0, 45),
  };
}

export function getDailySalaries(state: GameState): number {
  return state.employees.reduce((sum, emp) => sum + emp.dailySalary, 0);
}

export function getDailyMaintenance(state: GameState): number {
  const ownedStations = state.workstations.filter((w) => w.owned).length;
  return BASE_DAILY_MAINTENANCE + ownedStations * MAINTENANCE_PER_STATION;
}

export function getCapacitySummary(state: GameState) {
  const totalStations = state.workstations.filter((w) => w.owned && w.hasComputer).length;
  const devsCount = state.employees.filter((e) => e.roleKind === 'programador').length;
  const salesCount = state.employees.filter((e) => e.roleKind === 'vendedor').length;
  const occupiedStations = state.workstations.filter((w) => w.owned && w.occupantId).length;
  const freeStations = Math.max(
    0,
    state.workstations.filter((w) => w.owned && w.hasComputer && !w.occupantId).length,
  );
  const devCapacity = 1 + devsCount; // player + programmers
  const activeProjects = state.projects.filter((p) => p.status === 'accepted').length;
  return {
    totalStations,
    occupiedStations,
    freeStations,
    devsCount,
    salesCount,
    devCapacity,
    activeProjects,
  };
}

export function getTotalRentDue(state: GameState): number {
  return state.rentAmount + state.rentLateFee;
}

export function getDaysUntilRentDue(state: GameState): number {
  return state.rentDueDay - state.day;
}

export function getRentRiskWarning(state: GameState, cost: number): string | null {
  const due = getTotalRentDue(state);
  const daysLeft = getDaysUntilRentDue(state);
  const cashAfter = state.cash - cost;
  if (cashAfter >= due) return null;

  if (daysLeft < 0) {
    return `Atenção: o aluguel está atrasado (${formatCurrency(due)}). Após este gasto, você não terá caixa para quitar.`;
  }
  if (daysLeft === 0) {
    return `Atenção: o aluguel vence hoje (${formatCurrency(due)}). Após este gasto, faltará dinheiro para pagar.`;
  }
  return `Atenção: após este gasto restarão ${formatCurrency(cashAfter)}, abaixo do aluguel (${formatCurrency(due)} em ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}).`;
}

export function getAvailableWorkstationForHire(state: GameState) {
  return (
    state.workstations.find(
      (ws) => ws.owned && ws.hasComputer && !ws.occupantId,
    ) ?? null
  );
}

export function getWorkstationSpeedMultiplier(state: GameState, workstationId: string): number {
  const ws = state.workstations.find((w) => w.id === workstationId);
  const lvl = (ws?.upgradeLevel ?? 1) as 1 | 2 | 3;
  return DESK_UPGRADE_MULTIPLIERS[lvl] ?? 1.0;
}

export function payRent(
  state: GameState,
): { ok: true; state: GameState; amountPaid: number; resumed: boolean } | { ok: false; reason: string } {
  const totalDue = getTotalRentDue(state);
  if (state.cash < totalDue) {
    return {
      ok: false,
      reason: `Saldo insuficiente para pagar o aluguel (${formatCurrency(totalDue)}). Entregue um contrato ou resgate uma missão.`,
    };
  }

  const wasSuspended = state.operationSuspended;
  const nextDueDay = Math.max(state.day, state.rentDueDay) + RENT_CYCLE_DAYS;

  let next: GameState = {
    ...state,
    cash: state.cash - totalDue,
    totalExpenses: state.totalExpenses + totalDue,
    reputation: Math.min(100, state.reputation + (state.rentOverdueDays === 0 ? 2 : 0)),
    rentDueDay: nextDueDay,
    rentOverdueDays: 0,
    rentLateFee: 0,
    rentPaymentsCount: state.rentPaymentsCount + 1,
    operationSuspended: false,
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'aluguel',
    description:
      state.rentLateFee > 0
        ? `Aluguel + multa (próx. Dia ${nextDueDay})`
        : `Aluguel do escritório (próx. Dia ${nextDueDay})`,
    amount: totalDue,
  });

  next = syncQuestProgress(next);
  return { ok: true, state: next, amountPaid: totalDue, resumed: wasSuspended };
}

export function buyLeadPackage(
  state: GameState,
  packageId: LeadPackageId,
): { ok: true; state: GameState; project: Project } | { ok: false; reason: string } {
  const pkg = LEAD_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) return { ok: false, reason: 'Pacote de captação inválido.' };
  if (state.reputation < pkg.minReputation) {
    return { ok: false, reason: `Requer reputação ${pkg.minReputation} (atual: ${Math.round(state.reputation)}).` };
  }
  if (pkg.requiresMeetingRoom && !hasMeetingRoom(state)) {
    return { ok: false, reason: 'Compre a Mesa de Reunião no Escritório para atrair clientes grandes.' };
  }
  if (state.cash < pkg.cost) {
    return { ok: false, reason: `Saldo insuficiente (${formatCurrency(pkg.cost)}).` };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - pkg.cost,
    totalExpenses: state.totalExpenses + pkg.cost,
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'captacao',
    description: `Captação: ${pkg.label}`,
    amount: pkg.cost,
  });

  const gen = generateProject(next, { complexity: pkg.complexity, source: 'indicacao' });
  next = syncQuestProgress(gen.state);
  return { ok: true, state: next, project: gen.project };
}

export function acceptProject(
  state: GameState,
  projectId: string,
): GameState {
  const target = state.projects.find((p) => p.id === projectId);
  if (!target || target.status !== 'available') return state;
  if (target.requiredReputation > state.reputation) return state;
  if (target.requiresMeetingRoom && !hasMeetingRoom(state)) return state;

  const projects = state.projects.map((p) =>
    p.id === projectId ? { ...p, status: 'accepted' as const } : p,
  );
  return syncQuestProgress({ ...state, projects });
}

export function rejectProject(state: GameState, projectId: string): GameState {
  const target = state.projects.find((p) => p.id === projectId);
  if (!target || (target.status !== 'available' && target.status !== 'accepted')) return state;

  const wasAccepted = target.status === 'accepted';
  const repPenalty = wasAccepted ? 5 : 0;

  const projects = state.projects.map((p) =>
    p.id === projectId ? { ...p, status: 'rejected' as const, assignedTo: null } : p,
  );
  const employees = state.employees.map((e) =>
    e.currentProjectId === projectId
      ? { ...e, currentProjectId: null, status: 'idle' as const }
      : e,
  );
  const clearingPlayer = state.playerActiveProjectId === projectId;

  return {
    ...state,
    reputation: Math.max(0, state.reputation - repPenalty),
    projects,
    employees,
    playerActiveProjectId: clearingPlayer ? null : state.playerActiveProjectId,
    playerWorking: clearingPlayer ? false : state.playerWorking,
  };
}

export function assignProjectToPlayer(state: GameState, projectId: string): GameState {
  const target = state.projects.find((p) => p.id === projectId);
  if (!target || target.status !== 'accepted') return state;

  const employees = state.employees.map((emp) =>
    emp.currentProjectId === projectId
      ? { ...emp, currentProjectId: null, status: 'idle' as const }
      : emp,
  );

  const projects = state.projects.map((p) => {
    if (p.id === projectId) return { ...p, assignedTo: 'player' };
    if (p.assignedTo === 'player' && p.status === 'accepted') {
      return { ...p, assignedTo: null };
    }
    return p;
  });

  return {
    ...state,
    employees,
    projects,
    playerActiveProjectId: projectId,
    playerWorking: true,
  };
}

export function assignProjectToEmployee(
  state: GameState,
  projectId: string,
  employeeId: string,
): GameState {
  const project = state.projects.find((p) => p.id === projectId);
  const employee = state.employees.find((e) => e.id === employeeId);
  if (!project || project.status !== 'accepted' || !employee) return state;
  if (employee.roleKind !== 'programador') return state;

  const clearingPlayer = state.playerActiveProjectId === projectId;

  const projects = state.projects.map((p) => {
    if (p.id === projectId) return { ...p, assignedTo: employeeId };
    if (p.assignedTo === employeeId && p.status === 'accepted') {
      return { ...p, assignedTo: null };
    }
    return p;
  });

  const employees = state.employees.map((e) =>
    e.id === employeeId
      ? { ...e, currentProjectId: projectId, status: 'working' as const }
      : e,
  );

  return {
    ...state,
    projects,
    employees,
    playerActiveProjectId: clearingPlayer ? null : state.playerActiveProjectId,
    playerWorking: clearingPlayer ? false : state.playerWorking,
  };
}

export function deliverProject(
  state: GameState,
  projectId: string,
): { state: GameState; payout: number; title: string; bonusAmount: number; repGain: number } | null {
  const target = state.projects.find((p) => p.id === projectId);
  if (!target || target.status !== 'completed') return null;

  const isEarly = state.day <= target.deadlineDay - 2;
  const bonusAmount = isEarly ? Math.round(target.reward * (target.earlyBonusPct / 100)) : 0;
  const finalPayout = target.reward + bonusAmount;
  const baseRep =
    target.complexity === 'complexo' ? 12 : target.complexity === 'medio' ? 7 : 4;
  const repGain = baseRep + (isEarly ? 2 : 0);

  const projects = state.projects.map((p) =>
    p.id === projectId ? { ...p, status: 'delivered' as const, assignedTo: null } : p,
  );
  const employees = state.employees.map((e) =>
    e.currentProjectId === projectId
      ? { ...e, currentProjectId: null, status: 'idle' as const }
      : e,
  );

  const clearingPlayer = state.playerActiveProjectId === projectId;

  let next: GameState = {
    ...state,
    cash: state.cash + finalPayout,
    totalRevenue: state.totalRevenue + finalPayout,
    reputation: Math.min(100, state.reputation + repGain),
    projectsDelivered: state.projectsDelivered + 1,
    projects,
    employees,
    playerActiveProjectId: clearingPlayer ? null : state.playerActiveProjectId,
    playerWorking: clearingPlayer ? false : state.playerWorking,
  };

  next = addLedger(next, {
    type: 'receita',
    category: 'projeto',
    description: isEarly
      ? `Entrega antecipada: ${target.title} (+${target.earlyBonusPct}%)`
      : `Entrega: ${target.title} (${target.clientName})`,
    amount: finalPayout,
  });

  next = ensureAvailableProjects(next, 2);
  next = syncQuestProgress(next);
  next = syncAchievements(next).state;
  return { state: next, payout: finalPayout, title: target.title, bonusAmount, repGain };
}

export function buyWorkstationDesk(
  state: GameState,
  workstationId: string,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const ws = state.workstations.find((w) => w.id === workstationId);
  if (!ws) return { ok: false, reason: 'Estação não encontrada.' };
  if (ws.owned) return { ok: false, reason: 'Mesa já instalada.' };
  if (state.cash < EXTRA_DESK_COST) {
    return { ok: false, reason: 'Saldo insuficiente para comprar a mesa.' };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - EXTRA_DESK_COST,
    totalExpenses: state.totalExpenses + EXTRA_DESK_COST,
    workstations: state.workstations.map((w) =>
      w.id === workstationId ? { ...w, owned: true } : w,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'equipamento',
    description: `Compra: Mesa para ${ws.label}`,
    amount: EXTRA_DESK_COST,
  });

  return { ok: true, state: syncQuestProgress(next) };
}

export function buyWorkstationComputer(
  state: GameState,
  workstationId: string,
): { ok: true; state: GameState } | { ok: false; reason: string } {
  const ws = state.workstations.find((w) => w.id === workstationId);
  if (!ws) return { ok: false, reason: 'Estação não encontrada.' };
  if (!ws.owned) return { ok: false, reason: 'Compre a mesa antes do computador.' };
  if (ws.hasComputer) return { ok: false, reason: 'Esta estação já possui computador.' };
  if (state.cash < EXTRA_COMPUTER_COST) {
    return { ok: false, reason: 'Saldo insuficiente para comprar o computador.' };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - EXTRA_COMPUTER_COST,
    totalExpenses: state.totalExpenses + EXTRA_COMPUTER_COST,
    workstations: state.workstations.map((w) =>
      w.id === workstationId ? { ...w, hasComputer: true } : w,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'equipamento',
    description: `Compra: Computador para ${ws.label}`,
    amount: EXTRA_COMPUTER_COST,
  });

  return { ok: true, state: syncQuestProgress(next) };
}

export function buyCompleteWorkstation(
  state: GameState,
  workstationId?: string,
): { ok: true; state: GameState; workstationLabel: string } | { ok: false; reason: string } {
  const ws = workstationId
    ? state.workstations.find((w) => w.id === workstationId)
    : state.workstations.find((w) => !w.owned && !w.isStarter);
  if (!ws) return { ok: false, reason: 'Todas as estações já estão instaladas.' };

  if (ws.owned && ws.hasComputer) {
    return { ok: false, reason: 'Esta estação já está completa.' };
  }

  const cost = ws.owned ? EXTRA_COMPUTER_COST : COMPLETE_STATION_COST;
  if (state.cash < cost) {
    return {
      ok: false,
      reason: `Saldo insuficiente. Precisa de ${formatCurrency(cost)}.`,
    };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - cost,
    totalExpenses: state.totalExpenses + cost,
    workstations: state.workstations.map((w) =>
      w.id === ws.id
        ? { ...w, owned: true, hasComputer: true, upgradeLevel: w.upgradeLevel ?? 1 }
        : w,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'equipamento',
    description: ws.owned
      ? `Computador: ${ws.label}`
      : `Nova estação completa: ${ws.label}`,
    amount: cost,
  });

  return { ok: true, state: syncQuestProgress(next), workstationLabel: ws.label };
}

export function upgradeWorkstation(
  state: GameState,
  workstationId: string,
): { ok: true; state: GameState; newLevel: 2 | 3; label: string } | { ok: false; reason: string } {
  const ws = state.workstations.find((w) => w.id === workstationId);
  if (!ws) return { ok: false, reason: 'Estação não encontrada.' };
  if (!ws.owned || !ws.hasComputer) {
    return { ok: false, reason: 'Instale a mesa e o PC antes de melhorar.' };
  }

  const currentLevel = (ws.upgradeLevel ?? 1) as 1 | 2 | 3;
  if (currentLevel >= 3) {
    return { ok: false, reason: 'Esta mesa já está no nível máximo!' };
  }

  const nextLevel = (currentLevel + 1) as 2 | 3;
  const cost = DESK_UPGRADE_COSTS[nextLevel];
  if (state.cash < cost) {
    return {
      ok: false,
      reason: `Saldo insuficiente para o upgrade (${formatCurrency(cost)}).`,
    };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - cost,
    totalExpenses: state.totalExpenses + cost,
    workstations: state.workstations.map((w) =>
      w.id === workstationId ? { ...w, upgradeLevel: nextLevel } : w,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'equipamento',
    description: `Melhoria ${DESK_UPGRADE_LABELS[nextLevel]} (${ws.label})`,
    amount: cost,
  });

  return { ok: true, state: syncQuestProgress(next), newLevel: nextLevel, label: ws.label };
}

export function buyDecorItem(
  state: GameState,
  decorId: string,
): { ok: true; state: GameState; repBonus: number } | { ok: false; reason: string } {
  const item = state.decor.find((d) => d.id === decorId);
  if (!item) return { ok: false, reason: 'Item não encontrado.' };
  if (item.owned) return { ok: false, reason: 'Item já adquirido.' };
  if (state.cash < item.cost) {
    return { ok: false, reason: 'Saldo insuficiente para este item.' };
  }

  let next: GameState = {
    ...state,
    cash: state.cash - item.cost,
    totalExpenses: state.totalExpenses + item.cost,
    reputation: Math.min(100, state.reputation + (item.reputationBonus ?? 0)),
    decor: state.decor.map((d) =>
      d.id === decorId ? { ...d, owned: true } : d,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'equipamento',
    description: `Compra: ${item.label}`,
    amount: item.cost,
  });

  next = syncQuestProgress(next);
  next = syncAchievements(next).state;
  return { ok: true, state: next, repBonus: item.reputationBonus ?? 0 };
}

export function hireCandidate(
  state: GameState,
  candidateId: string,
): { ok: true; state: GameState; employee: Employee } | { ok: false; reason: string } {
  const candidate: Candidate | undefined = state.candidates.find(
    (c) => c.id === candidateId,
  );
  if (!candidate) return { ok: false, reason: 'Candidato não disponível.' };

  const ws = getAvailableWorkstationForHire(state);
  if (!ws) {
    return {
      ok: false,
      reason: 'Você precisa de uma mesa com computador livre antes de contratar.',
    };
  }

  if (state.cash < candidate.hireCost) {
    return {
      ok: false,
      reason: 'Saldo insuficiente para pagar a contratação.',
    };
  }

  const employee: Employee = {
    id: `emp-${state.nextEmployeeSeq}`,
    name: candidate.name,
    role: candidate.role,
    roleKind: candidate.roleKind,
    level: candidate.level,
    hireCost: candidate.hireCost,
    dailySalary: candidate.dailySalary,
    workPerHour: candidate.workPerHour,
    prospectPerHour: candidate.prospectPerHour,
    prospectProgress: 0,
    maxLeadComplexity: candidate.maxLeadComplexity,
    workstationId: ws.id,
    shirtColor: candidate.shirtColor,
    hairColor: candidate.hairColor,
    skinColor: candidate.skinColor,
    hiredDay: state.day,
    currentProjectId: null,
    status: candidate.roleKind === 'vendedor' ? 'working' : 'idle',
  };

  let next: GameState = {
    ...state,
    cash: state.cash - candidate.hireCost,
    totalExpenses: state.totalExpenses + candidate.hireCost,
    nextEmployeeSeq: state.nextEmployeeSeq + 1,
    employees: [...state.employees, employee],
    candidates: state.candidates.filter((c) => c.id !== candidateId),
    workstations: state.workstations.map((w) =>
      w.id === ws.id ? { ...w, occupantId: employee.id } : w,
    ),
  };

  next = addLedger(next, {
    type: 'despesa',
    category: 'contratacao',
    description: `Contratação: ${employee.name} (${employee.role})`,
    amount: candidate.hireCost,
  });

  next = syncQuestProgress(next);
  next = syncAchievements(next).state;
  return { ok: true, state: next, employee };
}

export interface SimulationStepResult {
  state: GameState;
  dayAdvanced: boolean;
  completedProjects: string[];
  generatedLeads: string[];
  expiredProjects: string[];
  unlockedAchievements: Achievement[];
  rentEvent: 'none' | 'due_soon' | 'due_today' | 'warning' | 'pressure' | 'suspended';
  bankrupt: boolean;
  gameOverReason: 'bankruptcy' | 'eviction' | null;
  chargedAmount: number;
}

export function stepSimulation(
  state: GameState,
  deltaSeconds: number,
  playerAtDesk: boolean,
): SimulationStepResult {
  if (state.clockPaused || deltaSeconds <= 0) {
    return {
      state,
      dayAdvanced: false,
      completedProjects: [],
      generatedLeads: [],
      expiredProjects: [],
      unlockedAchievements: [],
      rentEvent: 'none',
      bankrupt: false,
      gameOverReason: null,
      chargedAmount: 0,
    };
  }

  const gameHours = deltaSeconds * GAME_HOURS_PER_SECOND * state.speed;
  const multiplier = getProductivityMultiplier(state);
  const meetingReady = hasMeetingRoom(state);

  let next = state;
  const completedProjects: string[] = [];
  const generatedLeads: string[] = [];

  // 1. Advance development projects (halted if suspended due to severe overdue rent)
  const updatedProjects = state.operationSuspended
    ? state.projects
    : state.projects.map((p) => {
        if (p.status !== 'accepted') return p;
        let workToAdd = 0;

        if (
          playerAtDesk &&
          state.playerWorking &&
          state.playerActiveProjectId === p.id
        ) {
          const starter = state.workstations.find((w) => w.isStarter);
          const deskMult = starter
            ? DESK_UPGRADE_MULTIPLIERS[(starter.upgradeLevel ?? 1) as 1 | 2 | 3]
            : 1.0;
          workToAdd += PLAYER_WORK_PER_HOUR * gameHours * multiplier * deskMult;
        }

        for (const emp of state.employees) {
          if (emp.roleKind === 'programador' && emp.currentProjectId === p.id) {
            const deskMult = getWorkstationSpeedMultiplier(state, emp.workstationId);
            workToAdd += emp.workPerHour * gameHours * multiplier * deskMult;
          }
        }

        if (workToAdd <= 0) return p;

        const after = advanceProjectWork(p, workToAdd);
        if (p.status === 'accepted' && after.status === 'completed') {
          completedProjects.push(after.title);
        }
        return after;
      });

  // 2. Advance salesperson lead prospecting (generates new contract opportunities!)
  const pendingLeadsToGenerate: Array<{ complexity: ProjectComplexity; empName: string }> = [];
  const employeesAfterWork = state.employees.map((emp) => {
    if (emp.roleKind === 'vendedor') {
      if (state.operationSuspended) {
        return { ...emp, status: 'idle' as const };
      }
      const openAvail = updatedProjects.filter((p) => p.status === 'available').length;
      if (openAvail >= 6) {
        return { ...emp, status: 'idle' as const };
      }
      const repBoost = 1 + Math.min(0.4, state.reputation * 0.005);
      const meetingBoost = meetingReady ? 1.25 : 1.0;
      const nextProg = emp.prospectProgress + emp.prospectPerHour * gameHours * repBoost * meetingBoost;
      if (nextProg >= 100) {
        let complexity: ProjectComplexity = 'simples';
        if (meetingReady && emp.maxLeadComplexity === 'complexo' && state.reputation >= 35) {
          complexity = state.nextProjectSeq % 3 === 0 ? 'complexo' : 'medio';
        } else if (emp.maxLeadComplexity !== 'simples' && state.reputation >= 15) {
          complexity = state.nextProjectSeq % 2 === 0 ? 'medio' : 'simples';
        }
        pendingLeadsToGenerate.push({ complexity, empName: emp.name });
        return { ...emp, prospectProgress: 0, status: 'working' as const };
      }
      return { ...emp, prospectProgress: nextProg, status: 'working' as const };
    }

    if (!emp.currentProjectId) return { ...emp, status: 'idle' as const };
    const proj = updatedProjects.find((p) => p.id === emp.currentProjectId);
    if (!proj || proj.status !== 'accepted') {
      return { ...emp, currentProjectId: null, status: 'idle' as const };
    }
    return { ...emp, status: 'working' as const };
  });

  const playerStillActive =
    state.playerActiveProjectId !== null &&
    updatedProjects.some(
      (p) => p.id === state.playerActiveProjectId && p.status === 'accepted',
    );

  // Advance clock
  let newHour = state.hourOfDay + gameHours;
  let newDay = state.day;
  let dayAdvanced = false;
  let chargedAmount = 0;
  let bankrupt = false;
  let gameOverReason: 'bankruptcy' | 'eviction' | null = null;
  let rentEvent: SimulationStepResult['rentEvent'] = 'none';

  if (newHour >= 24) {
    newHour -= 24;
    newDay += 1;
    dayAdvanced = true;
  }

  next = {
    ...next,
    hourOfDay: newHour,
    day: newDay,
    projects: updatedProjects,
    employees: employeesAfterWork,
    playerWorking: playerStillActive ? state.playerWorking : false,
    playerActiveProjectId: playerStillActive ? state.playerActiveProjectId : null,
  };

  for (const lead of pendingLeadsToGenerate) {
    const gen = generateProject(next, { complexity: lead.complexity, source: 'vendedor' });
    next = gen.state;
    generatedLeads.push(`${lead.empName}: ${gen.project.title} (${formatCurrency(gen.project.reward)})`);
  }

  let expiredProjects: string[] = [];

  if (dayAdvanced) {
    next = {
      ...next,
      lastBillingDay: newDay,
      profitableDays: next.cash >= 0 ? next.profitableDays + 1 : 0,
    };

    // Daily employee salaries
    const salaries = getDailySalaries(next);
    if (salaries > 0) {
      next = {
        ...next,
        cash: next.cash - salaries,
        totalExpenses: next.totalExpenses + salaries,
      };
      chargedAmount += salaries;
      next = addLedger(next, {
        type: 'despesa',
        category: 'salario',
        description: `Folha salarial (${next.employees.length} func.)`,
        amount: salaries,
      });
    }

    // Daily infrastructure maintenance
    const maintenance = getDailyMaintenance(next);
    if (maintenance > 0) {
      next = {
        ...next,
        cash: next.cash - maintenance,
        totalExpenses: next.totalExpenses + maintenance,
      };
      chargedAmount += maintenance;
      next = addLedger(next, {
        type: 'despesa',
        category: 'manutencao',
        description: 'Manutenção e internet do escritório',
        amount: maintenance,
      });
    }

    // Progressive 7-day rent overdue consequences
    const daysLeft = next.rentDueDay - next.day;
    if (daysLeft === 2) {
      rentEvent = 'due_soon';
    } else if (daysLeft === 0) {
      rentEvent = 'due_today';
    } else if (daysLeft < 0) {
      const overdueDays = next.rentOverdueDays + 1;
      const lateFee = next.rentLateFee + RENT_LATE_FEE_PER_DAY;
      const repHit = overdueDays === 1 ? 5 : 8;
      const shouldSuspend = overdueDays >= SUSPEND_AFTER_OVERDUE_DAYS;

      next = {
        ...next,
        rentOverdueDays: overdueDays,
        rentLateFee: lateFee,
        reputation: Math.max(0, next.reputation - repHit),
        operationSuspended: shouldSuspend,
      };

      rentEvent = shouldSuspend
        ? 'suspended'
        : overdueDays === 1
          ? 'warning'
          : 'pressure';

      next = addLedger(next, {
        type: 'despesa',
        category: 'multa',
        description: `Multa por atraso no aluguel (Dia ${newDay})`,
        amount: RENT_LATE_FEE_PER_DAY,
      });

      if (overdueDays >= EVICTION_MAX_OVERDUE_DAYS) {
        bankrupt = true;
        gameOverReason = 'eviction';
        next = { ...next, gameOverReason: 'eviction' };
      }
    }

    const expiry = expireOverdueProjects(next);
    next = expiry.state;
    expiredProjects = expiry.expiredTitles;
    // Modest organic client inflow (player scales via Salesperson or Paid Leads)
    next = ensureAvailableProjects(next, 2);

    if (!bankrupt) {
      if (next.cash < BANKRUPTCY_LIMIT) {
        const days = next.bankruptcyDays + 1;
        next = { ...next, bankruptcyDays: days };
        if (days >= BANKRUPTCY_GRACE_DAYS) {
          bankrupt = true;
          gameOverReason = 'bankruptcy';
          next = { ...next, gameOverReason: 'bankruptcy' };
        }
      } else if (next.cash >= 0 && next.bankruptcyDays > 0) {
        next = { ...next, bankruptcyDays: 0 };
      }
    }
  }

  next = syncQuestProgress(next);
  const achRes = syncAchievements(next);
  next = achRes.state;

  return {
    state: next,
    dayAdvanced,
    completedProjects,
    generatedLeads,
    expiredProjects,
    unlockedAchievements: achRes.newlyUnlocked,
    rentEvent,
    bankrupt,
    gameOverReason,
    chargedAmount,
  };
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString('pt-BR');
  return rounded < 0 ? `-R$ ${abs}` : `R$ ${abs}`;
}

export function formatClock(hourOfDay: number): string {
  const clamped = ((hourOfDay % 24) + 24) % 24;
  const h = Math.floor(clamped);
  const m = Math.floor((clamped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
