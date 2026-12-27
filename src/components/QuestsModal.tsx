import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, ScrollText, Star, Trophy, X } from 'lucide-react';
import { formatCurrency } from '../game/economy';
import { getCompanyLevelTitle, MAX_COMPANY_LEVEL } from '../game/quests';
import type { GameState, Quest } from '../game/types';

interface QuestsModalProps {
  state: GameState;
  onClose: () => void;
  onClaimQuest: (questId: string) => void;
}

type QuestsTab = 'missoes' | 'conquistas';

function QuestRow({
  quest,
  onClaim,
}: {
  quest: Quest;
  onClaim: (id: string) => void;
}) {
  const pct =
    quest.targetValue > 0
      ? Math.min(100, Math.round((quest.currentValue / quest.targetValue) * 100))
      : 100;
  const isMain = quest.kind === 'main';
  const isReady = quest.status === 'ready';
  const isClaimed = quest.status === 'claimed';

  return (
    <div
      className={`rounded-xl p-4 border transition-colors ${
        isClaimed
          ? 'bg-[#efe9dc] border-[#6e5840]/12 opacity-70'
          : isMain
            ? 'bg-[#fcf5e3] border-[#c4923a]/35'
            : 'bg-[#eff4f7] border-[#4b728a]/25'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {/* Classic WoW-inspired quest glyph (! active, ? ready) */}
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
              isClaimed
                ? 'bg-[#d8d0c0] text-[#6e5b48]'
                : isMain
                  ? isReady
                    ? 'bg-[#c48d28] text-[#fffdf6]'
                    : 'bg-[#f0dba6] text-[#7a5410]'
                  : isReady
                    ? 'bg-[#3b6e8c] text-[#fffdf6]'
                    : 'bg-[#cfe0ea] text-[#285069]'
            }`}
          >
            {isClaimed ? '✓' : isReady ? '?' : '!'}
          </span>

          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#2b241d]">
              {quest.title}
            </h4>
            <p className="text-xs text-[#5b4d3f] mt-0.5">
              {quest.description}
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs">
              <div className="h-1.5 flex-1 max-w-[180px] rounded-full bg-[#dfd5c2] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-200 ${
                    isMain ? 'bg-[#c48d28]' : 'bg-[#3b6e8c]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono font-semibold text-[#4a3e33] tabular-nums">
                {quest.currentValue.toLocaleString('pt-BR')} /{' '}
                {quest.targetValue.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
          <span className="text-sm font-bold text-[#2f6e52] tabular-nums">
            +{formatCurrency(quest.rewardCash)}
          </span>
          {isClaimed ? (
            <span className="text-xs font-semibold text-[#6e5b48] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Concluída
            </span>
          ) : isReady ? (
            <button
              type="button"
              onClick={() => onClaim(quest.id)}
              className="cozy-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Resgatar
            </button>
          ) : (
            <span className="text-[11px] font-medium text-[#6e5b48]">
              Em progresso
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export const QuestsModal: React.FC<QuestsModalProps> = ({
  state,
  onClose,
  onClaimQuest,
}) => {
  const [activeTab, setActiveTab] = useState<QuestsTab>('missoes');

  const mainQuests = state.quests.filter(
    (q) => q.kind === 'main' && q.levelTier === state.companyLevel,
  );
  const sideQuests = state.quests.filter(
    (q) => q.kind === 'side' && q.status !== 'claimed',
  );
  const isMaxLevel = state.companyLevel >= MAX_COMPANY_LEVEL;

  const unlockedCount = state.achievements.filter((a) => a.unlocked).length;
  const totalAchievements = state.achievements.length;

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-4 pb-20">
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Missões e Conquistas"
        className="cozy-panel pointer-events-auto w-full max-w-2xl max-h-[76vh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#6e5840]/15">
          <div className="flex items-center gap-2.5">
            <ScrollText className="w-5 h-5 text-[#c48d28]" />
            <div>
              <h2
                className="text-xl font-bold text-[#2b241d] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Missões e Conquistas
              </h2>
              <p className="text-xs text-[#6e5b48]">
                Nível {state.companyLevel} · {getCompanyLevelTitle(state.companyLevel)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar missões"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-[#6e5840]/12 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('missoes')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'missoes'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'bg-[#efe8da] text-[#4a3e33] hover:bg-[#e4dac5]'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Missões</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('conquistas')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'conquistas'
                ? 'bg-[#2f6e52] text-[#fbf7ef]'
                : 'bg-[#efe8da] text-[#4a3e33] hover:bg-[#e4dac5]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>
              Conquistas ({unlockedCount}/{totalAchievements})
            </span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto cozy-scroll space-y-6">
          {activeTab === 'missoes' ? (
            <>
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#7a5410] flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>
                      Principais (obrigatórias para subir ao Nível{' '}
                      {Math.min(MAX_COMPANY_LEVEL, state.companyLevel + 1)})
                    </span>
                  </h3>
                </div>
                {isMaxLevel ? (
                  <p className="text-sm text-[#2f6e52] bg-[#e9f2ec] rounded-xl p-4 border border-[#2f6e52]/20">
                    Parabéns! Sua empresa alcançou o nível máximo ({MAX_COMPANY_LEVEL} · Software House). Continue faturando e cumprindo missões secundárias!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {mainQuests.map((q) => (
                      <QuestRow key={q.id} quest={q} onClaim={onClaimQuest} />
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-[#285069]">
                    Secundárias (opcionais · dinheiro rápido)
                  </h3>
                  <p className="text-xs text-[#6e5b48]">
                    Cumpra quando quiser para reforçar o caixa e pagar o aluguel com tranquilidade.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {sideQuests.map((q) => (
                    <QuestRow key={q.id} quest={q} onClaim={onClaimQuest} />
                  ))}
                </div>
              </section>
            </>
          ) : (
            <section className="space-y-3">
              <p className="text-xs text-[#6e5b48]">
                Marcos empresariais desbloqueados automaticamente com bônus em dinheiro e reputação.
              </p>
              <div className="space-y-2.5">
                {state.achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className={`rounded-xl p-4 border flex items-start justify-between gap-3 ${
                      ach.unlocked
                        ? 'bg-[#e9f2ed] border-[#2f6e52]/30'
                        : 'bg-[#f5f0e5] border-[#6e5840]/15 opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          ach.unlocked
                            ? 'bg-[#2f6e52] text-[#fbf7ef]'
                            : 'bg-[#e0d6c4] text-[#736252]'
                        }`}
                      >
                        {ach.unlocked ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-[#2b241d]">
                          {ach.title}
                        </h4>
                        <p className="text-xs text-[#5b4d3f] mt-0.5">
                          {ach.description}
                        </p>
                        {ach.unlocked && ach.unlockedDay && (
                          <span className="mt-1 block text-[11px] font-semibold text-[#2f6e52]">
                            Desbloqueada no Dia {ach.unlockedDay}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-xs font-bold text-[#2f6e52] tabular-nums">
                        +{formatCurrency(ach.rewardCash)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9e6c13] tabular-nums">
                        <Star className="w-3 h-3" />
                        <span>+{ach.rewardReputation} rep.</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
