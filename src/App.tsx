import React, { useMemo, useState } from 'react';
import { DraftModal } from './components/DraftModal';
import { EndRunScreen } from './components/EndRunScreen';
import { LockerRoom } from './components/LockerRoom';
import { MatchView } from './components/MatchView';
import { TitleScreen } from './components/TitleScreen';
import { CareerView } from './components/CareerView';
import type { MatchConfig } from './engine/matchEngine';
import { CAREER_KEY, clubFor, newCareer, readSave, type Career } from './game/career';
import { CHAPTERS } from './game/tour';
import { CUP_OPPONENTS } from './game/data/roster';
import {
  applyMatchFinished,
  completeDraftSelection,
  createNewCupRun,
  getCurrentOpponent,
  swapSquadSlots,
  type CupRunState,
} from './game/runState';
import type { ClubPreset, MatchResult, OpponentClub } from './game/types';

const STORAGE_KEY = 'street_hoops_3v3_championships_v1';
function loadChamps(): number {
  try {
    return Number(localStorage.getItem(STORAGE_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

export const App: React.FC = () => {
  const [cup, setCup] = useState<CupRunState | null>(null);
  const [quick, setQuick] = useState<MatchConfig | null>(null);
  const [championships, setChampionships] = useState(loadChamps);
  const [save, setSave] = useState(readSave);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  const saveCareer = (current: Career, checkpointOnly = false) => {
    const titles = (save?.titles ?? 0) + Number(!!current.champion && !save?.current.champion);
    const data = { titles, current };
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify(data));
      setFailed(false);
    } catch {
      setFailed(true);
    }
    if (!checkpointOnly) setSave(data);
  };

  const quickMatch = (team: ClubPreset, opp: OpponentClub, court: OpponentClub) => {
    setQuick({
      homeName: team.name,
      homeKit: team.kit,
      homeStarters: team.starters,
      homeBench: team.bench,
      awayName: opp.name,
      awayKit: opp.kit,
      awayStarters: opp.starters,
      homeRelics: [],
      court: court.court,
      courtName: court.courtName,
      weatherLabel: court.weatherLabel,
    });
  };

  const cupConfig = useMemo<MatchConfig | null>(() => {
    if (cup?.screen !== 'match') return null;
    const opp = getCurrentOpponent(cup.currentRound);
    return {
      homeName: cup.clubName,
      homeKit: cup.kit,
      homeStarters: cup.starters,
      homeBench: cup.bench,
      awayName: opp.name,
      awayKit: opp.kit,
      awayStarters: opp.starters,
      homeRelics: cup.relics,
      court: opp.court,
      courtName: opp.courtName,
      weatherLabel: opp.weatherLabel,
      rotation: cup.rotation,
    };
  }, [cup]);

  if (active && save) {
    return <CareerView c={save.current} onChange={saveCareer} onExit={() => setActive(false)} failed={failed} />;
  }
  if (quick) {
    return (
      <MatchView
        config={quick}
        finishLabel="回到首頁"
        onAbortToLocker={() => setQuick(null)}
        onFinishMatch={() => setQuick(null)}
      />
    );
  }
  if (!cup || cup.screen === 'title') {
    const c = save?.current;
    return (
      <TitleScreen
        onSelectClub={(cl) => setCup(createNewCupRun(cl))}
        onQuickKickoff={quickMatch}
        championshipsWon={championships}
        careerTitles={save?.titles ?? 0}
        onStartCareer={(club) => {
          saveCareer(newCareer(club, undefined, save?.titles));
          setActive(true);
        }}
        onContinue={() => setActive(true)}
        saved={
          c
            ? {
                club: clubFor(c).name,
                chapter: CHAPTERS[c.chapter].name,
                games: c.log.length,
                ended: c.phase === 'end',
              }
            : undefined
        }
      />
    );
  }
  if (cup.screen === 'locker') {
    return (
      <LockerRoom
        run={cup}
        onRotation={(rotation) => setCup({ ...cup, rotation })}
        onSwapSlot={(from, to) => setCup({ ...swapSquadSlots(cup, from, to), rotation: undefined })}
        onKickoff={() => setCup({ ...cup, screen: 'match' })}
        onBackTitle={() => setCup(null)}
      />
    );
  }
  if (cupConfig) {
    const finish = (result: MatchResult) => {
      const next = applyMatchFinished(cup, result);
      if (next.screen === 'champion') {
        const wins = championships + 1;
        setChampionships(wins);
        try {
          localStorage.setItem(STORAGE_KEY, String(wins));
        } catch {
          /* Session count remains visible. */
        }
      }
      setCup(next);
    };
    return (
      <MatchView
        config={cupConfig}
        onFinishMatch={finish}
        finishLabel={cup.currentRound === CUP_OPPONENTS.length ? '查看本屆戰績' : '查看賽後結果'}
        onAbortToLocker={() => setCup({ ...cup, screen: 'locker' })}
      />
    );
  }
  if (cup.screen === 'draft') {
    return (
      <DraftModal
        run={cup}
        onCompleteDraft={(p, to, r) => setCup({ ...completeDraftSelection(cup, p, to, r), rotation: undefined })}
      />
    );
  }
  return <EndRunScreen run={cup} champion={cup.screen === 'champion'} onRestart={() => setCup(null)} />;
};
export default App;
