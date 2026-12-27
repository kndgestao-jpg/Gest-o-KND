import {
  BASE_RENT_AMOUNT,
  INITIAL_ACHIEVEMENTS,
  INITIAL_CANDIDATES,
  INITIAL_DECOR,
  RENT_CYCLE_DAYS,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
  STARTING_REPUTATION,
  createInitialGameState,
} from './constants';
import { ensureAvailableProjects } from './projects';
import { ensureActiveQuests, getRentAmountForLevel, syncAchievements } from './quests';
import type { GameState } from './types';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function hasSavedGame(): boolean {
  if (!hasLocalStorage()) return false;
  try {
    return window.localStorage.getItem(SAVE_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveGameState(state: GameState): boolean {
  if (!hasLocalStorage()) return false;
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(SAVE_STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function parseSavedState(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.version !== SAVE_VERSION) return null;
    if (typeof parsed.cash !== 'number' || typeof parsed.day !== 'number') return null;
    if (!Array.isArray(parsed.workstations) || !Array.isArray(parsed.projects)) return null;

    const base = createInitialGameState();
    const level = typeof parsed.companyLevel === 'number' ? Math.max(1, parsed.companyLevel) : 1;

    // Merge saved decor onto expanded catalog so new store items appear automatically
    const savedDecorMap = new Map(
      (Array.isArray(parsed.decor) ? parsed.decor : []).map((d) => [d.id, d.owned]),
    );
    const mergedDecor = INITIAL_DECOR.map((d) => ({
      ...d,
      owned: savedDecorMap.get(d.id) ?? false,
    }));

    // Ensure hired employees have salesperson defaults
    const mergedEmployees = (Array.isArray(parsed.employees) ? parsed.employees : []).map((e) => ({
      ...e,
      roleKind: (e.roleKind === 'vendedor' ? 'vendedor' : 'programador') as 'programador' | 'vendedor',
      prospectPerHour: typeof e.prospectPerHour === 'number' ? e.prospectPerHour : 0,
      prospectProgress: typeof e.prospectProgress === 'number' ? e.prospectProgress : 0,
      maxLeadComplexity: e.maxLeadComplexity ?? 'simples',
    }));
    const hiredNames = new Set(mergedEmployees.map((e) => e.name));

    // Merge candidates so salesperson candidates appear in upgraded saves
    const mergedCandidates = INITIAL_CANDIDATES.filter((c) => !hiredNames.has(c.name));

    // Ensure contracts carry reputation/bonus/source defaults
    const mergedProjects = parsed.projects.map((p) => ({
      ...p,
      requiredReputation: typeof p.requiredReputation === 'number' ? p.requiredReputation : 0,
      requiresMeetingRoom: Boolean(p.requiresMeetingRoom),
      earlyBonusPct: typeof p.earlyBonusPct === 'number' ? p.earlyBonusPct : 15,
      latePenaltyPct: typeof p.latePenaltyPct === 'number' ? p.latePenaltyPct : 20,
      source: p.source ?? 'organico',
    }));

    // Merge achievements
    const savedAchMap = new Map(
      (Array.isArray(parsed.achievements) ? parsed.achievements : []).map((a) => [a.id, a]),
    );
    const mergedAchievements = INITIAL_ACHIEVEMENTS.map((a) => {
      const prev = savedAchMap.get(a.id);
      return prev ? { ...a, unlocked: prev.unlocked, unlockedDay: prev.unlockedDay } : { ...a };
    });

    const merged: GameState = {
      ...base,
      ...parsed,
      companyLevel: level,
      reputation:
        typeof parsed.reputation === 'number' ? parsed.reputation : STARTING_REPUTATION,
      profitableDays:
        typeof parsed.profitableDays === 'number' ? parsed.profitableDays : 0,
      rentAmount:
        typeof parsed.rentAmount === 'number'
          ? parsed.rentAmount
          : getRentAmountForLevel(level) || BASE_RENT_AMOUNT,
      rentDueDay:
        typeof parsed.rentDueDay === 'number'
          ? parsed.rentDueDay
          : parsed.day + RENT_CYCLE_DAYS,
      rentOverdueDays: typeof parsed.rentOverdueDays === 'number' ? parsed.rentOverdueDays : 0,
      rentLateFee: typeof parsed.rentLateFee === 'number' ? parsed.rentLateFee : 0,
      rentPaymentsCount: typeof parsed.rentPaymentsCount === 'number' ? parsed.rentPaymentsCount : 0,
      operationSuspended: Boolean(parsed.operationSuspended),
      gameOverReason: parsed.gameOverReason ?? null,
      workstations:
        parsed.workstations.length > 0
          ? parsed.workstations.map((w) => ({
              ...w,
              upgradeLevel: (w.upgradeLevel === 2 || w.upgradeLevel === 3 ? w.upgradeLevel : 1) as 1 | 2 | 3,
            }))
          : base.workstations,
      decor: mergedDecor,
      employees: mergedEmployees,
      candidates: mergedCandidates,
      projects: mergedProjects,
      quests: Array.isArray(parsed.quests) ? parsed.quests : [],
      achievements: mergedAchievements,
      ledger: Array.isArray(parsed.ledger) ? parsed.ledger : base.ledger,
      nextSideQuestSeq:
        typeof parsed.nextSideQuestSeq === 'number' ? parsed.nextSideQuestSeq : 1,
    };

    return syncAchievements(ensureActiveQuests(ensureAvailableProjects(merged, 2))).state;
  } catch {
    return null;
  }
}

export function loadGameState(): GameState | null {
  if (!hasLocalStorage()) return null;
  try {
    return parseSavedState(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function createFreshGameState(): GameState {
  return ensureActiveQuests(ensureAvailableProjects(createInitialGameState(), 2));
}
