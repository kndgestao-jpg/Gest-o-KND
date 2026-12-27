import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Laptop,
  Lock,
  Megaphone,
  Star,
  X,
} from 'lucide-react';
import { LEAD_PACKAGES, PLAYER_WORK_PER_HOUR } from '../game/constants';
import { formatCurrency } from '../game/economy';
import {
  estimateContractSeconds,
  getProductivityMultiplier,
  getProjectProgressPercent,
  hasMeetingRoom,
} from '../game/projects';
import type { GameState, LeadPackageId, Project } from '../game/types';

interface NotebookModalProps {
  state: GameState;
  onClose: () => void;
  onAcceptProject: (projectId: string) => void;
  onRejectProject: (projectId: string) => void;
  onBuyLeadPackage: (packageId: LeadPackageId) => void;
  onWorkOnProject: (projectId: string) => void;
  onAssignEmployee: (projectId: string, employeeId: string) => void;
  onDeliverProject: (projectId: string) => void;
}

const COMPLEXITY_LABEL: Record<Project['complexity'], string> = {
  simples: 'Pequeno',
  medio: 'Médio',
  complexo: 'Grande',
};

const SOURCE_LABEL: Record<Project['source'], string> = {
  organico: 'Orgânico',
  vendedor: 'Vendedor',
  indicacao: 'Indicação',
};

