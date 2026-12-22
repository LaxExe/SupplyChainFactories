'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useGameRoom } from '@/hooks/useGameRoom';
import { LobbyScreen } from '@/components/LobbyScreen';
import { CrateSelectScreen } from '@/components/CrateSelectScreen';
import type { GameTab } from '@/components/GameHeader';
import { COMPANIES, GAME_CONSTANTS } from '@/engine';
import { GameDock } from '@/components/GameDock';
import { FactoryTab } from '@/components/FactoryTab';
import { PublicTab } from '@/components/PublicTab';
import { MarketTab } from '@/components/MarketTab';
import { ContractsTab } from '@/components/ContractsTab';
import { RevealScreen } from '@/components/RevealScreen';
import { GameOverScreen } from '@/components/GameOverScreen';
import { SceneBackdrop } from '@/components/SceneBackdrop';

export default function HomePage() {
  const {
    view,
    mode,
    error,
    busy,
    theme,
    toggleTheme,
    clearError,
    createRoom,
    joinRoom,
    sendAction,
    leaveRoom,
  } = useGameRoom();

  const [tab, setTab] = useState<GameTab>('public');
  const [showReveal, setShowReveal] = useState(false);
  const lastSeenRevealRoundRef = useRef<number>(0);

  // Auto-open RevealScreen when a new round finishes
  useEffect(() => {
    const revRound = view?.room.lastReveal?.round ?? 0;
    if (revRound > lastSeenRevealRoundRef.current && view?.room.phase === 'night') {
      lastSeenRevealRoundRef.current = revRound;
      setShowReveal(true);
    }
  }, [view?.room.lastReveal?.round, view?.room.phase]);

  // Per-game UI state must not carry over into the next game
  const activeRoomId = view?.room.roomId ?? null;
  useEffect(() => {
    if (activeRoomId) return;
    lastSeenRevealRoundRef.current = 0;
    setShowReveal(false);
    setTab('public');
  }, [activeRoomId]);

  const confirmLeaveGame = () => {
    if (
      window.confirm(
        "Leave this game? You can't rejoin. Your contracts will end and the others will keep playing."
      )
    ) {
      void leaveRoom();
    }
  };

  if (!view || view.room.phase === 'lobby') {
    return (
      <div className="relative min-h-screen">
        <SceneBackdrop scene="factory" />
        <div className="relative z-10 pb-32">
          <LobbyScreen
            view={view}
            mode={mode}
            busy={busy}
            error={error}
            theme={theme}
            onToggleTheme={toggleTheme}
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
            onAddBot={async () => {
              await sendAction({ type: 'addBot' });
            }}
            onRemoveBot={async (targetUid) => {
              await sendAction({ type: 'removeBot', targetUid });
            }}
            onStartGame={async () => {
              await sendAction({ type: 'startGame' });
            }}
            onLeaveRoom={leaveRoom}
          />
        </div>
      </div>
    );
  }

  if (view.room.phase === 'crate') {
    return (
      <div className="relative min-h-screen">
        <SceneBackdrop scene="factory" />
        <div className="relative z-10 pb-44">
          <CrateSelectScreen
            view={view}
            busy={busy}
            error={error}
            theme={theme}
            onToggleTheme={toggleTheme}
            onChooseCrate={async (choice) => {
              await sendAction({ type: 'chooseCrate', choice });
            }}
            onLeaveGame={confirmLeaveGame}
          />
        </div>
      </div>
    );
  }

  if (view.room.phase === 'finished') {
    if (showReveal && view.room.lastReveal) {
      return (
        <div className="relative min-h-screen">
          <SceneBackdrop scene="public" />
          <div className="relative z-10 pb-44">
            <RevealScreen view={view} onClose={() => setShowReveal(false)} />
          </div>
        </div>
      );
    }
    return (
      <div className="relative min-h-screen">
        <SceneBackdrop scene="public" />
        <div className="relative z-10 pb-44">
          <GameOverScreen
            view={view}
            onBackToLobby={leaveRoom}
            onViewFinalReveal={() => setShowReveal(true)}
          />
        </div>
      </div>
    );
  }

  if (showReveal && view.room.lastReveal) {
    return (
      <div className="relative min-h-screen">
        <SceneBackdrop scene="public" />
        <div className="relative z-10 pb-44">
          <RevealScreen view={view} onClose={() => setShowReveal(false)} />
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-56">
      <SceneBackdrop scene={tab} />
      <div className="relative z-10">
        <main className="max-w-7xl mx-auto px-4 pt-6 flex flex-col gap-4">
          {/* Top editorial page title */}
          <header className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b" style={{ borderColor: 'var(--rule)' }}>
            <div className="flex items-center gap-3">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight capitalize leading-none">
                {tab}
              </h1>
              {tab === 'factory' && view.me.company && (
                <span className="scf-badge scf-badge-machine">
                  {COMPANIES[view.me.company].name}
                </span>
              )}
            </div>
            {tab === 'public' && (
              <span className="scf-badge scf-badge-event font-display">
                Day {view.room.round} of {GAME_CONSTANTS.ROUNDS}
              </span>
            )}
          </header>

          {error && (
            <div className="scf-panel p-3 border-dashed flex items-center justify-between gap-3 text-[14px] font-medium">
              <span>{error}</span>
              <button type="button" className="scf-btn scf-btn-sm" onClick={clearError}>
                Dismiss
              </button>
            </div>
          )}

          {view.me.finalized && (
            <div className="scf-panel p-3 text-[14px] font-medium">
              Finalized for Night {view.room.round}.
            </div>
          )}

          {tab === 'factory' && (
            <FactoryTab view={view} busy={busy} onAction={sendAction} />
          )}
          {tab === 'public' && (
            <PublicTab
              view={view}
              busy={busy}
              onAction={sendAction}
              onOpenContracts={() => {
                clearError();
                setTab('contracts');
              }}
            />
          )}
          {tab === 'market' && (
            <MarketTab view={view} busy={busy} onAction={sendAction} />
          )}
          {tab === 'contracts' && (
            <ContractsTab view={view} busy={busy} onAction={sendAction} />
          )}
        </main>
      </div>

      <GameDock
        view={view}
        tab={tab}
        onChangeTab={(next) => {
          clearError();
          setTab(next);
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        busy={busy}
        onToggleFinalize={async () => {
          await sendAction({
            type: view.me.finalized ? 'unfinalize' : 'finalize',
          });
        }}
        onOpenReveal={() => setShowReveal(true)}
        onLeaveGame={confirmLeaveGame}
      />
    </div>
  );
}
