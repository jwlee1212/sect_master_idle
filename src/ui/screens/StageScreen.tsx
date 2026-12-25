import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import stagesData from '../../data/stages.json';
import { canEnter } from '../../store/progression';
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
      {stagesData.map((s) => (
        <button
          key={s.id}
          disabled={!canEnter(store.stage, s.id)}
          type="button"
          className={`stage-card ${s.id === engine.stageId ? 'cur' : ''}`}
          onClick={() => {
            soundManager.play('ui');

            if (!store.setCurrentStage(s.id)) return;
            engine.startStage(s.id, false);
            close();
            showToast(`${s.code} ${s.name} 진입!`);
          }}
        >
          <b>
            {s.code} {s.name} {!canEnter(store.stage, s.id) ? '· 잠김' : store.stage.cleared.includes(s.id) ? '✓' : ''}
            {s.timeLimit > 0 ? ' (보스)' : ''}
          </b>
          <small className="num">
            순찰 {s.silverPerHour}냥/h · 수련치 {s.xpPerHour}/h
          </small>
        </button>
      ))}
    </div>
  );
}
