import { useCallback, useEffect, useRef, useState } from 'react';
import { BuildModal } from './components/BuildModal';
import { FinanceModal } from './components/FinanceModal';
import { Hud } from './components/Hud';
import { NotebookModal } from './components/NotebookModal';
import { QuestsModal } from './components/QuestsModal';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TeamModal } from './components/TeamModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMarkers } from './components/WorldMarkers';
import { SoundManager } from './game/audio';
import { DESK_UPGRADE_LABELS } from './game/constants';
import {
  acceptProject,
  assignProjectToEmployee,
  assignProjectToPlayer,
  buyCompleteWorkstation,
  buyDecorItem,
  buyLeadPackage,
  deliverProject,
  formatCurrency,
  hireCandidate,
  payRent,
  rejectProject,
  upgradeWorkstation,
} from './game/economy';
import { OfficeEngine } from './game/engine';
import { claimQuestReward } from './game/quests';
import {
  clearSavedGame,
  createFreshGameState,
  hasSavedGame,
  loadGameState,
  saveGameState,
} from './game/storage';
import type {
  ActiveModal,
  GamePhase,
  GameState,
  LeadPackageId,
  ToastNotice,
  WorldMarkersSnapshot,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OfficeEngine | null>(null);
  const soundRef = useRef<SoundManager>(new SoundManager());
  const toastSeqRef = useRef(1);

  const initialSave = useRef<GameState | null>(null);
  if (initialSave.current === null && typeof window !== 'undefined') {
    initialSave.current = loadGameState();
  }

  const [gameState, setGameState] = useState<GameState>(() =>
    shouldAutostart() && initialSave.current
      ? initialSave.current
      : shouldAutostart()
        ? createFreshGameState()
        : initialSave.current ?? createFreshGameState(),
  );
  const [phase, setPhase] = useState<GamePhase>(() =>
    shouldAutostart() ? 'playing' : 'title',
  );
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [muted, setMuted] = useState(false);
  const [saveExists, setSaveExists] = useState(() => hasSavedGame());
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [markers, setMarkers] = useState<WorldMarkersSnapshot>({
    starterDesk: null,
    employees: {},
    emptyStations: {},
  });

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const activeModalRef = useRef<ActiveModal>(activeModal);
  activeModalRef.current = activeModal;

  const pushToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    const id = toastSeqRef.current++;
    setToast({ ...notice, id });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === toast.id ? null : curr));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const commitState = useCallback((next: GameState, persist = true) => {
    setGameState(next);
    engineRef.current?.updateState(next);
    if (persist) {
      saveGameState(next);
      setSaveExists(true);
    }
  }, []);

  // Mount isolated Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new OfficeEngine(
      mountRef.current,
      gameState,
      phase,
      {
        onStateSync: (next) => setGameState(next),
        onOpenModal: (modal) => setActiveModal(modal),
        onPhaseChange: (nextPhase) => setPhase(nextPhase),
        onToast: (notice) => pushToast(notice),
        onMarkersUpdate: (nextMarkers) => setMarkers(nextMarkers),
      },
      soundRef.current,
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally mounted once per Three.js lifecycle guidelines
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartNew = useCallback(() => {
    clearSavedGame();
    const fresh = createFreshGameState();
    setActiveModal('none');
    engineRef.current?.resetPlayerPosition();
    commitState(fresh, true);
    engineRef.current?.setPhase('playing');
    soundRef.current.playOpenPanel();
    pushToast({
      message: 'Bem-vindo ao seu escritório! Clique no notebook para aceitar o primeiro projeto.',
      tone: 'info',
    });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [commitState, pushToast]);

  const handleContinue = useCallback(() => {
    const loaded = loadGameState() ?? createFreshGameState();
    setActiveModal('none');
    commitState(loaded, false);
    engineRef.current?.setPhase('playing');
    soundRef.current.playOpenPanel();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [commitState]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundRef.current.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleToggleClockPause = useCallback(() => {
    setGameState((prev) => {
      const next = { ...prev, clockPaused: !prev.clockPaused };
      engineRef.current?.updateState(next);
      return next;
    });
  }, []);

  const handleSetSpeed = useCallback((speed: 1 | 2 | 4) => {
    setGameState((prev) => {
      const next = { ...prev, speed, clockPaused: false };
      engineRef.current?.updateState(next);
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, P/Esc Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }

      if (phaseRef.current === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (hasSavedGame()) handleContinue();
        else handleStartNew();
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }

      if (e.key === 'Escape') {
        if (activeModalRef.current !== 'none') {
          setActiveModal('none');
          return;
        }
        if (phaseRef.current === 'playing') {
          engineRef.current?.setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPhase('playing');
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        if (phaseRef.current === 'playing') {
          setActiveModal('none');
          engineRef.current?.setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engineRef.current?.setPhase('playing');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleContinue, handleStartNew, handleToggleMute]);

  // Gameplay action handlers
  const handleAcceptProject = (projectId: string) => {
    const next = acceptProject(gameState, projectId);
    if (next === gameState) {
      soundRef.current.playWarning();
      pushToast({
        message: 'Você ainda não cumpre os requisitos deste contrato (reputação ou Sala de Reunião).',
        tone: 'warning',
      });
      return;
    }
    commitState(next);
    soundRef.current.playAcceptProject();
    pushToast({
      message: 'Contrato aceito! Clique em "Desenvolver projeto" para começar.',
      tone: 'success',
    });
  };

  const handleRejectProject = (projectId: string) => {
    const target = gameState.projects.find((p) => p.id === projectId);
    if (!target) return;
    const wasAccepted = target.status === 'accepted';
    const next = rejectProject(gameState, projectId);
    commitState(next);
    soundRef.current.playClick();
    pushToast({
      message: wasAccepted
        ? `Contrato abandonado (${target.title}). -5 pontos de reputação.`
        : `Proposta recusada (${target.title}).`,
      tone: wasAccepted ? 'warning' : 'info',
    });
  };

  const handleBuyLeadPackage = (packageId: LeadPackageId) => {
    const res = buyLeadPackage(gameState, packageId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playAcceptProject();
    pushToast({
      message: `Novo cliente encontrado: ${res.project.clientName} (${res.project.title})!`,
      tone: 'success',
    });
  };

  const handleWorkOnProject = (projectId: string) => {
    const next = assignProjectToPlayer(gameState, projectId);
    commitState(next);
    setActiveModal('none');
    engineRef.current?.sendPlayerToStarterDesk(false);
    soundRef.current.playClick();
    pushToast({
      message: 'Desenvolvendo na estação principal.',
      tone: 'info',
    });
  };

  const handleAssignEmployee = (projectId: string, employeeId: string) => {
    const next = assignProjectToEmployee(gameState, projectId, employeeId);
    commitState(next);
    soundRef.current.playAcceptProject();
    const emp = next.employees.find((e) => e.id === employeeId);
    pushToast({
      message: `Projeto delegado para ${emp?.name ?? 'programador'}.`,
      tone: 'info',
    });
  };

  const handleDeliverProject = (projectId: string) => {
    const result = deliverProject(gameState, projectId);
    if (!result) return;
    commitState(result.state);
    soundRef.current.playDeliverSuccess();
    engineRef.current?.celebrateDelivery();
    pushToast({
      message:
        result.bonusAmount > 0
          ? `Entrega antecipada! +${formatCurrency(result.payout)} (bônus +${formatCurrency(result.bonusAmount)}) e +${result.repGain} rep.`
          : `Entrega concluída! +${formatCurrency(result.payout)} e +${result.repGain} rep.`,
      tone: 'success',
    });
  };

  const handleAcceptAndAssignEmployee = (projectId: string, employeeId: string) => {
    const accepted = acceptProject(gameState, projectId);
    const assigned = assignProjectToEmployee(accepted, projectId, employeeId);
    commitState(assigned);
    soundRef.current.playAcceptProject();
    const emp = assigned.employees.find((e) => e.id === employeeId);
    pushToast({
      message: `Contrato aceito e enviado para ${emp?.name ?? 'programador'}!`,
      tone: 'success',
    });
  };

  const handleBuyCompleteStation = (workstationId?: string) => {
    const res = buyCompleteWorkstation(gameState, workstationId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playBuild();
    pushToast({
      message: `${res.workstationLabel} pronta! Agora você já pode contratar um programador.`,
      tone: 'success',
    });
  };

  const handleUpgradeDesk = (workstationId: string) => {
    const res = upgradeWorkstation(gameState, workstationId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playLevelUp();
    pushToast({
      message: `${res.label} melhorada para ${DESK_UPGRADE_LABELS[res.newLevel]}!`,
      tone: 'success',
    });
  };

  const handleBuyDecor = (decorId: string) => {
    const res = buyDecorItem(gameState, decorId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playBuild();
    if (decorId === 'decor-meeting') {
      pushToast({
        message: 'Sala de Reunião instalada! Contratos grandes desbloqueados (+8 rep.).',
        tone: 'success',
      });
    } else if (res.repBonus > 0) {
      pushToast({
        message: `Melhoria instalada no escritório! (+${res.repBonus} reputação)`,
        tone: 'success',
      });
    } else {
      pushToast({ message: 'Item instalado no escritório!', tone: 'success' });
    }
  };

  const handleHire = (candidateId: string) => {
    const res = hireCandidate(gameState, candidateId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playHire();
    pushToast({
      message: `${res.employee.name} entrou para a equipe e já está na estação!`,
      tone: 'success',
    });
  };

  const handlePayRent = () => {
    const res = payRent(gameState);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    soundRef.current.playDeliverSuccess();
    pushToast({
      message: res.resumed
        ? `Aluguel pago (${formatCurrency(res.amountPaid)})! Operação retomada.`
        : `Aluguel pago (${formatCurrency(res.amountPaid)}). Próximo vencimento: Dia ${res.state.rentDueDay}.`,
      tone: 'success',
    });
  };

  const handleClaimQuest = (questId: string) => {
    const res = claimQuestReward(gameState, questId);
    if (!res.ok) {
      soundRef.current.playWarning();
      pushToast({ message: res.reason, tone: 'warning' });
      return;
    }
    commitState(res.state);
    if (res.leveledUp) {
      soundRef.current.playLevelUp();
      engineRef.current?.celebrateLevelUp();
      pushToast({
        message: `Nível ${res.newLevel} alcançado! Recompensa +${formatCurrency(res.rewardCash)} e novas missões liberadas.`,
        tone: 'success',
      });
    } else {
      soundRef.current.playQuestComplete();
      pushToast({
        message: `Missão concluída: "${res.questTitle}" (+${formatCurrency(res.rewardCash)})!`,
        tone: 'success',
      });
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#dbe9dc]">
      {/* Isolated WebGL canvas container (outside React HUD state churn) */}
      <div ref={mountRef} className="w-full h-full" />

      {phase === 'title' && (
        <TitleScreen
          hasSave={saveExists}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {phase === 'playing' && (
        <>
          {activeModal === 'none' && (
            <WorldMarkers
              state={gameState}
              markers={markers}
              onDeliverProject={handleDeliverProject}
              onOpenNotebook={() => {
                soundRef.current.playOpenPanel();
                setActiveModal('notebook');
              }}
              onOpenTeam={() => {
                soundRef.current.playOpenPanel();
                setActiveModal('team');
              }}
              onOpenBuild={() => {
                soundRef.current.playOpenPanel();
                setActiveModal('build');
              }}
              onAssignEmployee={handleAssignEmployee}
              onAcceptAndAssignEmployee={handleAcceptAndAssignEmployee}
              onUpgradeDesk={handleUpgradeDesk}
            />
          )}

          <Hud
            state={gameState}
            activeModal={activeModal}
            muted={muted}
            onOpenModal={(m) => {
              if (m !== 'none') soundRef.current.playOpenPanel();
              setActiveModal(m);
            }}
            onToggleClockPause={handleToggleClockPause}
            onSetSpeed={handleSetSpeed}
            onToggleMute={handleToggleMute}
            onOpenSystemPause={() => {
              setActiveModal('none');
              engineRef.current?.setPhase('paused');
            }}
            onPayRent={handlePayRent}
            onClaimQuest={handleClaimQuest}
          />

          {activeModal === 'notebook' && (
            <NotebookModal
              state={gameState}
              onClose={() => setActiveModal('none')}
              onAcceptProject={handleAcceptProject}
              onRejectProject={handleRejectProject}
              onBuyLeadPackage={handleBuyLeadPackage}
              onWorkOnProject={handleWorkOnProject}
              onAssignEmployee={handleAssignEmployee}
              onDeliverProject={handleDeliverProject}
            />
          )}

          {activeModal === 'quests' && (
            <QuestsModal
              state={gameState}
              onClose={() => setActiveModal('none')}
              onClaimQuest={handleClaimQuest}
            />
          )}

          {activeModal === 'team' && (
            <TeamModal
              state={gameState}
              onClose={() => setActiveModal('none')}
              onHire={handleHire}
              onAssignEmployee={handleAssignEmployee}
              onBuyCompleteStation={handleBuyCompleteStation}
              onUpgradeDesk={handleUpgradeDesk}
            />
          )}

          {activeModal === 'build' && (
            <BuildModal
              state={gameState}
              onClose={() => setActiveModal('none')}
              onBuyCompleteStation={handleBuyCompleteStation}
              onUpgradeDesk={handleUpgradeDesk}
              onBuyDecor={handleBuyDecor}
            />
          )}

          {activeModal === 'finance' && (
            <FinanceModal
              state={gameState}
              onClose={() => setActiveModal('none')}
              onPayRent={handlePayRent}
              onResetGame={handleStartNew}
            />
          )}
        </>
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={handleStartNew}
          onBackToTitle={() => {
            setActiveModal('none');
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {phase === 'gameover' && (
        <GameOverModal state={gameState} onRestart={handleStartNew} />
      )}

      {/* Subtle transient feedback toast */}
      {toast && phase === 'playing' && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 cozy-hud-chip rounded-xl px-4 py-2 text-xs font-semibold max-w-md text-center ${
            toast.tone === 'success'
              ? 'text-[#245740]'
              : toast.tone === 'warning'
                ? 'text-[#a63d34]'
                : 'text-[#2b241d]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
