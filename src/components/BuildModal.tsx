import React, { useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  ArrowUpCircle,
  BookOpen,
  Building2,
  Check,
  Coffee,
  Frame,
  Lamp,
  Laptop,
  Monitor,
  Plus,
  Printer,
  Server,
  Sparkles,
  Sprout,
  Star,
  Trees,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  COMPLETE_STATION_COST,
  DESK_UPGRADE_COSTS,
  DESK_UPGRADE_LABELS,
  DESK_UPGRADE_MULTIPLIERS,
  EXTRA_COMPUTER_COST,
} from '../game/constants';
import { formatCurrency, getRentRiskWarning } from '../game/economy';
import type { DecorCategory, DecorItem, GameState } from '../game/types';

interface BuildModalProps {
  state: GameState;
  onClose: () => void;
  onBuyCompleteStation: (workstationId?: string) => void;
  onUpgradeDesk: (workstationId: string) => void;
  onBuyDecor: (decorId: string) => void;
}

type BuildTab = 'estacoes' | DecorCategory;

function DecorIcon({ kind }: { kind: DecorItem['kind'] }) {
  switch (kind) {
    case 'coffee':
      return <Coffee className="w-5 h-5 text-[#7a5410]" />;
    case 'plant_monstera':
      return <Sprout className="w-5 h-5 text-[#2f6e52]" />;
    case 'plant_fig':
      return <Trees className="w-5 h-5 text-[#2f6e52]" />;
    case 'bookshelf':
      return <BookOpen className="w-5 h-5 text-[#3b6e8c]" />;
    case 'meeting_table':
      return <Users className="w-5 h-5 text-[#2f6e52]" />;
    case 'server_rack':
      return <Server className="w-5 h-5 text-[#3b6e8c]" />;
    case 'printer':
      return <Printer className="w-5 h-5 text-[#5b4d3f]" />;
    case 'sofa':
      return <Armchair className="w-5 h-5 text-[#9a4f38]" />;
    case 'lamp':
      return <Lamp className="w-5 h-5 text-[#b56a12]" />;
    case 'painting':
      return <Frame className="w-5 h-5 text-[#7c5070]" />;
  }
}

const TAB_ITEMS: Array<{ id: BuildTab; label: string }> = [
  { id: 'estacoes', label: 'Estações & PCs' },
  { id: 'estrutura', label: 'Estrutura & Infra' },
  { id: 'mobiliario', label: 'Mobiliário' },
  { id: 'decoracao', label: 'Decoração' },
];

const CATEGORY_DESCRIPTIONS: Record<DecorCategory, string> = {
  estrutura: 'Infraestrutura que desbloqueia contratos maiores e acelera toda a operação.',
  mobiliario: 'Móveis que elevam o conforto da equipe e a impressão dos clientes.',
  decoracao: 'Itens visuais para personalizar o escritório — alguns também melhoram sua reputação.',
};

