import type {
  Achievement,
  Candidate,
  DecorItem,
  GameState,
  LeadPackage,
  Workstation,
} from './types';

export const SAVE_STORAGE_KEY = 'business-life-25d-save-v1';
export const SAVE_VERSION = 1;

/** Office interior bounds in world meters */
export const ROOM_WIDTH = 10; // x: -5 .. +5
export const ROOM_DEPTH = 8;  // z: -4 .. +4
export const ROOM_MIN_X = -ROOM_WIDTH / 2;
export const ROOM_MAX_X = ROOM_WIDTH / 2;
export const ROOM_MIN_Z = -ROOM_DEPTH / 2;
export const ROOM_MAX_Z = ROOM_DEPTH / 2;

export const GRID_CELL_SIZE = 0.5;
export const GRID_COLS = Math.round(ROOM_WIDTH / GRID_CELL_SIZE); // 20
export const GRID_ROWS = Math.round(ROOM_DEPTH / GRID_CELL_SIZE); // 16

/** Economy & simulation pacing (realistic 7-day rent cycle + progressive penalties) */
export const STARTING_CASH = 2800;
export const STARTING_REPUTATION = 20;
export const RENT_CYCLE_DAYS = 7;
export const BASE_RENT_AMOUNT = 1800;
export const RENT_PER_LEVEL_STEP = 500;
export const RENT_LATE_FEE_PER_DAY = 250;
export const BASE_DAILY_MAINTENANCE = 60;
export const MAINTENANCE_PER_STATION = 25;
export const EVICTION_MAX_OVERDUE_DAYS = 4;
export const SUSPEND_AFTER_OVERDUE_DAYS = 3;
export const BANKRUPTCY_LIMIT = -1800;
export const BANKRUPTCY_GRACE_DAYS = 3;

/** In-game hours per real second at 1x speed (1 game day ~ 60 real seconds at 1x) */
export const GAME_HOURS_PER_SECOND = 0.4;
export const PLAYER_WORK_PER_HOUR = 6.5; // ~2.6 work/sec at 1x -> 78 work = ~30s!
export const PLAYER_WALK_SPEED = 3.2;

/** Equipment & desk upgrade prices */
export const EXTRA_DESK_COST = 850;
export const EXTRA_COMPUTER_COST = 1100;
export const COMPLETE_STATION_COST = 1850;
export const DESK_UPGRADE_COSTS: Record<2 | 3, number> = {
  2: 900,
  3: 1750,
};
export const DESK_UPGRADE_MULTIPLIERS: Record<1 | 2 | 3, number> = {
  1: 1.0,
  2: 1.4,
  3: 1.85,
};
export const DESK_UPGRADE_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Básico',
  2: 'Monitor Duplo',
  3: 'Estúdio Pro',
};

/** Initial player spawn point (open center aisle) */
export const PLAYER_SPAWN = { x: 0.0, z: 0.2 };

export const INITIAL_WORKSTATIONS: Workstation[] = [
  {
    id: 'ws-1',
    label: 'Estação Principal',
    x: -2.2,
    z: -1.65,
    seatX: -2.2,
    seatZ: -2.55,
    facingY: 0,
    owned: true,
    hasComputer: true,
    upgradeLevel: 1,
    isStarter: true,
    occupantId: 'player',
  },
  {
    id: 'ws-2',
    label: 'Estação 2',
    x: 1.7,
    z: -1.65,
    seatX: 1.7,
    seatZ: -2.55,
    facingY: 0,
    owned: false,
    hasComputer: false,
    upgradeLevel: 1,
    isStarter: false,
    occupantId: null,
  },
  {
    id: 'ws-3',
    label: 'Estação 3',
    x: -2.2,
    z: 1.45,
    seatX: -2.2,
    seatZ: 0.55,
    facingY: 0,
    owned: false,
    hasComputer: false,
    upgradeLevel: 1,
    isStarter: false,
    occupantId: null,
  },
  {
    id: 'ws-4',
    label: 'Estação 4',
    x: 1.7,
    z: 1.45,
    seatX: 1.7,
    seatZ: 0.55,
    facingY: 0,
    owned: false,
    hasComputer: false,
    upgradeLevel: 1,
    isStarter: false,
    occupantId: null,
  },
];