export const NotebookModal: React.FC<NotebookModalProps> = ({
  state,
  onClose,
  onAcceptProject,
  onRejectProject,
  onBuyLeadPackage,
  onWorkOnProject,
  onAssignEmployee,
  onDeliverProject,
}) => {
  const available = state.projects.filter((p) => p.status === 'available');
  const active = state.projects.filter(
    (p) => p.status === 'accepted' || p.status === 'completed',
  );
  const delivered = state.projects.filter((p) => p.status === 'delivered');
  const programmers = state.employees.filter((e) => e.roleKind === 'programador');
  const salesTeam = state.employees.filter((e) => e.roleKind === 'vendedor');
  const meetingReady = hasMeetingRoom(state);
  const speedMult = getProductivityMultiplier(state);

  const [tab, setTab] = useState<'available' | 'leads' | 'active' | 'delivered'>(
    active.some((p) => p.status === 'completed')
      ? 'active'
      : active.length > 0
        ? 'active'
        : 'available',
  );

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Notebook de Contratos"
        className="cozy-panel pointer-events-auto w-full max-w-3xl max-h-[84vh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#6e5840]/15">
          <div className="flex items-center gap-2.5">
            <Laptop className="w-5 h-5 text-[#2f6e52]" />
            <div>
              <h2
                className="text-xl font-bold text-[#2b241d] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Notebook · Contratos e Clientes
              </h2>
              <p className="text-xs text-[#6e5b48]">
                Reputação: {Math.round(state.reputation)} · Sala de Reunião:{' '}
                {meetingReady ? 'Instalada' : 'Não instalada'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar notebook"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 pt-3 pb-2 flex flex-wrap items-center gap-1 border-b border-[#6e5840]/10">
          <button
            type="button"
            onClick={() => setTab('available')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'available'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#5b4d3f] hover:bg-[#eee4d1]'
            }`}
          >
            Disponíveis ({available.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('leads')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              tab === 'leads'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#5b4d3f] hover:bg-[#eee4d1]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Captar Clientes</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'active'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#5b4d3f] hover:bg-[#eee4d1]'
            }`}
          >
            Em andamento ({active.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('delivered')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              tab === 'delivered'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'text-[#5b4d3f] hover:bg-[#eee4d1]'
            }`}
          >
            Entregues ({delivered.length})
          </button>
        </div>

        <div className="p-6 overflow-y-auto cozy-scroll space-y-4">
          {tab === 'available' && (
            <>
              {available.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#6e5b48]">
                    Nenhuma proposta aguardando resposta. Use a aba{' '}
                    <strong>Captar Clientes</strong> ou contrate um vendedor!
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('leads')}
                    className="cozy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Captar novos clientes
                  </button>
                </div>
              ) : (
                available.map((proj) => {
                  const repLocked = proj.requiredReputation > state.reputation;
                  const meetingLocked = Boolean(proj.requiresMeetingRoom && !meetingReady);
                  const isLocked = repLocked || meetingLocked;
                  const estSecs = estimateContractSeconds(proj, PLAYER_WORK_PER_HOUR, speedMult);

                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#2b241d]">
                            {proj.title}
                          </h3>
                          <span className="rounded bg-[#eee4d1] px-1.5 py-0.5 text-[10px] font-bold text-[#5b4d3f]">
                            {COMPLEXITY_LABEL[proj.complexity]}
                          </span>
                          <span className="rounded bg-[#e6f1eb] px-1.5 py-0.5 text-[10px] font-semibold text-[#2f6e52]">
                            {SOURCE_LABEL[proj.source]}
                          </span>
                        </div>
                        <p className="text-xs text-[#6e5b48]">
                          {proj.clientName} · {proj.clientSector} · Prazo: Dia {proj.deadlineDay}
                        </p>
                        <p className="text-xs text-[#4a3e33]">{proj.description}</p>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5b4d3f] pt-0.5">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            ~{estSecs}s (solo)
                          </span>
                          <span className="text-[#2f6e52] font-semibold">
                            Bônus cedo: +{proj.earlyBonusPct}%
                          </span>
                          {proj.requiredReputation > 0 && (
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 text-[#c48d28]" />
                              Rep. {proj.requiredReputation}+
                            </span>
                          )}
                        </div>
                        {isLocked && (
                          <p className="text-[11px] font-semibold text-[#a63d34] flex items-center gap-1 pt-0.5">
                            <Lock className="w-3 h-3" />
                            {meetingLocked
                              ? 'Requer Mesa de Reunião no Escritório.'
                              : `Requer reputação ${proj.requiredReputation} (atual: ${Math.round(state.reputation)}).`}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span className="text-lg font-bold text-[#2f6e52] tabular-nums">
                          {formatCurrency(proj.reward)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onRejectProject(proj.id)}
                            className="cozy-btn-secondary rounded-lg px-2.5 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Recusar
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => {
                              onAcceptProject(proj.id);
                              setTab('active');
                            }}
                            className="cozy-btn-primary rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Aceitar
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'leads' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#fcf5e3] border border-[#c48d28]/30 p-3.5 text-xs text-[#6b4706]">
                <strong>Captação comercial não gera dinheiro sozinho:</strong>{' '}
                ela abre novas oportunidades de contrato para você aceitar e desenvolver.
                {salesTeam.length > 0 && (
                  <span className="block mt-1 font-semibold text-[#245740]">
                    Vendedores ativos ({salesTeam.length}):{' '}
                    {salesTeam
                      .map((s) => `${s.name} (${Math.round(s.prospectProgress)}%)`)
                      .join(', ')}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {LEAD_PACKAGES.map((pkg) => {
                  const repLocked = state.reputation < pkg.minReputation;
                  const meetingLocked = Boolean(pkg.requiresMeetingRoom && !meetingReady);
                  const canBuy = !repLocked && !meetingLocked && state.cash >= pkg.cost;

                  return (
                    <div
                      key={pkg.id}
                      className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-[#2b241d]">
                          {pkg.label}
                        </h3>
                        <p className="text-xs text-[#5b4d3f]">{pkg.description}</p>
                        {(repLocked || meetingLocked) && (
                          <p className="text-[11px] font-semibold text-[#a63d34] flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            {meetingLocked
                              ? 'Requer Mesa de Reunião no Escritório'
                              : `Requer reputação ${pkg.minReputation}`}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          onBuyLeadPackage(pkg.id);
                          setTab('available');
                        }}
                        className="cozy-btn-primary rounded-xl px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Investir ({formatCurrency(pkg.cost)})
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'active' && (
            <>
              {active.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#6e5b48]">
                    Nenhum contrato em andamento. Aceite uma proposta na aba Disponíveis!
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('available')}
                    className="cozy-btn-secondary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Ver contratos disponíveis
                  </button>
                </div>
              ) : (
                active.map((proj) => {
                  const pct = getProjectProgressPercent(proj);
                  const isDone = proj.status === 'completed';
                  const isEarly = state.day <= proj.deadlineDay - 2;
                  const estBonus = isEarly
                    ? Math.round(proj.reward * (proj.earlyBonusPct / 100))
                    : 0;
                  const isPlayerWorking =
                    state.playerActiveProjectId === proj.id && state.playerWorking;

                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[#2b241d]">
                            {proj.title}
                          </h3>
                          <p className="text-xs text-[#6e5b48]">
                            {proj.clientName} · {COMPLEXITY_LABEL[proj.complexity]} · Prazo: Dia{' '}
                            {proj.deadlineDay}
                          </p>
                        </div>
                        <span className="text-base font-bold text-[#2f6e52] tabular-nums">
                          {formatCurrency(proj.reward + estBonus)}
                          {estBonus > 0 && (
                            <span className="block text-[10px] font-semibold text-right">
                              inclui bônus cedo
                            </span>
                          )}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-[#4a3e33]">
                            {isDone
                              ? 'Pronto para entrega!'
                              : isPlayerWorking
                                ? 'Você está desenvolvendo'
                                : proj.assignedTo && proj.assignedTo !== 'player'
                                  ? `Atribuído a ${
                                      state.employees.find((e) => e.id === proj.assignedTo)
                                        ?.name ?? 'programador'
                                    }`
                                  : 'Aguardando início'}
                          </span>
                          <span className="font-mono font-semibold text-[#2b241d] tabular-nums">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                          <div
                            className="h-full bg-[#2f6e52] transition-[width] duration-200"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isDone ? (
                            <button
                              type="button"
                              onClick={() => onDeliverProject(proj.id)}
                              className="cozy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Entregar e receber {formatCurrency(proj.reward + estBonus)}</span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onWorkOnProject(proj.id)}
                                className="cozy-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                {isPlayerWorking ? 'Continuar' : 'Desenvolver'}
                              </button>

                              {programmers.length > 0 && (
                                <select
                                  aria-label={`Delegar ${proj.title}`}
                                  value={
                                    proj.assignedTo && proj.assignedTo !== 'player'
                                      ? proj.assignedTo
                                      : ''
                                  }
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      onAssignEmployee(proj.id, e.target.value);
                                    }
                                  }}
                                  className="rounded-lg border border-[#6e5840]/25 bg-[#fffcf6] px-2.5 py-1.5 text-xs font-medium text-[#2b241d] cursor-pointer"
                                >
                                  <option value="">Delegar programador</option>
                                  {programmers.map((emp) => (
                                    <option key={emp.id} value={emp.id}>
                                      {emp.name} ({emp.level})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </>
                          )}
                        </div>

                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => onRejectProject(proj.id)}
                            className="text-[11px] font-semibold text-[#a63d34] hover:underline cursor-pointer"
                          >
                            Abandonar (-5 Rep.)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'delivered' && (
            <>
              {delivered.length === 0 ? (
                <p className="text-sm text-[#6e5b48] py-8 text-center">
                  Nenhum contrato entregue ainda.
                </p>
              ) : (
                <div className="divide-y divide-[#6e5840]/12">
                  {delivered.map((proj) => (
                    <div
                      key={proj.id}
                      className="py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-[#2b241d] block">
                          {proj.title}
                        </span>
                        <span className="text-xs text-[#6e5b48]">
                          {proj.clientName} · {COMPLEXITY_LABEL[proj.complexity]} ·{' '}
                          {SOURCE_LABEL[proj.source]}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-[#2f6e52] tabular-nums">
                        +{formatCurrency(proj.reward)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
