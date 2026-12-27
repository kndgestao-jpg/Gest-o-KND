import { BASE_RENT_AMOUNT, RENT_PER_LEVEL_STEP } from './constants';
import { hasMeetingRoom } from './projects';
import type { Achievement, GameState, Quest, QuestObjectiveType } from './types';

interface QuestBlueprint {
  id: string;
  levelTier: number;
  title: string;
  description: string;
  objectiveType: QuestObjectiveType;
  targetValue: number;
  rewardCash: number;
}

export const MAIN_QUEST_BLUEPRINTS: QuestBlueprint[] = [
  // Nível 1 -> 2 (Escritório Improvisado -> Pequena Empresa)
  {
    id: 'mq-1-deliver',
    levelTier: 1,
    title: 'Primeiro Contrato Entregue',
    description: 'Aceite um contrato pequeno, desenvolva e entregue para receber seu primeiro pagamento.',
    objectiveType: 'deliver_projects',
    targetValue: 1,
    rewardCash: 350,
  },
  {
    id: 'mq-1-station',
    levelTier: 1,
    title: 'Expandir a Capacidade',
    description: 'Instale uma 2ª estação (Mesa + PC) no Escritório para contratar seu primeiro funcionário.',
    objectiveType: 'buy_computer',
    targetValue: 2,
    rewardCash: 450,
  },

  // Nível 2 -> 3 (Pequena Empresa -> Empresa Estruturada)
  {
    id: 'mq-2-hire',
    levelTier: 2,
    title: 'Primeiro Programador',
    description: 'Contrate um programador para aumentar sua capacidade de produção.',
    objectiveType: 'hire_employees',
    targetValue: 1,
    rewardCash: 550,
  },
  {
    id: 'mq-2-rent',
    levelTier: 2,
    title: 'Aluguel em Dia',
    description: 'Pague um ciclo de aluguel (7 dias) mantendo a saúde financeira do escritório.',
    objectiveType: 'pay_rent',
    targetValue: 1,
    rewardCash: 400,
  },
  {
    id: 'mq-2-deliver',
    levelTier: 2,
    title: 'Carteira de Clientes',
    description: 'Entregue 3 contratos para construir sua reputação.',
    objectiveType: 'deliver_projects',
    targetValue: 3,
    rewardCash: 650,
  },

  // Nível 3 -> 4 (Empresa Estruturada -> Empresa em Expansão)
  {
    id: 'mq-3-sales',
    levelTier: 3,
    title: 'Setor Comercial',
    description: 'Contrate um vendedor para gerar novas oportunidades de contratos continuamente.',
    objectiveType: 'hire_sales',
    targetValue: 1,
    rewardCash: 750,
  },
  {
    id: 'mq-3-meeting',
    levelTier: 3,
    title: 'Sala de Reunião',
    description: 'Compre a Mesa de Reunião na loja para desbloquear contratos grandes (R$ 5.600+).',
    objectiveType: 'buy_meeting_room',
    targetValue: 1,
    rewardCash: 900,
  },
  {
    id: 'mq-3-rep',
    levelTier: 3,
    title: 'Marca Confiável',
    description: 'Alcance 40 pontos de reputação entregando no prazo e melhorando o escritório.',
    objectiveType: 'reach_reputation',
    targetValue: 40,
    rewardCash: 850,
  },

  // Nível 4 -> 5 (Empresa em Expansão -> Software House Consolidada)
  {
    id: 'mq-4-deliver',
    levelTier: 4,
    title: 'Referência no Mercado',
    description: 'Conclua um total de 8 contratos empresariais.',
    objectiveType: 'deliver_projects',
    targetValue: 8,
    rewardCash: 1800,
  },
  {
    id: 'mq-4-revenue',
    levelTier: 4,
    title: 'Escala Financeira',
    description: 'Alcance R$ 24.000 em receita acumulada.',
    objectiveType: 'reach_revenue',
    targetValue: 24000,
    rewardCash: 2500,
  },
];

interface SideQuestTemplate {
  title: string;
  description: string;
  objectiveType: QuestObjectiveType;
  targetDelta: number;
  rewardCash: number;
  requiresDecor?: boolean;
}

const SIDE_QUEST_TEMPLATES: SideQuestTemplate[] = [
  {
    title: 'Novo Contrato Aceito',
    description: 'Avalie e aceite uma oportunidade de trabalho no Notebook.',
    objectiveType: 'accept_project',
    targetDelta: 1,
    rewardCash: 200,
  },
  {
    title: 'Entrega Pontual',
    description: 'Entregue mais 1 projeto para ganhar bônus de eficiência.',
    objectiveType: 'deliver_projects',
    targetDelta: 1,
    rewardCash: 380,
  },
  {
    title: 'Melhoria de Estação',
    description: 'Suba qualquer mesa para o Nível 2 (Monitor Duplo) para produzir +40% mais rápido.',
    objectiveType: 'upgrade_desk',
    targetDelta: 1,
    rewardCash: 350,
  },
  {
    title: 'Reserva de Caixa',
    description: 'Mantenha pelo menos R$ 3.800 em caixa para emergências.',
    objectiveType: 'reach_cash',
    targetDelta: 3800,
    rewardCash: 360,
  },
  {
    title: 'Escritório Acolhedor',
    description: 'Compre mais 1 item de mobiliário, estrutura ou decoração.',
    objectiveType: 'buy_decor',
    targetDelta: 1,
    rewardCash: 300,
    requiresDecor: true,
  },
];