export const INITIAL_DECOR: DecorItem[] = [
  // Estrutura & Infraestrutura (funcional!)
  {
    id: 'decor-meeting',
    kind: 'meeting_table',
    category: 'estrutura',
    label: 'Mesa de Reunião',
    description: 'Desbloqueia contratos grandes (R$ 5.600+) e melhora a captação comercial.',
    cost: 1600,
    productivityBonus: 0,
    reputationBonus: 8,
    x: -0.25,
    z: 2.95,
    owned: false,
  },
  {
    id: 'decor-server',
    kind: 'server_rack',
    category: 'estrutura',
    label: 'Rack de Rede & Servidor',
    description: 'Infraestrutura local rápida. +18% velocidade para todos os programadores.',
    cost: 1100,
    productivityBonus: 0.18,
    reputationBonus: 4,
    x: -0.25,
    z: -3.48,
    owned: false,
  },
  {
    id: 'decor-printer',
    kind: 'printer',
    category: 'estrutura',
    label: 'Impressora Multifuncional',
    description: 'Agiliza propostas e contratos físicos. +5% velocidade e +3 reputação.',
    cost: 480,
    productivityBonus: 0.05,
    reputationBonus: 3,
    x: 4.15,
    z: -1.85,
    owned: false,
  },

  // Mobiliário & Conforto
  {
    id: 'decor-coffee',
    kind: 'coffee',
    category: 'mobiliario',
    label: 'Cafeteira Espresso',
    description: 'Café fresco para o time. +15% velocidade geral.',
    cost: 650,
    productivityBonus: 0.15,
    reputationBonus: 2,
    x: -4.15,
    z: 2.0,
    owned: false,
  },
  {
    id: 'decor-sofa',
    kind: 'sofa',
    category: 'mobiliario',
    label: 'Sofá de Recepção',
    description: 'Deixa clientes confortáveis nas visitas. +6 reputação.',
    cost: 550,
    productivityBonus: 0,
    reputationBonus: 6,
    x: 4.0,
    z: 1.35,
    owned: false,
  },
  {
    id: 'decor-shelf',
    kind: 'bookshelf',
    category: 'mobiliario',
    label: 'Estante de Livros Técnicos',
    description: 'Referências de engenharia e gestão. +8% velocidade.',
    cost: 520,
    productivityBonus: 0.08,
    reputationBonus: 2,
    x: 4.25,
    z: -0.25,
    owned: false,
  },

  // Decoração (charme e reputação — algumas puramente estéticas!)
  {
    id: 'decor-monstera',
    kind: 'plant_monstera',
    category: 'decoracao',
    label: 'Planta Monstera',
    description: 'Ambiente verde e acolhedor. +3 reputação.',
    cost: 240,
    productivityBonus: 0,
    reputationBonus: 3,
    x: 4.15,
    z: -3.15,
    owned: false,
  },
  {
    id: 'decor-fig',
    kind: 'plant_fig',
    category: 'decoracao',
    label: 'Ficus Lira',
    description: 'Destaque visual perto da saída. +3 reputação.',
    cost: 260,
    productivityBonus: 0,
    reputationBonus: 3,
    x: 4.15,
    z: 2.95,
    owned: false,
  },
  {
    id: 'decor-lamp',
    kind: 'lamp',
    category: 'decoracao',
    label: 'Luminária de Piso',
    description: 'Item estético para deixar o canto esquerdo mais aconchegante.',
    cost: 220,
    productivityBonus: 0,
    reputationBonus: 0,
    x: -4.2,
    z: -3.25,
    owned: false,
  },
  {
    id: 'decor-painting',
    kind: 'painting',
    category: 'decoracao',
    label: 'Quadro Galeria',
    description: 'Arte decorativa exclusiva na parede principal.',
    cost: 190,
    productivityBonus: 0,
    reputationBonus: 1,
    nonBlocking: true,
    x: -4.15,
    z: -3.93,
    owned: false,
  },
];

