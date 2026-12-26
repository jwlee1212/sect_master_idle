import stagesData from '../../data/stages.json';
import { lastStage } from '../../store/progression';
import { GameIcon } from './GameIcon';
import { ProgressBar } from './ProgressBar';

export interface QuestBarProps {
  maxCleared: number;
  currentStageId: number;
  onAction: () => void;
}

export function QuestBar({ maxCleared, currentStageId, onAction }: QuestBarProps) {
  const allCleared = maxCleared >= lastStage;
  const nextStage = allCleared ? stagesData[lastStage - 1] : stagesData[maxCleared];
  const curStage = stagesData[currentStageId - 1] ?? stagesData[0];

  const firstReward = nextStage.firstReward;
  const rewardText = allCleared
    ? '연무장 비교'
    : firstReward.tickets > 0
      ? `뽑기권 +${firstReward.tickets}`
      : `은자 +${firstReward.silver}`;

  return (
    <button type="button" className="gpanel gpanel--scroll quest-scroll" onClick={onAction}>
      <GameIcon name={allCleared ? 'flag' : 'scroll'} size={22} />
      <div className="quest-main">
        <div className="quest-title">
          {allCleared ? '1장 완주 · 문파 연무장에서 편성 비교' : `다음 관문 · ${nextStage.code} ${nextStage.name}`}
        </div>
        <div className="quest-meta">
          <div style={{ flex: 1, maxWidth: 112 }}>
            <ProgressBar value={maxCleared} max={lastStage} tone="stage" height={6} />
          </div>
          <span className="quest-reward-pill num">
            <GameIcon name={firstReward.tickets > 0 && !allCleared ? 'book' : 'coin'} size={12} />
            {rewardText}
          </span>
        </div>
      </div>
      <span className="quest-go num">{curStage.code} ›</span>
    </button>
  );
}