export const MAX_COMPANY_LEVEL = 5;

export function getRentAmountForLevel(level: number): number {
  return BASE_RENT_AMOUNT + Math.max(0, level - 1) * RENT_PER_LEVEL_STEP;
}

export function getCompanyLevelTitle(level: number): string {
  switch (level) {
    case 1:
      return 'Escritório Improvisado';
    case 2:
      return 'Pequena Empresa';
    case 3:
      return 'Empresa Estruturada';
    case 4:
      return 'Empresa em Expansão';
    default:
      return 'Software House';
  }
}

export function getRawMetricValue(state: GameState, type: QuestObjectiveType): number {
  switch (type) {
    case 'deliver_projects':
      return state.projectsDelivered;
    case 'hire_employees':
      return state.employees.length;
    case 'hire_sales':
      return state.employees.filter((e) => e.roleKind === 'vendedor').length;
    case 'buy_desk':
      return state.workstations.filter((w) => w.owned).length;
    case 'buy_computer':
      return state.workstations.filter((w) => w.owned && w.hasComputer).length;
    case 'buy_decor':
      return state.decor.filter((d) => d.owned).length;
    case 'buy_meeting_room':
      return hasMeetingRoom(state) ? 1 : 0;
    case 'reach_cash':
      return Math.max(0, Math.round(state.cash));
    case 'reach_revenue':
      return Math.round(state.totalRevenue);
    case 'reach_reputation':
      return Math.round(state.reputation);
    case 'pay_rent':
      return state.rentPaymentsCount;
    case 'accept_project':
      return state.projects.filter(
        (p) => p.status === 'accepted' || p.status === 'completed' || p.status === 'delivered',
      ).length;
    case 'upgrade_desk':
      return state.workstations.filter((w) => w.owned && (w.upgradeLevel ?? 1) >= 2).length;
  }
}

export function getLevelProgressPercent(state: GameState): number {
  const currentMains = state.quests.filter(
    (q) => q.kind === 'main' && q.levelTier === state.companyLevel,
  );
  if (currentMains.length === 0) return 100;
  let total = 0;
  for (const q of currentMains) {
    total += q.status === 'claimed' ? 1 : Math.min(1, q.currentValue / Math.max(1, q.targetValue));
  }
  return Math.round((total / currentMains.length) * 100);
}

export function createMainQuestsForLevel(level: number): Quest[] {
  return MAIN_QUEST_BLUEPRINTS.filter((bp) => bp.levelTier === level).map((bp) => ({
    id: bp.id,
    kind: 'main' as const,
    title: bp.title,
    description: bp.description,
    levelTier: bp.levelTier,
    objectiveType: bp.objectiveType,
    targetValue: bp.targetValue,
    currentValue: 0,
    rewardCash: bp.rewardCash,
    status: 'active' as const,
  }));
}

function createNextSideQuest(state: GameState): { quest: Quest; nextSeq: number } {
  const hasUnownedDecor = state.decor.some((d) => !d.owned);
  const pool = SIDE_QUEST_TEMPLATES.filter((t) => !t.requiresDecor || hasUnownedDecor);
  const seq = state.nextSideQuestSeq;
  const template = pool[(seq - 1) % pool.length];

  const isAbsolute = template.objectiveType === 'reach_cash';
  const baseline = isAbsolute ? 0 : getRawMetricValue(state, template.objectiveType);

  return {
    quest: {
      id: `sq-${seq}`,
      kind: 'side',
      title: template.title,
      description: template.description,
      levelTier: state.companyLevel,
      objectiveType: template.objectiveType,
      targetValue: template.targetDelta,
      currentValue: 0,
      rewardCash: template.rewardCash,
      status: 'active',
      baselineValue: baseline,
    },
    nextSeq: seq + 1,
  };
}

export function ensureActiveQuests(state: GameState): GameState {
  let quests = [...(state.quests ?? [])];
  let nextSideQuestSeq = state.nextSideQuestSeq || 1;

  const hasMainForLevel = quests.some(
    (q) => q.kind === 'main' && q.levelTier === state.companyLevel,
  );
  if (!hasMainForLevel && state.companyLevel < MAX_COMPANY_LEVEL) {
    quests = [...quests, ...createMainQuestsForLevel(state.companyLevel)];
  }

  const openSideCount = quests.filter(
    (q) => q.kind === 'side' && q.status !== 'claimed',
  ).length;
  for (let i = openSideCount; i < 2; i++) {
    const { quest, nextSeq } = createNextSideQuest({
      ...state,
      quests,
      nextSideQuestSeq,
    });
    quests.push(quest);
    nextSideQuestSeq = nextSeq;
  }

  return syncQuestProgress({
    ...state,
    quests,
    nextSideQuestSeq,
  });
}

