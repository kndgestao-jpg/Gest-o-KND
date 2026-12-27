import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Code2,
  Megaphone,
  Monitor,
  Plus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  COMPLETE_STATION_COST,
  DESK_UPGRADE_COSTS,
  DESK_UPGRADE_LABELS,
  EXTRA_COMPUTER_COST,
} from '../game/constants';
import {
  formatCurrency,
  getAvailableWorkstationForHire,
  getCapacitySummary,
  getRentRiskWarning,
} from '../game/economy';
import { getProjectProgressPercent } from '../game/projects';
import type { GameState } from '../game/types';

interface TeamModalProps {
  state: GameState;
  onClose: () => void;
  onHire: (candidateId: string) => void;
  onAssignEmployee: (projectId: string, employeeId: string) => void;
  onBuyCompleteStation: (workstationId?: string) => void;
  onUpgradeDesk: (workstationId: string) => void;
}

function hexColor(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

export const TeamModal: React.FC<TeamModalProps> = ({
  state,
  onClose,
  onHire,
  onAssignEmployee,
  onBuyCompleteStation,
  onUpgradeDesk,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | 'programador' | 'vendedor'>('all');
  const freeStation = getAvailableWorkstationForHire(state);
  const partialStation = state.workstations.find((w) => w.owned && !w.hasComputer) ?? null;
  const nextUnowned = state.workstations.find((w) => !w.owned && !w.isStarter) ?? null;
  const acceptedProjects = state.projects.filter((p) => p.status === 'accepted');
  const cap = getCapacitySummary(state);

  const stationCost = partialStation ? EXTRA_COMPUTER_COST : COMPLETE_STATION_COST;
  const filteredCandidates = state.candidates.filter(
    (c) => roleFilter === 'all' || c.roleKind === roleFilter,
  );

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-4 pb-20">
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Gestão de Equipe"
        className="cozy-panel pointer-events-auto w-full max-w-3xl max-h-[76vh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#6e5840]/15">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#2f6e52]" />
            <div>
              <h2
                className="text-xl font-bold text-[#2b241d] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Equipe e Contratações
              </h2>
              <p className="text-xs text-[#6e5b48]">
                Estações: {cap.occupiedStations}/{cap.totalStations} · Programadores: {cap.devsCount} · Vendedores: {cap.salesCount}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar equipe"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto cozy-scroll space-y-6">
          {!freeStation && (partialStation || nextUnowned) && (
            <div className="rounded-2xl bg-[#fcf3e0] border border-[#c48d28]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#e9c46a]/40 flex items-center justify-center shrink-0">
                  <Monitor className="w-5 h-5 text-[#7a5410]" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#5c3e08]">
                    Falta uma mesa livre para contratar
                  </p>
                  <p className="text-xs text-[#7a5410]">
                    Compre uma {partialStation ? 'instalação de PC' : 'Mesa + PC completa'} com 1 clique aqui mesmo!
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={state.cash < stationCost}
                onClick={() =>
                  onBuyCompleteStation(partialStation ? partialStation.id : nextUnowned?.id)
                }
                className="cozy-btn-primary rounded-xl px-3.5 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {partialStation ? 'Instalar PC' : 'Nova Mesa + PC'} ({formatCurrency(stationCost)})
                </span>
              </button>
            </div>
          )}

          {/* Active Team */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[#4a3e33]">
              Seu time ({state.employees.length})
            </h3>
            {state.employees.length === 0 ? (
              <p className="text-sm text-[#6e5b48] bg-[#f7f2e7] rounded-2xl p-4 border border-[#6e5840]/15">
                Contrate <strong>programadores</strong> para produzir mais contratos ao mesmo tempo ou <strong>vendedores</strong> para buscar oportunidades comerciais!
              </p>
            ) : (
              <div className="space-y-3">
                {state.employees.map((emp) => {
                  const ws = state.workstations.find((w) => w.id === emp.workstationId);
                  const isSales = emp.roleKind === 'vendedor';
                  const currentProj =
                    !isSales && emp.currentProjectId
                      ? state.projects.find(
                          (p) => p.id === emp.currentProjectId && p.status === 'accepted',
                        )
                      : null;
                  const pct = isSales
                    ? Math.min(100, Math.round(emp.prospectProgress))
                    : currentProj
                      ? getProjectProgressPercent(currentProj)
                      : 0;
                  const deskLvl = (ws?.upgradeLevel ?? 1) as 1 | 2 | 3;
                  const nextLvl = deskLvl < 3 ? ((deskLvl + 1) as 2 | 3) : null;
                  const upgradeCost = nextLvl ? DESK_UPGRADE_COSTS[nextLvl] : 0;

                  return (
                    <div
                      key={emp.id}
                      className="rounded-2xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-11 w-11 rounded-full border-2 border-[#fbf7ef] shadow-sm flex items-center justify-center text-white font-bold text-sm shrink-0"
                            style={{ backgroundColor: hexColor(emp.shirtColor) }}
                          >
                            {emp.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#2b241d]">
                                {emp.name}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  isSales
                                    ? 'bg-[#f0dba6] text-[#7a5410]'
                                    : 'bg-[#cfe0ea] text-[#285069]'
                                }`}
                              >
                                {emp.role}
                              </span>
                            </div>
                            <span className="text-xs text-[#6e5b48]">
                              {formatCurrency(emp.dailySalary)}/dia ·{' '}
                              {isSales
                                ? `Capta até contratos ${emp.maxLeadComplexity === 'complexo' ? 'Grandes' : 'Médios'}`
                                : `Ritmo ${emp.workPerHour.toFixed(1)} pts/h · Mesa Nv.${deskLvl}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!isSales && (
                            <select
                              aria-label={`Projeto de ${emp.name}`}
                              value={emp.currentProjectId ?? ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onAssignEmployee(e.target.value, emp.id);
                                }
                              }}
                              className="rounded-xl border border-[#6e5840]/25 bg-[#fffcf6] px-3 py-1.5 text-xs font-semibold text-[#2b241d] cursor-pointer"
                            >
                              <option value="">
                                {acceptedProjects.length === 0
                                  ? 'Sem contratos aceitos'
                                  : 'Escolher contrato'}
                              </option>
                              {acceptedProjects.map((proj) => (
                                <option key={proj.id} value={proj.id}>
                                  {proj.title}
                                </option>
                              ))}
                            </select>
                          )}

                          {!isSales && ws && nextLvl && (
                            <button
                              type="button"
                              disabled={state.cash < upgradeCost}
                              onClick={() => onUpgradeDesk(ws.id)}
                              className="cozy-btn-secondary rounded-xl px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5 text-[#2f6e52]" />
                              <span>
                                {DESK_UPGRADE_LABELS[nextLvl]} ({formatCurrency(upgradeCost)})
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {(isSales || currentProj) && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[#4a3e33]">
                              {isSales
                                ? 'Buscando novas oportunidades comerciais'
                                : `Desenvolvendo: ${currentProj?.title}`}
                            </span>
                            <span className="font-mono font-bold text-[#2f6e52]">{pct}%</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                            <div
                              className={`h-full transition-[width] duration-200 ${
                                isSales ? 'bg-[#c48d28]' : 'bg-[#3b6e8c]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Hiring Cards with role filter */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#4a3e33]">
                Candidatos disponíveis
              </h3>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'programador', label: 'Programadores' },
                    { id: 'vendedor', label: 'Vendedores' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoleFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      roleFilter === tab.id
                        ? 'bg-[#2f6e52] text-[#fbf7ef]'
                        : 'bg-[#eee4d1] text-[#5b4d3f] hover:bg-[#e3d7c0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCandidates.length === 0 ? (
              <p className="text-sm text-[#6e5b48]">
                Todos os candidatos desta área já foram contratados!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {filteredCandidates.map((cand) => {
                  const isSales = cand.roleKind === 'vendedor';
                  const canAfford = state.cash >= cand.hireCost;
                  const canHire = Boolean(freeStation) && canAfford;
                  const risk = getRentRiskWarning(state, cand.hireCost);
                  const speedPct = isSales
                    ? Math.min(100, Math.round((cand.prospectPerHour / 10) * 100))
                    : Math.min(100, Math.round((cand.workPerHour / 7.5) * 100));

                  return (
                    <div
                      key={cand.id}
                      className="rounded-2xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="h-11 w-11 rounded-full border-2 border-[#fbf7ef] shadow-sm flex items-center justify-center text-white font-bold text-sm shrink-0"
                            style={{ backgroundColor: hexColor(cand.shirtColor) }}
                          >
                            {cand.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-[#2b241d] block truncate leading-tight">
                              {cand.name}
                            </span>
                            <span
                              className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold ${
                                isSales ? 'text-[#9e6e11]' : 'text-[#285069]'
                              }`}
                            >
                              {isSales ? (
                                <Megaphone className="w-3 h-3" />
                              ) : (
                                <Code2 className="w-3 h-3" />
                              )}
                              <span>
                                {cand.role} {cand.level}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-[#6e5b48]">
                            <span>{isSales ? 'Captação' : 'Velocidade'}</span>
                            <span className="font-mono font-bold text-[#2b241d]">
                              {isSales
                                ? `${cand.prospectPerHour.toFixed(1)}%/h`
                                : `${cand.workPerHour.toFixed(1)}/h`}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                            <div
                              className={`h-full ${isSales ? 'bg-[#c48d28]' : 'bg-[#2f6e52]'}`}
                              style={{ width: `${speedPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="text-[11px] text-[#6e5b48] space-y-0.5">
                          <div>
                            Salário:{' '}
                            <strong className="text-[#2b241d]">
                              {formatCurrency(cand.dailySalary)}/dia
                            </strong>
                          </div>
                          <div>
                            Entrada:{' '}
                            <strong className="text-[#2b241d]">
                              {formatCurrency(cand.hireCost)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 mt-auto">
                        {risk && (
                          <div className="rounded-lg bg-[#fcf3e0] border border-[#c48d28]/30 px-2 py-1 text-[10px] text-[#734f10] flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0 text-[#b56a12]" />
                            <span>Aperta o aluguel</span>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={!canHire}
                          onClick={() => onHire(cand.id)}
                          className="w-full cozy-btn-primary rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Contratar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
