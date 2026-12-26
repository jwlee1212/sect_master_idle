import { useMemo, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import { calcPartyPower } from '../../engine/combatPower';

import balance from '../../data/balance.json';
import { formatPower } from '../utils/format';
import { HeroPortrait } from './HeroPortrait';
import { ResourceChip } from './ResourceChip';
import { ProgressBar } from './ProgressBar';
import { GameIcon } from './GameIcon';

export interface ResourceBarProps {
  open: () => void;
  openGacha: () => void;
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
}

export function ResourceBar({ open, openGacha, reducedMotion, toggleReducedMotion }: ResourceBarProps) {
  const resources = useGameStore((s) => s.resources);
  const train = useGameStore((s) => s.train);
  const books = useGameStore((s) => s.books);
  const realm = useGameStore((s) => s.realm);
  const [muted, setMuted] = useState(soundManager.isMuted());

  const power = useMemo(() => calcPartyPower({ train, books, realm }), [train, books, realm]);
  const trainTotal = train.sword + train.hp + train.qi;
  const trainGoal = realm === 0 ? balance.training.breakthrough : balance.training.caps[1] * 3;

  return (
    <header className="top-hud">
      <button type="button" className="player-badge" onClick={open} aria-label="청운문 문파 정보 열기">
        <HeroPortrait heroId={0} frameRank={realm > 0 ? 'ur' : 'sr'} size={40} className="player-avatar" />
        <div className="player-meta">
          <div className="player-title-row">
            <span className="player-sect-name ink-stroke">청운문</span>
            <span className="realm-pill">{realm === 0 ? '삼류' : '이류'}</span>
          </div>
          <div className="player-power-row">
            <GameIcon name="sword" size={13} />
            <span className="power-val num ink-stroke">{formatPower(power)}</span>
          </div>
          <div className="player-growth-bar">
            <ProgressBar value={Math.min(trainTotal, trainGoal)} max={trainGoal} tone="xp" height={5} />
          </div>
        </div>
      </button>

      <div className="hud-right">
        <div className="res-row">
          <ResourceChip icon="coin" value={resources.silver} label="은자" />
          <ResourceChip icon="leaf" value={resources.xp} label="수련치" />
          <ResourceChip
            icon="scroll"
            value={resources.tickets}
            label="뽑기권"
            variant="ticket"
            onClick={() => {
              soundManager.play('ui');
              openGacha();
            }}
          />
        </div>
        <div className="hud-util-row">
          <button
            type="button"
            className={`hud-mini-btn ${reducedMotion ? 'on' : ''}`}
            aria-label="연출 간소화 전환"
            onClick={() => {
              soundManager.play('ui');
              toggleReducedMotion();
            }}
          >
            {reducedMotion ? '간소 ON' : '연출'}
          </button>
          <button
            type="button"
            className={`hud-mini-btn ${muted ? '' : 'on'}`}
            aria-label="음소거 전환"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              soundManager.setMuted(next);
            }}
          >
            {muted ? '음소거' : '소리'}
          </button>
        </div>
      </div>
    </header>
  );
}
