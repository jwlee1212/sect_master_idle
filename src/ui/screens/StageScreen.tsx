import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import stagesData from '../../data/stages.json';
import { canEnter } from '../../store/progression';
import { RewardItem } from '../components/RewardItem';

export function StageScreen({
  engine,
  close,
  showToast
}: {
  engine: BattleEngine;
  close: () => void;
  showToast: (msg: string) => void;
}) {
  const store = useGameStore();
  return (
    <div className="stage-grid">
      {stagesData.map((s) => {
        const unlocked = canEnter(store.stage, s.id);
        const cleared = store.stage.cleared.includes(s.id);
        const isBoss = s.timeLimit > 0;
        return (
          <button
            key={s.id}
            disabled={!unlocked}
            type="button"
            className={`stage-card ${s.id === engine.stageId ? 'cur' : ''} ${isBoss ? 'boss' : ''}`.trim()}
            onClick={() => {
              soundManager.play('ui');
              if (!store.setCurrentStage(s.id)) return;
              engine.startStage(s.id, false);
              close();
              showToast(`${s.code} ${s.name} 진입!`);
            }}
          >
            <div className="stage-card-top">
              <span>
                {s.code} {s.name}
              </span>
              {!unlocked ? (
                <span className="tag tag-n">잠김</span>
              ) : isBoss ? (
                <span className="tag tag-combo">{cleared ? '보스 ✓' : '보스'}</span>
              ) : cleared ? (
                <span className="tag tag-r">돌파 ✓</span>
              ) : (
                <span className="tag tag-gold">도전</span>
              )}
            </div>

            {!cleared && unlocked && (
              <div className="stage-card-rewards">
                <span>최초:</span>
                <RewardItem icon="coin" amount={s.firstReward.silver} suffix="냥" />
                <RewardItem icon="nav/xp" amount={s.firstReward.xp} />
                <RewardItem icon="scroll" amount={s.firstReward.tickets} suffix="장" />
              </div>
            )}

            <div className="stage-card-rewards num">
              <span>
                순찰 {s.silverPerHour}냥/h · 수련치 {s.xpPerHour}/h
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