export const INITIAL_CANDIDATES: Candidate[] = [
  {
    id: 'cand-lucas',
    name: 'Lucas Mendes',
    role: 'Programador',
    roleKind: 'programador',
    level: 'Júnior',
    hireCost: 900,
    dailySalary: 200,
    workPerHour: 2.9,
    prospectPerHour: 0,
    maxLeadComplexity: 'simples',
    shirtColor: 0x3b6e8c,
    hairColor: 0x2c221e,
    skinColor: 0xe6bfa0,
  },
  {
    id: 'cand-bia',
    name: 'Beatriz Alves',
    role: 'Vendedora',
    roleKind: 'vendedor',
    level: 'Júnior',
    hireCost: 850,
    dailySalary: 190,
    workPerHour: 0,
    prospectPerHour: 5.5, // ~1 oportunidade a cada ~18h de jogo (~45s em 1x)
    maxLeadComplexity: 'medio',
    shirtColor: 0xb87b2d,
    hairColor: 0x3c2419,
    skinColor: 0xd9a886,
  },
  {
    id: 'cand-camila',
    name: 'Camila Rocha',
    role: 'Programadora',
    roleKind: 'programador',
    level: 'Pleno',
    hireCost: 1650,
    dailySalary: 320,
    workPerHour: 4.8,
    prospectPerHour: 0,
    maxLeadComplexity: 'medio',
    shirtColor: 0xc26c4f,
    hairColor: 0x452b1e,
    skinColor: 0xc89572,
  },
  {
    id: 'cand-tiago',
    name: 'Tiago Ferreira',
    role: 'Vendedor',
    roleKind: 'vendedor',
    level: 'Sênior',
    hireCost: 1850,
    dailySalary: 340,
    workPerHour: 0,
    prospectPerHour: 8.2,
    maxLeadComplexity: 'complexo',
    shirtColor: 0x7c5070,
    hairColor: 0x201c1a,
    skinColor: 0xebc4a4,
  },
  {
    id: 'cand-rafael',
    name: 'Rafael Costa',
    role: 'Programador',
    roleKind: 'programador',
    level: 'Sênior',
    hireCost: 2500,
    dailySalary: 460,
    workPerHour: 7.0,
    prospectPerHour: 0,
    maxLeadComplexity: 'complexo',
    shirtColor: 0x5c6b57,
    hairColor: 0x1d1a18,
    skinColor: 0xf0cfb3,
  },
];

export const LEAD_PACKAGES: LeadPackage[] = [
  {
    id: 'lead_simples',
    label: 'Indicação Simples',
    description: 'Contato rápido para um contrato pequeno (R$ 500–680).',
    cost: 120,
    complexity: 'simples',
    minReputation: 0,
  },
  {
    id: 'lead_comercial',
    label: 'Indicação Comercial',
    description: 'Abre porta para contrato médio (R$ 1.850–2.400). Requer Rep. 15.',
    cost: 420,
    complexity: 'medio',
    minReputation: 15,
  },
  {
    id: 'lead_consultoria',
    label: 'Consultoria Comercial',
    description: 'Cliente corporativo de alto valor (R$ 5.600–6.800). Requer Rep. 35 e Sala de Reunião.',
    cost: 1100,
    complexity: 'complexo',
    minReputation: 35,
    requiresMeetingRoom: true,
  },
];

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-first-project',
    title: 'Primeiro Contrato Concluído',
    description: 'Entregue seu primeiro sistema para um cliente.',
    unlocked: false,
    rewardCash: 250,
    rewardReputation: 4,
  },
  {
    id: 'ach-first-dev',
    title: 'Primeiro Funcionário',
    description: 'Contrate seu primeiro profissional para a empresa.',
    unlocked: false,
    rewardCash: 350,
    rewardReputation: 5,
  },
  {
    id: 'ach-first-sales',
    title: 'Primeiro Vendedor',
    description: 'Contrate um vendedor para captar oportunidades comerciais.',
    unlocked: false,
    rewardCash: 400,
    rewardReputation: 6,
  },
  {
    id: 'ach-meeting-room',
    title: 'Primeira Sala de Reunião',
    description: 'Adquira a Mesa de Reunião e abra acesso a contratos grandes.',
    unlocked: false,
    rewardCash: 500,
    rewardReputation: 8,
  },
  {
    id: 'ach-five-projects',
    title: 'Primeiros 5 Contratos',
    description: 'Entregue 5 projetos com sucesso.',
    unlocked: false,
    rewardCash: 750,
    rewardReputation: 10,
  },
  {
    id: 'ach-three-employees',
    title: 'Empresa com 3 Funcionários',
    description: 'Mantenha pelo menos 3 profissionais ativos no escritório.',
    unlocked: false,
    rewardCash: 900,
    rewardReputation: 10,
  },
  {
    id: 'ach-profitable-week',
    title: 'Semana Lucrativa',
    description: 'Feche 7 dias consecutivos com saldo positivo em caixa.',
    unlocked: false,
    rewardCash: 650,
    rewardReputation: 8,
  },
];

export const CLIENT_POOL = [
  { name: 'Padaria Sol Nascente', sector: 'Varejo Local' },
  { name: 'Clínica Vida Serena', sector: 'Saúde' },
  { name: 'Transportes Horizonte', sector: 'Logística' },
  { name: 'Café Serra Alta', sector: 'Alimentação' },
  { name: 'Construtora Alvorada', sector: 'Engenharia' },
  { name: 'Bela Flor Cosméticos', sector: 'E-commerce' },
  { name: 'Oficina Precisão', sector: 'Automotivo' },
  { name: 'Academia Movimento', sector: 'Bem-estar' },
  { name: 'Contábil Meridiano', sector: 'Finanças' },
  { name: 'Pet Shop Amigo Fiel', sector: 'Serviços' },
];

