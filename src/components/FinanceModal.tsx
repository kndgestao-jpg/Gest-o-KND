import React from 'react';
import { CalendarClock, RotateCcw, Star, Wallet, X } from 'lucide-react';
import {
  formatCurrency,
  getDailyMaintenance,
  getDailySalaries,
  getDaysUntilRentDue,
  getTotalRentDue,
} from '../game/economy';
import { getProductivityMultiplier } from '../game/projects';
import { getCompanyLevelTitle } from '../game/quests';
import type { GameState } from '../game/types';

interface FinanceModalProps {
  state: GameState;
  onClose: () => void;
  onPayRent: () => void;
  onResetGame: () => void;
}

export const FinanceModal: React.FC<FinanceModalProps> = ({
  state,
  onClose,
  onPayRent,
  onResetGame,
}) => {
  const dailySalaries = getDailySalaries(state);
  const dailyMaintenance = getDailyMaintenance(state);
  const totalRentDue = getTotalRentDue(state);
  const daysLeft = getDaysUntilRentDue(state);
  const canAffordRent = state.cash >= totalRentDue;
  const prodPct = Math.round((getProductivityMultiplier(state) - 1) * 100);

  const overdueHeadline = () => {
    if (state.operationSuspended) {
      return `Aluguel atrasado (${state.rentOverdueDays} ${state.rentOverdueDays === 1 ? 'dia' : 'dias'}) — operação suspensa`;
    }
    if (state.rentOverdueDays === 1) {
      return 'Aluguel atrasado (1 dia) — advertência financeira';
    }
    if (state.rentOverdueDays >= 2) {
      return `Aluguel atrasado (${state.rentOverdueDays} dias) — queda de reputação`;
    }
    if (daysLeft === 0) {
      return 'Aluguel vence hoje!';
    }
    return `Próximo aluguel: Dia ${state.rentDueDay} (em ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'})`;
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center p-4 pb-20">
      <div
        role="dialog"
        aria-modal="false"
        aria-label="Finanças da Empresa"
        className="cozy-panel pointer-events-auto w-full max-w-2xl max-h-[76vh] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#6e5840]/15">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#2f6e52]" />
            <div>
              <h2
                className="text-xl font-bold text-[#2b241d] leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Financeiro
              </h2>
              <p className="text-xs text-[#6e5b48]">
                Nível {state.companyLevel} · {getCompanyLevelTitle(state.companyLevel)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar finanças"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5b4d3f] hover:bg-[#eee4d1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto cozy-scroll space-y-5">
          {/* Rent Due Card */}
          <div
            className={`rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              daysLeft < 0
                ? 'bg-[#f9ebe8] border-[#a63d34]/35'
                : daysLeft <= 2
                  ? 'bg-[#fcf3e0] border-[#c48d28]/35'
                  : 'bg-[#f7f2e7] border-[#6e5840]/15'
            }`}
          >
            <div className="flex items-start gap-3">
              <CalendarClock
                className={`w-5 h-5 mt-0.5 shrink-0 ${
                  daysLeft < 0
                    ? 'text-[#a63d34]'
                    : daysLeft <= 2
                      ? 'text-[#b56a12]'
                      : 'text-[#2f6e52]'
                }`}
              />
              <div>
                <span className="text-sm font-bold text-[#2b241d] block">
                  {overdueHeadline()}
                </span>
                <span className="text-xs text-[#5b4d3f]">
                  Valor base: {formatCurrency(state.rentAmount)}
                  {state.rentLateFee > 0 && ` + multa ${formatCurrency(state.rentLateFee)}`}
                  {daysLeft < 0 && !state.operationSuspended && ' · Suspensão no 3º dia de atraso'}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!canAffordRent}
              onClick={onPayRent}
              className="cozy-btn-primary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Pagar {formatCurrency(totalRentDue)}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Saldo atual
              </span>
              <span
                className={`mt-1 block text-lg font-bold tabular-nums ${
                  state.cash < 0 ? 'text-[#a63d34]' : 'text-[#2b241d]'
                }`}
              >
                {formatCurrency(state.cash)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Receitas
              </span>
              <span className="mt-1 block text-lg font-bold text-[#2f6e52] tabular-nums">
                {formatCurrency(state.totalRevenue)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Despesas
              </span>
              <span className="mt-1 block text-lg font-bold text-[#a63d34] tabular-nums">
                {formatCurrency(state.totalExpenses)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Salários/dia
              </span>
              <span className="mt-1 block text-lg font-bold text-[#2b241d] tabular-nums">
                {formatCurrency(dailySalaries)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Manutenção/dia
              </span>
              <span className="mt-1 block text-lg font-bold text-[#2b241d] tabular-nums">
                {formatCurrency(dailyMaintenance)}
              </span>
            </div>
            <div className="rounded-xl bg-[#f7f2e7] border border-[#6e5840]/15 p-3.5">
              <span className="block text-[11px] font-semibold text-[#6e5b48]">
                Reputação
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-lg font-bold text-[#9e6c13] tabular-nums">
                <Star className="w-4 h-4 fill-[#d69f34] text-[#b57a14]" />
                <span>{Math.round(state.reputation)}/100</span>
              </span>
            </div>
          </div>

          <p className="text-xs text-[#6e5b48]">
            Bônus de produtividade: {prodPct >= 0 ? `+${prodPct}%` : `${prodPct}%`} · Entregas:{' '}
            {state.projectsDelivered} · Aluguéis pagos: {state.rentPaymentsCount} · Dias positivos:{' '}
            {state.profitableDays}
          </p>

          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#4a3e33]">
              Movimentações recentes
            </h3>
            <div className="divide-y divide-[#6e5840]/12 border-t border-b border-[#6e5840]/12">
              {state.ledger.slice(0, 14).map((entry) => (
                <div
                  key={entry.id}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <span className="text-[#2b241d] font-medium block truncate">
                      {entry.description}
                    </span>
                    <span className="text-[11px] text-[#6e5b48]">
                      Dia {entry.day}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      entry.type === 'receita' ? 'text-[#2f6e52]' : 'text-[#a63d34]'
                    }`}
                  >
                    {entry.type === 'receita' ? '+' : '-'}
                    {formatCurrency(entry.amount)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onResetGame}
              className="cozy-btn-secondary rounded-lg px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar empresa do zero</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
