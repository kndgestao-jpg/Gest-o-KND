import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_DAILY_MAINTENANCE,
  BASE_RENT_AMOUNT,
  COMPLETE_STATION_COST,
  DESK_UPGRADE_COSTS,
  EXTRA_COMPUTER_COST,
  EXTRA_DESK_COST,
  MAINTENANCE_PER_STATION,
  PLAYER_SPAWN,
  RENT_CYCLE_DAYS,
  RENT_LATE_FEE_PER_DAY,
  STARTING_CASH,
  STARTING_REPUTATION,
} from './constants';
import {
  acceptProject,
  assignProjectToEmployee,
  assignProjectToPlayer,
  buyCompleteWorkstation,
  buyDecorItem,
  buyLeadPackage,
  buyWorkstationComputer,
  buyWorkstationDesk,
  deliverProject,
  getDailyMaintenance,
  getRentRiskWarning,
  hireCandidate,
  payRent,
  rejectProject,
  stepSimulation,
  upgradeWorkstation,
} from './economy';
import { buildWalkableGrid, findPath, worldToGrid } from './pathfinding';
import { generateProject, getProjectProgressPercent } from './projects';
import { claimQuestReward, getLevelProgressPercent } from './quests';
import { createFreshGameState, parseSavedState } from './storage';

test('fresh game state starts with balanced cash, 7-day rent cycle, reputation, quests & achievements', () => {
  const state = createFreshGameState();
  assert.equal(state.cash, STARTING_CASH);
  assert.equal(state.reputation, STARTING_REPUTATION);
  assert.equal(state.companyLevel, 1);
  assert.equal(state.rentAmount, BASE_RENT_AMOUNT);
  assert.equal(state.rentDueDay, 1 + RENT_CYCLE_DAYS);
  assert.equal(state.operationSuspended, false);
  assert.equal(getDailyMaintenance(state), BASE_DAILY_MAINTENANCE + MAINTENANCE_PER_STATION);
  assert.ok(state.quests.some((q) => q.kind === 'main' && q.levelTier === 1));
  assert.equal(state.quests.filter((q) => q.kind === 'side' && q.status !== 'claimed').length, 2);
  assert.equal(state.achievements.length, 7);
  assert.equal(state.decor.length, 10);
});

test('pathfinding avoids starter desk and reaches walkable destination', () => {
  const state = createFreshGameState();
  const grid = buildWalkableGrid(state.workstations, state.decor);
  const starter = state.workstations[0];

  const deskCell = worldToGrid(starter.x, starter.z);
  assert.equal(grid[deskCell.gz][deskCell.gx], false);

  const path = findPath(grid, PLAYER_SPAWN, { x: starter.seatX, z: starter.seatZ });
  assert.ok(path.length > 0);
  for (const pt of path) {
    const c = worldToGrid(pt.x, pt.z);
    assert.equal(grid[c.gz][c.gx], true);
  }
});

test('full project lifecycle awards early bonus, reputation, achievement, and levels up company', () => {
  let state = { ...createFreshGameState(), cash: 3600 };
  const available = state.projects.find((p) => p.status === 'available' && p.complexity === 'simples')!;
  assert.ok(available);
  const initialCash = state.cash;

  state = acceptProject(state, available.id);
  state = assignProjectToPlayer(state, available.id);

  for (let i = 0; i < 80; i++) {
    const step = stepSimulation(state, 1.0, true);
    state = step.state;
    const current = state.projects.find((p) => p.id === available.id)!;
    if (current.status === 'completed') break;
  }

  const finished = state.projects.find((p) => p.id === available.id)!;
  assert.equal(finished.status, 'completed');
  assert.equal(getProjectProgressPercent(finished), 100);

  const delivered = deliverProject(state, available.id);
  assert.ok(delivered);
  state = delivered.state;
  assert.ok(delivered.bonusAmount > 0, 'early delivery should award bonus');
  assert.ok(delivered.repGain > 0, 'delivery should increase reputation');
  assert.ok(state.cash > initialCash);

  const firstProjAch = state.achievements.find((a) => a.id === 'ach-first-project')!;
  assert.equal(firstProjAch.unlocked, true);

  // Claim main quest: first delivery
  const deliverQuest = state.quests.find((q) => q.id === 'mq-1-deliver')!;
  assert.equal(deliverQuest.status, 'ready');
  const claim1 = claimQuestReward(state, deliverQuest.id);
  assert.equal(claim1.ok, true);
  state = claim1.state;
  assert.equal(claim1.leveledUp, false);

  // Install 2nd complete workstation -> completes mq-1-station and levels up to 2
  const stRes = buyCompleteWorkstation(state, 'ws-2');
  assert.equal(stRes.ok, true);
  state = stRes.state;

  const stationQuest = state.quests.find((q) => q.id === 'mq-1-station')!;
  assert.equal(stationQuest.status, 'ready');
  const claim2 = claimQuestReward(state, stationQuest.id);
  assert.equal(claim2.ok, true);
  assert.equal(claim2.leveledUp, true);
  assert.equal(claim2.newLevel, 2);
  assert.equal(claim2.state.companyLevel, 2);
  assert.ok(claim2.state.rentAmount > BASE_RENT_AMOUNT);
});