export const PROJECT_TEMPLATES = [
  // Pequenos (~30s solo, R$ 500 - 650)
  {
    title: 'Landing Page',
    description: 'Página institucional simples com formulário de contato.',
    complexity: 'simples' as const,
    rewardBase: 520,
    workRequired: 78,
    deadlineOffset: 4,
    requiredReputation: 0,
    requiresMeetingRoom: false,
    earlyBonusPct: 15,
    latePenaltyPct: 20,
  },
  {
    title: 'Agenda Online',
    description: 'Calendário web para agendamento de horários do cliente.',
    complexity: 'simples' as const,
    rewardBase: 640,
    workRequired: 86,
    deadlineOffset: 5,
    requiredReputation: 0,
    requiresMeetingRoom: false,
    earlyBonusPct: 15,
    latePenaltyPct: 20,
  },
  // Médios (~90s solo, R$ 1.850 - 2.350)
  {
    title: 'Controle de Estoque',
    description: 'Painel interno de entrada, saída e alertas de reposição.',
    complexity: 'medio' as const,
    rewardBase: 1950,
    workRequired: 225,
    deadlineOffset: 7,
    requiredReputation: 15,
    requiresMeetingRoom: false,
    earlyBonusPct: 15,
    latePenaltyPct: 25,
  },
  {
    title: 'CRM Comercial',
    description: 'Funil de vendas, cadastro de propostas e histórico.',
    complexity: 'medio' as const,
    rewardBase: 2300,
    workRequired: 245,
    deadlineOffset: 8,
    requiredReputation: 20,
    requiresMeetingRoom: false,
    earlyBonusPct: 15,
    latePenaltyPct: 25,
  },
  // Grandes (~180s solo, R$ 5.600 - 6.600, exige Sala de Reunião + Reputação!)
  {
    title: 'ERP Sob Medida',
    description: 'Faturamento, compras, financeiro e relatórios integrados.',
    complexity: 'complexo' as const,
    rewardBase: 5800,
    workRequired: 455,
    deadlineOffset: 11,
    requiredReputation: 35,
    requiresMeetingRoom: true,
    earlyBonusPct: 20,
    latePenaltyPct: 30,
  },
  {
    title: 'Plataforma B2B',
    description: 'Portal recorrente para distribuidores com tabela dinâmica.',
    complexity: 'complexo' as const,
    rewardBase: 6500,
    workRequired: 490,
    deadlineOffset: 12,
    requiredReputation: 45,
    requiresMeetingRoom: true,
    earlyBonusPct: 20,
    latePenaltyPct: 30,
  },
];

export function cloneInitialWorkstations(): Workstation[] {
  return INITIAL_WORKSTATIONS.map((ws) => ({ ...ws }));
}

export function cloneInitialDecor(): DecorItem[] {
  return INITIAL_DECOR.map((d) => ({ ...d }));
}

export function cloneInitialCandidates(): Candidate[] {
  return INITIAL_CANDIDATES.map((c) => ({ ...c }));
}

export function cloneInitialAchievements(): Achievement[] {
  return INITIAL_ACHIEVEMENTS.map((a) => ({ ...a }));
}

export function createInitialGameState(): GameState {
  return {
    version: SAVE_VERSION,
    companyName: 'Estúdio Aurora Sistemas',
    companyLevel: 1,
    reputation: STARTING_REPUTATION,
    cash: STARTING_CASH,
    totalRevenue: 0,
    totalExpenses: 0,
    day: 1,
    hourOfDay: 8.5,
    lastBillingDay: 1,
    rentAmount: BASE_RENT_AMOUNT,
    rentDueDay: 1 + RENT_CYCLE_DAYS,
    rentOverdueDays: 0,
    rentLateFee: 0,
    rentPaymentsCount: 0,
    operationSuspended: false,
    gameOverReason: null,
    projectsDelivered: 0,
    projectsFailed: 0,
    profitableDays: 0,
    speed: 1,
    clockPaused: false,
    playerWorking: false,
    playerActiveProjectId: null,
    workstations: cloneInitialWorkstations(),
    decor: cloneInitialDecor(),
    employees: [],
    candidates: cloneInitialCandidates(),
    projects: [],
    quests: [],
    achievements: cloneInitialAchievements(),
    ledger: [
      {
        id: 'led-0',
        day: 1,
        type: 'receita',
        category: 'projeto',
        description: 'Capital inicial do fundador',
        amount: STARTING_CASH,
      },
    ],
    bankruptcyDays: 0,
    nextProjectSeq: 1,
    nextLedgerSeq: 1,
    nextEmployeeSeq: 1,
    nextSideQuestSeq: 1,
  };
}