export function syncQuestProgress(state: GameState): GameState {
  let changed = false;
  const quests = state.quests.map((q) => {
    if (q.status === 'claimed') return q;

    const raw = getRawMetricValue(state, q.objectiveType);
    const val = q.baselineValue !== undefined ? Math.max(0, raw - q.baselineValue) : raw;
    const clamped = Math.min(q.targetValue, val);
    const nextStatus = clamped >= q.targetValue ? 'ready' : 'active';

    if (clamped !== q.currentValue || nextStatus !== q.status) {
      changed = true;
      return { ...q, currentValue: clamped, status: nextStatus as Quest['status'] };
    }
    return q;
  });

  if (!changed) return state;
  return { ...state, quests };
}

export function syncAchievements(state: GameState): {
  state: GameState;
  newlyUnlocked: Achievement[];
} {
  const newlyUnlocked: Achievement[] = [];
  let cashBonus = 0;
  let repBonus = 0;

  const achievements = state.achievements.map((ach) => {
    if (ach.unlocked) return ach;
    let met = false;
    switch (ach.id) {
      case 'ach-first-project':
        met = state.projectsDelivered >= 1;
        break;
      case 'ach-first-dev':
        met = state.employees.length >= 1;
        break;
      case 'ach-first-sales':
        met = state.employees.some((e) => e.roleKind === 'vendedor');
        break;
      case 'ach-meeting-room':
        met = hasMeetingRoom(state);
        break;
      case 'ach-five-projects':
        met = state.projectsDelivered >= 5;
        break;
      case 'ach-three-employees':
        met = state.employees.length >= 3;
        break;
      case 'ach-profitable-week':
        met = state.profitableDays >= 7;
        break;
    }

    if (met) {
      cashBonus += ach.rewardCash;
      repBonus += ach.rewardReputation;
      const unlockedAch = { ...ach, unlocked: true, unlockedDay: state.day };
      newlyUnlocked.push(unlockedAch);
      return unlockedAch;
    }
    return ach;
  });

  if (newlyUnlocked.length === 0) {
    return { state, newlyUnlocked };
  }

  let ledger = state.ledger;
  let nextLedgerSeq = state.nextLedgerSeq;
  for (const ach of newlyUnlocked) {
    ledger = [
      {
        id: `led-${nextLedgerSeq++}`,
        day: state.day,
        type: 'receita' as const,
        category: 'missao' as const,
        description: `Conquista: ${ach.title}`,
        amount: ach.rewardCash,
      },
      ...ledger,
    ].slice(0, 45);
  }

  return {
    state: {
      ...state,
      cash: state.cash + cashBonus,
      totalRevenue: state.totalRevenue + cashBonus,
      reputation: Math.min(100, state.reputation + repBonus),
      achievements,
      ledger,
      nextLedgerSeq,
    },
    newlyUnlocked,
  };
}

export function claimQuestReward(
  state: GameState,
  questId: string,
): {
  ok: true;
  state: GameState;
  rewardCash: number;
  questTitle: string;
  leveledUp: boolean;
  newLevel: number;
} | { ok: false; reason: string } {
  const synced = syncQuestProgress(state);
  const quest = synced.quests.find((q) => q.id === questId);
  if (!quest) return { ok: false, reason: 'Missão não encontrada.' };
  if (quest.status !== 'ready') {
    return { ok: false, reason: 'Conclua o objetivo antes de resgatar.' };
  }

  const nextQuests = synced.quests.map((q) =>
    q.id === questId ? { ...q, status: 'claimed' as const } : q,
  );

  let next: GameState = {
    ...synced,
    cash: synced.cash + quest.rewardCash,
    totalRevenue: synced.totalRevenue + quest.rewardCash,
    nextLedgerSeq: synced.nextLedgerSeq + 1,
    quests: nextQuests,
    ledger: [
      {
        id: `led-${synced.nextLedgerSeq}`,
        day: synced.day,
        type: 'receita' as const,
        category: 'missao' as const,
        description: `Recompensa de missão: ${quest.title}`,
        amount: quest.rewardCash,
      },
      ...synced.ledger,
    ].slice(0, 45),
  };

  let leveledUp = false;
  let newLevel = next.companyLevel;
  const currentMains = next.quests.filter(
    (q) => q.kind === 'main' && q.levelTier === next.companyLevel,
  );
  if (
    currentMains.length > 0 &&
    currentMains.every((q) => q.status === 'claimed') &&
    next.companyLevel < MAX_COMPANY_LEVEL
  ) {
    leveledUp = true;
    newLevel = next.companyLevel + 1;
    next = {
      ...next,
      companyLevel: newLevel,
      rentAmount: getRentAmountForLevel(newLevel),
    };
  }

  next = ensureActiveQuests(next);
  return {
    ok: true,
    state: next,
    rewardCash: quest.rewardCash,
    questTitle: quest.title,
    leveledUp,
    newLevel,
  };
}