test('overdue rent applies progressive penalties (warning -> pressure -> suspended) and resumes once paid', () => {
  let state = createFreshGameState();
  // Advance to evening of rent due day (Day 8)
  state = { ...state, day: 8, hourOfDay: 23.5, cash: 5000 };

  const proj = state.projects.find((p) => p.status === 'available' && p.complexity === 'simples')!;
  state = acceptProject(state, proj.id);
  state = assignProjectToPlayer(state, proj.id);

  // Overdue Day 1: warning + late fee + rep loss, NOT yet suspended
  const step1 = stepSimulation(state, 5.0, true);
  assert.equal(step1.rentEvent, 'warning');
  assert.equal(step1.state.rentOverdueDays, 1);
  assert.equal(step1.state.operationSuspended, false);
  assert.equal(step1.state.rentLateFee, RENT_LATE_FEE_PER_DAY);
  assert.ok(step1.state.reputation < state.reputation);

  // Overdue Day 2: pressure, still NOT suspended
  const step2State = { ...step1.state, hourOfDay: 23.5 };
  const step2 = stepSimulation(step2State, 5.0, true);
  assert.equal(step2.rentEvent, 'pressure');
  assert.equal(step2.state.rentOverdueDays, 2);
  assert.equal(step2.state.operationSuspended, false);

  // Overdue Day 3: operation suspended!
  const step3State = { ...step2.state, hourOfDay: 23.5 };
  const step3 = stepSimulation(step3State, 5.0, true);
  assert.equal(step3.rentEvent, 'suspended');
  assert.equal(step3.state.rentOverdueDays, 3);
  assert.equal(step3.state.operationSuspended, true);

  // Work does NOT advance while suspended
  const beforeWork = step3.state.projects.find((p) => p.id === proj.id)!.workDone;
  const blockedStep = stepSimulation(step3.state, 3.0, true);
  const afterWork = blockedStep.state.projects.find((p) => p.id === proj.id)!.workDone;
  assert.equal(afterWork, beforeWork);

  // Paying rent + late fees resumes operations immediately
  const payRes = payRent(blockedStep.state);
  assert.equal(payRes.ok, true);
  assert.equal(payRes.resumed, true);
  assert.equal(payRes.state.operationSuspended, false);
  assert.equal(payRes.state.rentLateFee, 0);
  assert.equal(payRes.state.rentOverdueDays, 0);
});

test('lead packages enforce locks, deduct captacao expense, and generate contract opportunities', () => {
  let state = createFreshGameState();

  // Large lead package locked without Meeting Room / Rep 35
  const lockedRes = buyLeadPackage(state, 'lead_consultoria');
  assert.equal(lockedRes.ok, false);

  const beforeCash = state.cash;
  const simpleRes = buyLeadPackage(state, 'lead_simples');
  assert.equal(simpleRes.ok, true);
  state = simpleRes.state;
  assert.equal(state.cash, beforeCash - 120);
  assert.equal(simpleRes.project.source, 'indicacao');
  assert.equal(simpleRes.project.complexity, 'simples');
  assert.equal(state.ledger[0].category, 'captacao');
});

test('salesperson generates real contract opportunities and cannot be assigned coding tasks', () => {
  let state = { ...createFreshGameState(), cash: 6000 };
  const stRes = buyCompleteWorkstation(state, 'ws-2');
  assert.equal(stRes.ok, true);
  state = stRes.state;

  const bia = state.candidates.find((c) => c.id === 'cand-bia')!;
  assert.equal(bia.roleKind, 'vendedor');
  const hireRes = hireCandidate(state, bia.id);
  assert.equal(hireRes.ok, true);
  state = hireRes.state;

  const firstSalesAch = state.achievements.find((a) => a.id === 'ach-first-sales')!;
  assert.equal(firstSalesAch.unlocked, true);

  // Cannot delegate a coding contract to a salesperson
  const avail = state.projects.find((p) => p.status === 'available' && p.complexity === 'simples')!;
  state = acceptProject(state, avail.id);
  const assignAttempt = assignProjectToEmployee(state, avail.id, hireRes.employee.id);
  assert.equal(assignAttempt.employees.find((e) => e.id === hireRes.employee.id)!.currentProjectId, null);

  // Advance simulation until salesperson finishes prospecting a lead
  let generatedCount = 0;
  for (let i = 0; i < 60; i++) {
    const step = stepSimulation(state, 1.0, false);
    state = step.state;
    generatedCount += step.generatedLeads.length;
    if (generatedCount > 0) break;
  }
  assert.ok(generatedCount >= 1, 'salesperson should generate at least one contract opportunity');
  assert.ok(state.projects.some((p) => p.source === 'vendedor'));
});

