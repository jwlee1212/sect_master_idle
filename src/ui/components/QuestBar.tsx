import { useGameStore } from '../../store/gameStore';
import { questList } from '../../store/quests';
import { GameIcon } from './GameIcon';
import { ProgressBar } from './ProgressBar';

export function QuestBar({ onAction }: { onAction: () => void }) {
  const state = useGameStore();
  const quests = questList(state);
  const ready = quests.filter((q) => q.done && !q.claimed);
  const next = quests.find((q) => !q.done);
  const done = quests.filter((q) => q.done).length;
  return (
    <button type="button" className="gpanel gpanel--scroll quest-scroll" onClick={onAction}>
      <GameIcon name={ready.length ? 'gift' : 'scroll'} size={22} />
      <div className="quest-main">
        <div className="quest-title">{next ? '성장 과제 · ' + next.title : '청운문 첫걸음 완수!'}</div>
        <div className="quest-meta">
          <div style={{ flex: 1, maxWidth: 112 }}>
            <ProgressBar value={done} max={quests.length} tone="stage" height={6} />
          </div>
          <span className="quest-reward-pill num">
            {done} / {quests.length} 달성
          </span>
        </div>
      </div>
      <span className="quest-go">{ready.length ? '보상 ' + ready.length + '건' : '과제 보기'} ›</span>
    </button>
  );
}
