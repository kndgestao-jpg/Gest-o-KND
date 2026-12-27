import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import { formatCurrency } from '../game/economy';
import { getCompanyLevelTitle, getLevelProgressPercent } from '../game/quests';
import type { GameState } from '../game/types';

interface QuestTrackerProps {
  state: GameState;
  onOpenQuests: () => void;
  onClaimQuest: (questId: string) => void;
}

export const QuestTracker: React.FC<QuestTrackerProps> = ({
  state,
  onOpenQuests,
  onClaimQuest,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const mainQuests = state.quests.filter(
    (q) => q.kind === 'main' && q.levelTier === state.companyLevel && q.status !== 'claimed',
  );
  const sideQuests = state.quests
    .filter((q) => q.kind === 'side' && q.status !== 'claimed')
    .slice(0, 1);

  const visibleQuests = [...mainQuests, ...sideQuests];
  const readyCount = state.quests.filter((q) => q.status === 'ready').length;
  const levelPct = getLevelProgressPercent(state);

  return (
    <aside
      aria-label="Rastreador de missões"
      className="cozy-hud-chip rounded-xl w-64 overflow-hidden pointer-events-auto"
    >
      <div className="px-3 py-2 border-b border-[#6e5840]/12 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenQuests}
            className="flex items-center gap-1.5 text-left cursor-pointer hover:opacity-80 min-w-0"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#c48d28] shrink-0" />
            <span className="text-xs font-bold text-[#2b241d] truncate">
              Nível {state.companyLevel} · {getCompanyLevelTitle(state.companyLevel)}
            </span>
            {readyCount > 0 && (
              <span className="font-mono text-[11px] font-bold text-[#2f6e52] shrink-0">
                ({readyCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expandir missões' : 'Recolher missões'}
            className="h-6 w-6 rounded flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Overall Company Level Progress Bar */}
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-[#e4dac7] overflow-hidden">
            <div
              className="h-full bg-[#c48d28] transition-[width] duration-300"
              style={{ width: `${levelPct}%` }}
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-[#7a5410] tabular-nums">
            {levelPct}%
          </span>
        </div>
      </div>

      {!collapsed && (
        <div className="px-3 py-2.5 space-y-2.5">
          {visibleQuests.length === 0 ? (
            <p className="text-[11px] text-[#6e5b48]">
              Todas as missões deste nível concluídas!
            </p>
          ) : (
            visibleQuests.map((q) => {
              const isMain = q.kind === 'main';
              const isReady = q.status === 'ready';
              const pct = Math.min(100, Math.round((q.currentValue / Math.max(1, q.targetValue)) * 100));
              return (
                <div key={q.id} className="text-xs">
                  <div className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                        isMain
                          ? isReady
                            ? 'bg-[#c48d28] text-[#fffdf6]'
                            : 'bg-[#f0dba6] text-[#7a5410]'
                          : isReady
                            ? 'bg-[#3b6e8c] text-[#fffdf6]'
                            : 'bg-[#cfe0ea] text-[#285069]'
                      }`}
                    >
                      {isReady ? '?' : '!'}
                    </span>

                    <div className="flex-1 min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={onOpenQuests}
                        className="font-semibold text-[#2b241d] text-left leading-tight hover:underline cursor-pointer block truncate w-full"
                      >
                        {q.title}
                      </button>
                      <div className="h-1 w-full rounded-full bg-[#e4dac7] overflow-hidden">
                        <div
                          className={`h-full transition-[width] duration-200 ${
                            isMain ? 'bg-[#c48d28]' : 'bg-[#3b6e8c]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#6e5b48]">
                        <span className="font-mono tabular-nums">
                          {q.currentValue.toLocaleString('pt-BR')}/{q.targetValue.toLocaleString('pt-BR')}
                        </span>
                        {isReady ? (
                          <button
                            type="button"
                            onClick={() => onClaimQuest(q.id)}
                            className="font-bold text-[#2f6e52] underline cursor-pointer"
                          >
                            +{formatCurrency(q.rewardCash)}
                          </button>
                        ) : (
                          <span className="text-[10px]">
                            {isMain ? 'Principal' : 'Opcional'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
};
