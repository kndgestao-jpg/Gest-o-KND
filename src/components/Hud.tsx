import React from 'react';
import {
  AlertTriangle,
  Building2,
  Laptop,
  Pause,
  Play,
  ScrollText,
  Star,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import {
  formatClock,
  formatCurrency,
  getCapacitySummary,
  getDaysUntilRentDue,
  getTotalRentDue,
} from '../game/economy';
import { getProjectProgressPercent } from '../game/projects';
import type { ActiveModal, GameState } from '../game/types';
import { QuestTracker } from './QuestTracker';

interface HudProps {
  state: GameState;
  activeModal: ActiveModal;
  muted: boolean;
  onOpenModal: (modal: ActiveModal) => void;
  onToggleClockPause: () => void;
  onSetSpeed: (speed: 1 | 2 | 4) => void;
  onToggleMute: () => void;
  onOpenSystemPause: () => void;
  onPayRent: () => void;
  onClaimQuest: (questId: string) => void;
}

export const Hud: React.FC<HudProps> = ({
  state,
  activeModal,
  muted,
  onOpenModal,
  onToggleClockPause,
  onSetSpeed,
  onToggleMute,
  onOpenSystemPause,
  onPayRent,
  onClaimQuest,
}) => {
  const readyToDeliver = state.projects.filter((p) => p.status === 'completed').length;
  const readyQuests = state.quests.filter((q) => q.status === 'ready').length;
  const idleDevs = state.employees.filter(
    (e) => e.roleKind === 'programador' && !e.currentProjectId,
  ).length;
  const hasEmptyReadyDesk = state.workstations.some(
    (w) => w.owned && w.hasComputer && !w.occupantId,
  );
  const acceptedProjects = state.projects.filter((p) => p.status === 'accepted');
  const focusProject =
    acceptedProjects.find((p) => p.id === state.playerActiveProjectId) ??
    acceptedProjects[0] ??
    null;

  const totalRentDue = getTotalRentDue(state);
  const daysLeft = getDaysUntilRentDue(state);
  const isRentUrgent = daysLeft <= 2;
  const canAffordRent = state.cash >= totalRentDue;
  const cap = getCapacitySummary(state);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Left Economy Readouts + Right Time/Utility & Quest Tracker */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="cozy-hud-chip rounded-xl px-4 py-2.5 flex items-center gap-3.5">
            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-[#6e5b48]">
                SALDO
              </span>
              <span
                className={`text-lg font-bold tabular-nums leading-tight ${
                  state.cash < 0 ? 'text-[#a63d34]' : 'text-[#2b241d]'
                }`}
              >
                {formatCurrency(state.cash)}
              </span>
            </div>

            <div className="h-7 w-px bg-[#6e5840]/20" aria-hidden="true" />

            <div>
              <span className="block text-[10px] font-semibold tracking-wider text-[#6e5b48]">
                DIA {state.day}
              </span>
              <span className="text-lg font-bold tabular-nums leading-tight text-[#2b241d] font-mono">
                {formatClock(state.hourOfDay)}
              </span>
            </div>

            <div className="h-7 w-px bg-[#6e5840]/20 hidden sm:block" aria-hidden="true" />

            <div className="hidden sm:block">
              <span className="block text-[10px] font-semibold tracking-wider text-[#6e5b48]">
                REPUTAÇÃO
              </span>
              <span className="text-sm font-bold tabular-nums leading-tight text-[#9e6e11] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#d4a238] text-[#9e6e11]" />
                {Math.round(state.reputation)}
              </span>
            </div>

            <div className="h-7 w-px bg-[#6e5840]/20 hidden lg:block" aria-hidden="true" />

            <div className="hidden lg:block">
              <span className="block text-[10px] font-semibold tracking-wider text-[#6e5b48]">
                CAPACIDADE
              </span>
              <span className="text-sm font-bold tabular-nums leading-tight text-[#2b241d] font-mono">
                {cap.activeProjects}/{cap.devCapacity}
              </span>
            </div>

            <div className="h-7 w-px bg-[#6e5840]/20 hidden md:block" aria-hidden="true" />

            <div className="hidden md:block">
              <span className="block text-[10px] font-semibold tracking-wider text-[#6e5b48]">
                ALUGUEL ({daysLeft < 0 ? `ATRASO ${state.rentOverdueDays}D` : daysLeft === 0 ? 'HOJE' : `DIA ${state.rentDueDay}`})
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-sm font-bold tabular-nums leading-tight ${
                    daysLeft < 0
                      ? 'text-[#a63d34]'
                      : isRentUrgent
                        ? 'text-[#b56a12]'
                        : 'text-[#2b241d]'
                  }`}
                >
                  {formatCurrency(totalRentDue)}
                </span>
                {(isRentUrgent || state.operationSuspended) && (
                  <button
                    type="button"
                    disabled={!canAffordRent}
                    onClick={onPayRent}
                    className="cozy-btn-primary rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Pagar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Progressive Rent Overdue Banner */}
          {state.rentOverdueDays > 0 && (
            <div className="rounded-xl bg-[#f9ebe8] border border-[#a63d34]/35 px-3.5 py-2.5 max-w-sm flex items-start gap-2.5 shadow-sm">
              <AlertTriangle className="w-4 h-4 text-[#a63d34] shrink-0 mt-0.5" />
              <div className="text-xs text-[#69221c]">
                <span className="font-bold block">
                  {state.operationSuspended
                    ? 'Operação suspensa por atraso no aluguel'
                    : state.rentOverdueDays === 1
                      ? 'Advertência financeira: aluguel atrasado'
                      : 'Atraso grave: reputação e ritmo reduzidos'}
                </span>
                <span className="block mt-0.5">
                  Pague {formatCurrency(totalRentDue)} (multa: {formatCurrency(state.rentLateFee)}) para regularizar.
                </span>
                <button
                  type="button"
                  disabled={!canAffordRent}
                  onClick={onPayRent}
                  className="mt-2 cozy-btn-primary rounded-lg px-3 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  Quitar aluguel
                </button>
              </div>
            </div>
          )}

          {focusProject && (
            <button
              type="button"
              onClick={() => onOpenModal('notebook')}
              className="cozy-hud-chip rounded-lg px-3.5 py-2 text-left cursor-pointer hover:bg-[#f6efe2] transition-colors max-w-xs"
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-[#2b241d] truncate">
                  {focusProject.title}
                </span>
                <span className="font-mono font-semibold text-[#2f6e52] tabular-nums shrink-0">
                  {getProjectProgressPercent(focusProject)}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e4dac7]">
                <div
                  className="h-full bg-[#2f6e52] transition-[width] duration-200"
                  style={{ width: `${getProjectProgressPercent(focusProject)}%` }}
                />
              </div>
              <div className="mt-1 text-[11px] text-[#6e5b48]">
                Prazo: Dia {focusProject.deadlineDay} ·{' '}
                {state.operationSuspended
                  ? 'Pausado (aluguel atrasado)'
                  : focusProject.assignedTo === 'player'
                    ? state.playerWorking
                      ? 'Você está desenvolvendo'
                      : 'Clique no notebook para continuar'
                    : focusProject.assignedTo
                      ? 'Com programador'
                      : 'Sem responsável'}
              </div>
            </button>
          )}
        </div>

        {/* Top-Right Compact Time & Utility Controls + Collapsible Quest Tracker */}
        <div className="flex flex-col items-end gap-2">
          <div className="cozy-hud-chip rounded-xl p-1.5 flex items-center gap-1 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleClockPause();
              }}
              aria-label={state.clockPaused ? 'Retomar relógio' : 'Pausar relógio'}
              title={state.clockPaused ? 'Retomar tempo' : 'Pausar tempo'}
              className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                state.clockPaused
                  ? 'bg-[#2f6e52] text-[#fbf7ef]'
                  : 'text-[#362c22] hover:bg-[#eee4d1]'
              }`}
            >
              {state.clockPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetSpeed(spd);
                }}
                aria-label={`Velocidade ${spd}x`}
                className={`h-8 px-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  !state.clockPaused && state.speed === spd
                    ? 'bg-[#2f6e52] text-[#fbf7ef]'
                    : 'text-[#5b4d3f] hover:bg-[#eee4d1]'
                }`}
              >
                {spd}x
              </button>
            ))}

            <div className="mx-0.5 h-5 w-px bg-[#6e5840]/20" aria-hidden="true" />

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              title={muted ? 'Ativar som [M]' : 'Silenciar [M]'}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#362c22] hover:bg-[#eee4d1] cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSystemPause();
              }}
              aria-label="Menu de pausa"
              title="Pausar [P]"
              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#362c22] hover:bg-[#eee4d1] cursor-pointer whitespace-nowrap shrink-0"
            >
              Menu
            </button>
          </div>

          <div className="hidden sm:block">
            <QuestTracker
              state={state}
              onOpenQuests={() => onOpenModal('quests')}
              onClaimQuest={onClaimQuest}
            />
          </div>
        </div>
      </div>

      {/* Bottom-Center Compact Action Dock */}
      <div className="flex justify-center">
        <nav
          aria-label="Ações de gestão"
          className="cozy-hud-chip rounded-xl p-1.5 flex items-center gap-1.5 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() => onOpenModal(activeModal === 'notebook' ? 'none' : 'notebook')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'notebook'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#2b241d] hover:bg-[#eee4d1]'
            }`}
          >
            <Laptop className="w-4 h-4" />
            <span>Projetos</span>
            {readyToDeliver > 0 && (
              <span
                className={`ml-0.5 font-mono text-xs tabular-nums ${
                  activeModal === 'notebook' ? 'text-[#f5e3aa]' : 'text-[#2f6e52]'
                }`}
              >
                ({readyToDeliver})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenModal(activeModal === 'quests' ? 'none' : 'quests')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'quests'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#2b241d] hover:bg-[#eee4d1]'
            }`}
          >
            <ScrollText className="w-4 h-4" />
            <span>Missões</span>
            {readyQuests > 0 && (
              <span
                className={`ml-0.5 font-mono text-xs tabular-nums ${
                  activeModal === 'quests' ? 'text-[#f5e3aa]' : 'text-[#c48d28]'
                }`}
              >
                ({readyQuests})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenModal(activeModal === 'team' ? 'none' : 'team')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'team'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#2b241d] hover:bg-[#eee4d1]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Equipe</span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeModal === 'team'
                  ? 'text-[#dcefe5]'
                  : idleDevs > 0 || hasEmptyReadyDesk
                    ? 'text-[#c48d28] font-bold'
                    : 'text-[#6e5b48]'
              }`}
            >
              {idleDevs > 0
                ? `${state.employees.length} (!)`
                : hasEmptyReadyDesk
                  ? `${state.employees.length} (+)`
                  : state.employees.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal(activeModal === 'build' ? 'none' : 'build')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'build'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#2b241d] hover:bg-[#eee4d1]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Escritório</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal(activeModal === 'finance' ? 'none' : 'finance')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              activeModal === 'finance'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#2b241d] hover:bg-[#eee4d1]'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>Finanças</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
