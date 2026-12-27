import React, { useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Laptop,
  Megaphone,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';
import { DESK_UPGRADE_COSTS, DESK_UPGRADE_LABELS } from '../game/constants';
import { formatCurrency } from '../game/economy';
import { getProjectProgressPercent, hasMeetingRoom } from '../game/projects';
import type { Employee, GameState, Project, WorldMarkersSnapshot } from '../game/types';

interface WorldMarkersProps {
  state: GameState;
  markers: WorldMarkersSnapshot;
  onDeliverProject: (projectId: string) => void;
  onOpenNotebook: () => void;
  onOpenTeam: () => void;
  onOpenBuild: () => void;
  onAssignEmployee: (projectId: string, employeeId: string) => void;
  onAcceptAndAssignEmployee: (projectId: string, employeeId: string) => void;
  onUpgradeDesk: (workstationId: string) => void;
}

const COMPLEXITY_TAG: Record<Project['complexity'], string> = {
  simples: 'Pequeno',
  medio: 'Médio',
  complexo: 'Grande',
};

export const WorldMarkers: React.FC<WorldMarkersProps> = ({
  state,
  markers,
  onDeliverProject,
  onOpenNotebook,
  onOpenTeam,
  onOpenBuild,
  onAssignEmployee,
  onAcceptAndAssignEmployee,
  onUpgradeDesk,
}) => {
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);

  const completedProject = state.projects.find((p) => p.status === 'completed') ?? null;
  const playerProj =
    state.projects.find(
      (p) => p.id === state.playerActiveProjectId && p.status === 'accepted',
    ) ?? null;
  const acceptedProjects = state.projects.filter((p) => p.status === 'accepted');
  const meetingReady = hasMeetingRoom(state);
  const availableProjects = state.projects.filter(
    (p) =>
      p.status === 'available' &&
      p.requiredReputation <= state.reputation &&
      (!p.requiresMeetingRoom || meetingReady),
  );

  const selectedEmp: Employee | null =
    state.employees.find((e) => e.id === selectedEmpId) ?? null;
  const selectedEmpMarker = selectedEmp ? markers.employees[selectedEmp.id] : null;
  const selectedEmpStation = selectedEmp
    ? state.workstations.find((w) => w.id === selectedEmp.workstationId) ?? null
    : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {selectedEmp && (
        <button
          type="button"
          aria-label="Fechar menu do funcionário"
          onClick={() => setSelectedEmpId(null)}
          className="fixed inset-0 pointer-events-auto cursor-default bg-transparent"
        />
      )}

      {/* Starter Desk Marker */}
      {markers.starterDesk?.visible && (
        <div
          style={{
            left: `${markers.starterDesk.x}px`,
            top: `${markers.starterDesk.y}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto"
        >
          {completedProject ? (
            <button
              type="button"
              onClick={() => onDeliverProject(completedProject.id)}
              className="rounded-xl bg-[#f5c84b] border-2 border-[#a87510] px-3 py-1.5 shadow-md text-[#3f2800] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:bg-[#fbd462] transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Entregar! +{formatCurrency(completedProject.reward)}</span>
            </button>
          ) : state.operationSuspended ? (
            <div className="rounded-xl bg-[#f9ebe8] border border-[#a63d34]/60 px-2.5 py-1 shadow-sm text-[11px] font-bold text-[#a63d34] whitespace-nowrap">
              ! Pague o aluguel
            </div>
          ) : playerProj && state.playerWorking ? (
            <button
              type="button"
              onClick={onOpenNotebook}
              className="cozy-hud-chip rounded-xl px-2.5 py-1.5 min-w-[118px] cursor-pointer hover:bg-[#f6efe2] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#2b241d]">
                <span>Você</span>
                <span className="font-mono text-[#2f6e52]">
                  {getProjectProgressPercent(playerProj)}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                <div
                  className="h-full bg-[#2f6e52] transition-[width] duration-200"
                  style={{ width: `${getProjectProgressPercent(playerProj)}%` }}
                />
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenNotebook}
              className="cozy-hud-chip rounded-xl px-2.5 py-1 text-[11px] font-bold text-[#245740] flex items-center gap-1 cursor-pointer hover:bg-[#eee4d1] transition-colors whitespace-nowrap"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>{acceptedProjects.length > 0 ? 'Continuar' : 'Contratos'}</span>
            </button>
          )}
        </div>
      )}

      {/* Employee Overhead Bubbles */}
      {state.employees.map((emp) => {
        const pt = markers.employees[emp.id];
        if (!pt?.visible) return null;

        if (emp.roleKind === 'vendedor') {
          const pct = Math.min(100, Math.round(emp.prospectProgress));
          return (
            <div
              key={emp.id}
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
              className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto"
            >
              {state.operationSuspended ? (
                <div className="rounded-xl bg-[#f9ebe8] border border-[#a63d34]/60 px-2.5 py-1 shadow-sm text-[11px] font-bold text-[#a63d34] whitespace-nowrap">
                  ! Parado
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenNotebook}
                  className="cozy-hud-chip rounded-xl px-2.5 py-1.5 min-w-[124px] cursor-pointer hover:bg-[#f6efe2] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#7a5410]">
                    <span className="flex items-center gap-1 truncate">
                      <Megaphone className="w-3 h-3 shrink-0" />
                      {emp.name.split(' ')[0]}
                    </span>
                    <span className="font-mono">{pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                    <div
                      className="h-full bg-[#c48d28] transition-[width] duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              )}
            </div>
          );
        }

        const proj = emp.currentProjectId
          ? state.projects.find((p) => p.id === emp.currentProjectId && p.status === 'accepted')
          : null;
        const pct = proj ? getProjectProgressPercent(proj) : 0;
        const isSelected = selectedEmpId === emp.id;

        return (
          <div
            key={emp.id}
            style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
            className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto"
          >
            {state.operationSuspended ? (
              <div className="rounded-xl bg-[#f9ebe8] border border-[#a63d34]/60 px-2.5 py-1 shadow-sm text-[11px] font-bold text-[#a63d34] whitespace-nowrap">
                ! Parado
              </div>
            ) : proj ? (
              <button
                type="button"
                onClick={() => setSelectedEmpId(isSelected ? null : emp.id)}
                className={`cozy-hud-chip rounded-xl px-2.5 py-1.5 min-w-[116px] cursor-pointer hover:bg-[#f6efe2] transition-colors ${
                  isSelected ? 'ring-2 ring-[#2f6e52]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#2b241d]">
                  <span className="truncate max-w-[68px]">{emp.name.split(' ')[0]}</span>
                  <span className="font-mono text-[#2f6e52]">{pct}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                  <div
                    className="h-full bg-[#3b6e8c] transition-[width] duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedEmpId(isSelected ? null : emp.id)}
                className={`rounded-xl bg-[#fdf3d0] border-2 border-[#c48d28] px-2.5 py-1 shadow-md text-[#6b4706] text-xs font-extrabold flex items-center gap-1 cursor-pointer hover:bg-[#fae7ab] transition-colors whitespace-nowrap ${
                  isSelected ? 'ring-2 ring-[#2f6e52]' : ''
                }`}
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#c48d28] text-white text-[10px] font-black">
                  !
                </span>
                <span>Dar missão</span>
              </button>
            )}
          </div>
        );
      })}

      {/* Quick Assign Mission Popover anchored next to clicked programmer */}
      {selectedEmp && selectedEmp.roleKind === 'programador' && selectedEmpMarker?.visible && (
        <div
          style={{
            left: `${Math.min(Math.max(selectedEmpMarker.x, 165), window.innerWidth - 165)}px`,
            top: `${Math.max(selectedEmpMarker.y - 44, 190)}px`,
          }}
          className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto z-20 cozy-panel rounded-2xl p-3.5 w-[295px] shadow-xl space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#2b241d] leading-tight">
                {selectedEmp.name}
              </p>
              <p className="text-[11px] text-[#6e5b48]">
                {selectedEmp.level} · Ritmo {selectedEmp.workPerHour.toFixed(1)} pts/h
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedEmpId(null)}
              aria-label="Fechar"
              className="h-6 w-6 rounded flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 max-h-[210px] overflow-y-auto cozy-scroll pr-0.5">
            {acceptedProjects.length > 0 && (
              <>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6e5b48]">
                  Contratos aceitos
                </p>
                {acceptedProjects.map((p) => {
                  const pct = getProjectProgressPercent(p);
                  const isCurrent = selectedEmp.currentProjectId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        onAssignEmployee(p.id, selectedEmp.id);
                        setSelectedEmpId(null);
                      }}
                      className={`w-full text-left rounded-xl p-2 border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#e6f1eb] border-[#2f6e52]/40'
                          : 'bg-[#f7f2e7] border-[#6e5840]/15 hover:bg-[#eee4d1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#2b241d]">
                        <span className="truncate">{p.title}</span>
                        <span className="font-mono text-[#2f6e52] shrink-0">{pct}%</span>
                      </div>
                      <p className="text-[10px] text-[#6e5b48]">
                        {isCurrent ? 'Fazendo agora' : `Delegar · ${formatCurrency(p.reward)}`}
                      </p>
                    </button>
                  );
                })}
              </>
            )}

            {availableProjects.length > 0 && (
              <>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6e5b48] pt-1">
                  Novos contratos (1 clique)
                </p>
                {availableProjects.slice(0, 2).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onAcceptAndAssignEmployee(p.id, selectedEmp.id);
                      setSelectedEmpId(null);
                    }}
                    className="w-full text-left rounded-xl p-2 bg-[#eef4f8] border border-[#3b6e8c]/25 hover:bg-[#dfecf4] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1e3d52]">
                      <span className="truncate">{p.title}</span>
                      <span className="font-mono shrink-0">{formatCurrency(p.reward)}</span>
                    </div>
                    <p className="text-[10px] text-[#456880]">
                      {COMPLEXITY_TAG[p.complexity]} · Aceitar e delegar
                    </p>
                  </button>
                ))}
              </>
            )}
          </div>

          {selectedEmpStation && (selectedEmpStation.upgradeLevel ?? 1) < 3 && (() => {
            const nextLvl = ((selectedEmpStation.upgradeLevel ?? 1) + 1) as 2 | 3;
            const cost = DESK_UPGRADE_COSTS[nextLvl];
            const canAfford = state.cash >= cost;
            return (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => {
                  onUpgradeDesk(selectedEmpStation.id);
                  setSelectedEmpId(null);
                }}
                className="w-full cozy-btn-primary rounded-xl px-3 py-2 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>
                  Melhorar Mesa ({DESK_UPGRADE_LABELS[nextLvl]} · {formatCurrency(cost)})
                </span>
              </button>
            );
          })()}
        </div>
      )}

      {/* Empty Ready Desk ("+ Contratar") & Next Floor Slot ("+ Nova Mesa") */}
      {state.workstations.map((ws) => {
        const pt = markers.emptyStations[ws.id];
        if (!pt?.visible || ws.isStarter) return null;

        if (ws.owned && ws.hasComputer && !ws.occupantId) {
          return (
            <button
              key={ws.id}
              type="button"
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
              onClick={onOpenTeam}
              className="fixed -translate-x-1/2 -translate-y-full pointer-events-auto rounded-xl bg-[#2f6e52] text-[#fbf7ef] border border-[#1d4c37] px-2.5 py-1 shadow-md text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-[#245740] transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Contratar</span>
            </button>
          );
        }

        if (!ws.owned) {
          return (
            <button
              key={ws.id}
              type="button"
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
              onClick={onOpenBuild}
              className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-auto rounded-xl bg-[#fbf7ef] border border-dashed border-[#2f6e52]/65 px-2.5 py-1 shadow-sm text-[11px] font-bold text-[#2f6e52] flex items-center gap-1 cursor-pointer hover:bg-[#e6f1eb] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova Mesa</span>
            </button>
          );
        }

        return null;
      })}
    </div>
  );
};