export const BuildModal: React.FC<BuildModalProps> = ({
  state,
  onClose,
  onBuyCompleteStation,
  onUpgradeDesk,
  onBuyDecor,
}) => {
  const [activeTab, setActiveTab] = useState<BuildTab>('estacoes');

  const ownedStations = state.workstations.filter((w) => w.owned);
  const partialStation = state.workstations.find((w) => w.owned && !w.hasComputer) ?? null;
  const unownedStations = state.workstations.filter((w) => !w.owned && !w.isStarter);
  const nextStation = unownedStations[0] ?? null;

  const newStationCost = partialStation ? EXTRA_COMPUTER_COST : COMPLETE_STATION_COST;
  const newStationWarning =
    nextStation || partialStation ? getRentRiskWarning(state, newStationCost) : null;

  const filteredDecor =
    activeTab === 'estacoes'
      ? []
      : state.decor.filter((item) => item.category === activeTab);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-4 pb-20">
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Escritório e Melhorias"
        className="cozy-panel pointer-events-auto w-full max-w-3xl max-h-[76vh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#6e5840]/15">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#2f6e52]" />
            <div>
              <h2
                className="text-xl font-bold text-[#2b241d] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Escritório e Loja
              </h2>
              <p className="text-xs text-[#6e5b48]">
                Expanda mesas, infraestrutura, mobiliário e decoração real no escritório 3D
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar escritório"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-[#6e5840]/12 flex items-center gap-1.5 overflow-x-auto cozy-scroll">
          {TAB_ITEMS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const categoryCount =
              tab.id === 'estacoes'
                ? `${ownedStations.length}/${state.workstations.length}`
                : (() => {
                    const list = state.decor.filter((d) => d.category === tab.id);
                    const owned = list.filter((d) => d.owned).length;
                    return `${owned}/${list.length}`;
                  })();
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#2f6e52] text-[#fbf7ef]'
                    : 'bg-[#efe8da] text-[#4a3e33] hover:bg-[#e4dac5]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[10px] ${
                    isSelected ? 'text-[#d9efe4]' : 'text-[#736252]'
                  }`}
                >
                  {categoryCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto cozy-scroll space-y-6">
          {activeTab === 'estacoes' ? (
            <>
              {/* 1-Click Add New Workstation Hero Card */}
              {(nextStation || partialStation) && (
                <section className="space-y-2.5">
                  <div className="rounded-2xl bg-[#e9f2ed] border border-[#2f6e52]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="h-12 w-12 rounded-xl bg-[#2f6e52] text-[#fbf7ef] flex items-center justify-center shrink-0">
                        <Monitor className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1e4031]">
                          {partialStation
                            ? `Terminar ${partialStation.label} (instalar PC)`
                            : 'Nova Mesa + PC Pronta'}
                        </h3>
                        <p className="text-xs text-[#3b6150]">
                          {partialStation
                            ? 'Falta só o computador para poder contratar alguém nesta mesa.'
                            : `1 clique para instalar tudo e abrir vaga para mais 1 profissional (${unownedStations.length} espaço${unownedStations.length === 1 ? '' : 's'} livre${unownedStations.length === 1 ? '' : 's'}).`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={state.cash < newStationCost}
                      onClick={() =>
                        onBuyCompleteStation(partialStation ? partialStation.id : nextStation?.id)
                      }
                      className="cozy-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Comprar ({formatCurrency(newStationCost)})</span>
                    </button>
                  </div>

                  {newStationWarning && (
                    <div className="rounded-xl bg-[#fcf3e0] border border-[#c48d28]/35 px-3.5 py-2 text-xs text-[#734f10] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#b56a12]" />
                      <span>{newStationWarning}</span>
                    </div>
                  )}
                </section>
              )}

              {/* Owned Desks Upgrade Grid */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-[#4a3e33]">
                  Suas Mesas (melhore para trabalhar mais rápido)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ownedStations.map((ws) => {
                    const lvl = (ws.upgradeLevel ?? 1) as 1 | 2 | 3;
                    const mult = DESK_UPGRADE_MULTIPLIERS[lvl];
                    const nextLvl = lvl < 3 ? ((lvl + 1) as 2 | 3) : null;
                    const upgradeCost = nextLvl ? DESK_UPGRADE_COSTS[nextLvl] : 0;
                    const canUpgrade =
                      Boolean(nextLvl) && ws.hasComputer && state.cash >= upgradeCost;
                    const emp =
                      ws.occupantId && ws.occupantId !== 'player'
                        ? state.employees.find((e) => e.id === ws.occupantId)
                        : null;
                    const risk = nextLvl ? getRentRiskWarning(state, upgradeCost) : null;

                    return (
                      <div
                        key={ws.id}
                        className="rounded-2xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="h-9 w-9 rounded-xl bg-[#eee4d1] flex items-center justify-center shrink-0">
                                {ws.isStarter ? (
                                  <Laptop className="w-4 h-4 text-[#2f6e52]" />
                                ) : (
                                  <Monitor className="w-4 h-4 text-[#3b6e8c]" />
                                )}
                              </div>
                              <div>
                                <span className="text-sm font-bold text-[#2b241d] block leading-tight">
                                  {ws.isStarter ? 'Sua Mesa' : ws.label}
                                </span>
                                <span className="text-[11px] text-[#6e5b48]">
                                  {ws.isStarter
                                    ? 'Você'
                                    : emp
                                      ? `${emp.name} (${emp.role})`
                                      : ws.hasComputer
                                        ? 'Vaga livre'
                                        : 'Sem PC'}
                                </span>
                              </div>
                            </div>

                            <span className="font-mono text-[11px] font-bold text-[#2f6e52] bg-[#e6f1eb] rounded-lg px-2 py-0.5">
                              {mult.toFixed(2).replace(/\.00$/, '.0')}x vel.
                            </span>
                          </div>

                          {/* 3-step visual upgrade bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#4a3e33]">
                                Nível {lvl}/3 · {DESK_UPGRADE_LABELS[lvl]}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {[1, 2, 3].map((step) => (
                                <div
                                  key={step}
                                  className={`h-2 rounded-full ${
                                    step <= lvl ? 'bg-[#2f6e52]' : 'bg-[#dfd5c2]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {nextLvl && ws.hasComputer ? (
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              disabled={!canUpgrade}
                              onClick={() => onUpgradeDesk(ws.id)}
                              className="w-full cozy-btn-primary rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              <span>
                                Subir p/ {DESK_UPGRADE_LABELS[nextLvl]} ({formatCurrency(upgradeCost)})
                              </span>
                            </button>
                            {risk && (
                              <p className="text-[10px] font-medium text-[#a65e14]">
                                Deixa a reserva do aluguel apertada.
                              </p>
                            )}
                          </div>
                        ) : !ws.hasComputer ? (
                          <span className="text-xs font-semibold text-[#b56a12]">
                            Instale o PC acima para melhorar
                          </span>
                        ) : (
                          <div className="rounded-xl bg-[#e6f1eb] px-3 py-1.5 text-xs font-bold text-[#245740] flex items-center justify-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>Nível máximo!</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          ) : (
            <section className="space-y-3">
              <p className="text-xs text-[#6e5b48]">
                {CATEGORY_DESCRIPTIONS[activeTab]}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredDecor.map((item) => {
                  const risk = !item.owned ? getRentRiskWarning(state, item.cost) : null;
                  const isMeeting = item.kind === 'meeting_table';
                  const hasProd = item.productivityBonus > 0;
                  const hasRep = item.reputationBonus > 0;
                  const isPureAesthetic = !isMeeting && !hasProd && !hasRep;

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#f7f2e7] border border-[#6e5840]/15 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-xl bg-[#eee4d1] flex items-center justify-center shrink-0">
                            <DecorIcon kind={item.kind} />
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-bold text-[#2b241d] block leading-tight">
                              {item.label}
                            </span>
                            <p className="text-[11px] text-[#5b4d3f] mt-0.5 leading-snug">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
                          {isMeeting && (
                            <span className="inline-flex items-center gap-1 text-[#2f6e52]">
                              <Users className="w-3 h-3" />
                              <span>Desbloqueia contratos grandes</span>
                            </span>
                          )}
                          {hasProd && (
                            <span className="inline-flex items-center gap-1 text-[#2f6e52]">
                              <Zap className="w-3 h-3" />
                              <span>+{Math.round(item.productivityBonus * 100)}% velocidade</span>
                            </span>
                          )}
                          {hasRep && (
                            <span className="inline-flex items-center gap-1 text-[#9e6c13]">
                              <Star className="w-3 h-3" />
                              <span>+{item.reputationBonus} reputação</span>
                            </span>
                          )}
                          {isPureAesthetic && (
                            <span className="inline-flex items-center gap-1 text-[#736252]">
                              <Sparkles className="w-3 h-3" />
                              <span>Item estético</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {item.owned ? (
                        <div className="rounded-xl bg-[#e6f1eb] px-3 py-1.5 text-xs font-bold text-[#245740] flex items-center justify-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Já instalado</span>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            disabled={state.cash < item.cost}
                            onClick={() => onBuyDecor(item.id)}
                            className="w-full cozy-btn-primary rounded-xl px-3 py-2 text-xs font-bold cursor-pointer"
                          >
                            Comprar ({formatCurrency(item.cost)})
                          </button>
                          {risk && (
                            <p className="text-[10px] font-medium text-[#a65e14]">
                              Reserva do aluguel ficará apertada.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
