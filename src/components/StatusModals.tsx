import React from 'react';
import { formatCurrency } from '../game/economy';
import type { GameState } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onBackToTitle,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#2b241d]/35">
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Jogo Pausado"
      className="cozy-panel w-full max-w-sm rounded-2xl p-6 text-center space-y-5"
    >
      <h2
        className="text-2xl font-bold text-[#2b241d]"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        Pausa
      </h2>
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="cozy-btn-primary rounded-lg py-2.5 text-sm font-semibold cursor-pointer"
        >
          Continuar
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="cozy-btn-secondary rounded-lg py-2.5 text-sm font-medium cursor-pointer"
        >
          Reiniciar empresa
        </button>
        <button
          type="button"
          onClick={onBackToTitle}
          className="cozy-btn-secondary rounded-lg py-2.5 text-sm font-medium cursor-pointer"
        >
          Voltar ao início
        </button>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  state: GameState;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  onRestart,
}) => {
  const isEviction = state.gameOverReason === 'eviction';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#2b241d]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fim de Jogo"
        className="cozy-panel w-full max-w-md rounded-2xl p-7 text-center space-y-5"
      >
        <div>
          <h2
            className="text-2xl font-bold text-[#a63d34]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isEviction ? 'Escritório fechado por atraso' : 'Falência da empresa'}
          </h2>
          <p className="mt-2 text-sm text-[#5b4d3f]">
            {isEviction
              ? 'O aluguel permaneceu em atraso por dias seguidos e o contrato do imóvel foi encerrado. Planeje melhor o caixa antes de contratar ou comprar equipamentos!'
              : 'O caixa ficou negativo por dias seguidos e não foi possível manter a operação aberta.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3">
            <span className="block text-[10px] font-semibold text-[#6e5b48]">
              NÍVEL
            </span>
            <span className="text-lg font-bold tabular-nums text-[#2b241d]">
              {state.companyLevel}
            </span>
          </div>
          <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3">
            <span className="block text-[10px] font-semibold text-[#6e5b48]">
              ENTREGAS
            </span>
            <span className="text-lg font-bold tabular-nums text-[#2b241d]">
              {state.projectsDelivered}
            </span>
          </div>
          <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3">
            <span className="block text-[10px] font-semibold text-[#6e5b48]">
              RECEITA
            </span>
            <span className="text-base font-bold tabular-nums text-[#2f6e52]">
              {formatCurrency(state.totalRevenue)}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onRestart}
          className="cozy-btn-primary w-full rounded-lg py-2.5 text-sm font-semibold cursor-pointer"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
};
