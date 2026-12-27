import React, { useMemo, useState } from 'react';
import { DraftModal } from './components/DraftModal';
import { EndRunScreen } from './components/EndRunScreen';
import { LockerRoom } from './components/LockerRoom';
import { MatchView } from './components/MatchView';
import { TitleScreen } from './components/TitleScreen';
import type { MatchConfig } from './engine/matchEngine';
import {
  applyMatchFinished,
  completeDraftSelection,
  createNewCupRun,
  getCurrentOpponent,
  swapSquadSlots,
  type CupRunState,
} from './game/runState';
import type { ClubPreset, MatchResult, PlayerData, RelicId } from './game/types';

const STORAGE_KEY = 'pixel_eleven_championships_v1';

function loadChamps(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

export const App: React.FC = () => {
  const [run, setRun] = useState<CupRunState | null>(null);
  const [championships, setChampionships] = useState<number>(() => loadChamps());

  const handleSelectClub = (club: ClubPreset) => {
    setRun(createNewCupRun(club));
  };

  const handleQuickKickoff = (club: ClubPreset) => {
    const fresh = createNewCupRun(club);
    setRun({ ...fresh, screen: 'match' });
  };

  const matchConfig: MatchConfig | null = useMemo(() => {
    if (!run || run.screen !== 'match') return null;
    const opp = getCurrentOpponent(run.currentRound);
    return {
      homeName: run.clubName,
      awayName: opp.name,
      homeKit: run.kit,
      awayKit: opp.kit,
      homeFormation: run.formation,
      awayFormation: opp.formation,
      homeTactic: run.tactic,
      awayTactic: opp.tactic,
      homeStarters: run.starters,
      homeBench: run.bench,
      awayStarters: opp.starters,
      homeRelics: run.relics,
      stadium: opp.stadium,
      stadiumName: opp.stadiumName,
      weatherLabel: opp.weatherLabel,
      allowPenaltyShootout: true,
    };
  }, [run]);

  const handleFinishMatch = (result: MatchResult) => {
    if (!run) return;
    const next = applyMatchFinished(run, result);
    if (next.screen === 'champion') {
      const updated = championships + 1;
      setChampionships(updated);
      try {
        localStorage.setItem(STORAGE_KEY, String(updated));
      } catch {
        // ignore storage errors
      }
    }
    setRun(next);
  };

  const handleCompleteDraft = (
    pickedPlayer: PlayerData | null,
    replaceTarget: { zone: 'starter' | 'bench'; index: number } | null,
    pickedRelic: RelicId,
  ) => {
    if (!run) return;
    setRun(completeDraftSelection(run, pickedPlayer, replaceTarget, pickedRelic));
  };

  if (!run || run.screen === 'title') {
    return (
      <TitleScreen
        onSelectClub={handleSelectClub}
        onQuickKickoff={handleQuickKickoff}
        championshipsWon={championships}
      />
    );
  }

  if (run.screen === 'locker') {
    return (
      <LockerRoom
        run={run}
        onChangeFormation={(formation) => setRun({ ...run, formation })}
        onChangeTactic={(tactic) => setRun({ ...run, tactic })}
        onSwapSlot={(from, to) => setRun(swapSquadSlots(run, from, to))}
        onKickoff={() => setRun({ ...run, screen: 'match' })}
        onBackTitle={() => setRun(null)}
      />
    );
  }

  if (run.screen === 'match' && matchConfig) {
    return (
      <MatchView
        config={matchConfig}
        onFinishMatch={handleFinishMatch}
        onAbortToLocker={() => setRun({ ...run, screen: 'locker' })}
      />
    );
  }

  if (run.screen === 'draft') {
    return <DraftModal run={run} onCompleteDraft={handleCompleteDraft} />;
  }

  return (
    <EndRunScreen
      run={run}
      champion={run.screen === 'champion'}
      onRestart={() => setRun(null)}
    />
  );
};

export default App;