test('meeting room unlocks large contracts, achievement, and rejectProject penalizes abandoned work', () => {
  let state = { ...createFreshGameState(), cash: 6000, reputation: 45 };
  const bigGen = generateProject(state, { complexity: 'complexo', source: 'organico' });
  state = bigGen.state;

  // Cannot accept large contract before buying Meeting Room
  const blockedAccept = acceptProject(state, bigGen.project.id);
  assert.equal(blockedAccept.projects.find((p) => p.id === bigGen.project.id)!.status, 'available');

  // Buy Meeting Room -> unlocks achievement & large contract
  const decorRes = buyDecorItem(state, 'decor-meeting');
  assert.equal(decorRes.ok, true);
  state = decorRes.state;
  assert.equal(state.achievements.find((a) => a.id === 'ach-meeting-room')!.unlocked, true);

  state = acceptProject(state, bigGen.project.id);
  assert.equal(state.projects.find((p) => p.id === bigGen.project.id)!.status, 'accepted');

  // Abandoning an accepted contract deducts 5 reputation points
  const repBefore = state.reputation;
  state = rejectProject(state, bigGen.project.id);
  assert.equal(state.projects.find((p) => p.id === bigGen.project.id)!.status, 'rejected');
  assert.equal(state.reputation, repBefore - 5);
});

test('equipment risk warning fires when spending would leave cash below rent', () => {
  let state = createFreshGameState();
  assert.ok(getRentRiskWarning(state, 1500) !== null);
  assert.equal(getRentRiskWarning(state, 500), null);

  state = { ...state, cash: 5000 };
  const deskRes = buyWorkstationDesk(state, 'ws-2');
  assert.equal(deskRes.ok, true);
  state = deskRes.state;
  assert.equal(state.cash, 5000 - EXTRA_DESK_COST);

  const pcRes = buyWorkstationComputer(state, 'ws-2');
  assert.equal(pcRes.ok, true);
  state = pcRes.state;
  assert.equal(state.cash, 5000 - EXTRA_DESK_COST - EXTRA_COMPUTER_COST);

  const cand = state.candidates.find((c) => c.roleKind === 'programador')!;
  const hireRes = hireCandidate(state, cand.id);
  assert.equal(hireRes.ok, true);
  state = hireRes.state;

  const proj = state.projects.find((p) => p.status === 'available' && p.complexity === 'simples')!;
  state = acceptProject(state, proj.id);
  state = assignProjectToEmployee(state, proj.id, hireRes.employee.id);

  const step = stepSimulation(state, 5.0, false);
  const afterProj = step.state.projects.find((p) => p.id === proj.id)!;
  assert.ok(afterProj.workDone > 0);
});

test('decor purchase and legacy save migration preserve expanded catalog, quests & rent cycle', () => {
  let state = createFreshGameState();
  const coffeeRes = buyDecorItem(state, 'decor-coffee');
  assert.equal(coffeeRes.ok, true);
  state = coffeeRes.state;

  const legacyRaw = JSON.stringify({
    version: 1,
    companyName: 'Legado',
    cash: 2200,
    totalRevenue: 1000,
    totalExpenses: 500,
    day: 2,
    hourOfDay: 10,
    workstations: state.workstations,
    projects: state.projects,
  });

  const migrated = parseSavedState(legacyRaw);
  assert.ok(migrated);
  assert.equal(migrated.companyLevel, 1);
  assert.equal(migrated.rentDueDay, 2 + RENT_CYCLE_DAYS);
  assert.equal(migrated.workstations[0].upgradeLevel, 1);
  assert.equal(migrated.decor.length, 10);
  assert.equal(migrated.achievements.length, 7);
  assert.ok(migrated.candidates.some((c) => c.roleKind === 'vendedor'));
  assert.ok(migrated.quests.length >= 3);
});

test('1-click complete workstation and desk upgrade boost work speed and level progress', () => {
  let state = { ...createFreshGameState(), cash: 8000 };
  assert.equal(getLevelProgressPercent(state), 25);

  const stationRes = buyCompleteWorkstation(state, 'ws-2');
  assert.equal(stationRes.ok, true);
  state = stationRes.state;
  assert.equal(getLevelProgressPercent(state), 50);
  assert.equal(state.cash, 8000 - COMPLETE_STATION_COST);
  assert.equal(state.workstations[1].owned, true);
  assert.equal(state.workstations[1].hasComputer, true);

  const cand = state.candidates.find((c) => c.roleKind === 'programador')!;
  const hireRes = hireCandidate(state, cand.id);
  assert.equal(hireRes.ok, true);
  state = hireRes.state;

  const proj = state.projects.find((p) => p.status === 'available' && p.complexity === 'simples')!;
  state = acceptProject(state, proj.id);
  state = assignProjectToEmployee(state, proj.id, hireRes.employee.id);
  const stepBase = stepSimulation(state, 2.0, false);
  const baseWork = stepBase.state.projects.find((p) => p.id === proj.id)!.workDone;

  const upgRes = upgradeWorkstation(state, 'ws-2');
  assert.equal(upgRes.ok, true);
  assert.equal(upgRes.newLevel, 2);
  assert.equal(upgRes.state.cash, state.cash - DESK_UPGRADE_COSTS[2]);

  const stepUpgraded = stepSimulation(upgRes.state, 2.0, false);
  const upgradedWork = stepUpgraded.state.projects.find((p) => p.id === proj.id)!.workDone;

  assert.ok(upgradedWork > baseWork * 1.35);
});
