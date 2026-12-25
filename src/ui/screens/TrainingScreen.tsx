import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import balance from '../../data/balance.json';
import { quoteTraining, totalTraining } from '../../store/economy';
export function TrainingScreen({
  showToast,
  showBanner
}: {
  showToast: (msg: string) => void;
  showBanner: (msg: string) => void;
}) {
  const store = useGameStore();
  return (
    <>
      {(
        [
          ['sword', 'sword', '검술', '기본 공격력'],
          ['hp', 'heart', '체력', '기본 체력'],
          ['qi', 'energy', '운기', '초당 내공 회복']
        ] as const
      ).map(([key, ico, name, stat]) => {
        const cur = store.train[key],
          bonus = Math.round(balance.training[key] * 100);
        const desc = '전원 ' + stat + ' +' + bonus + '%/단계' + (key === 'hp' ? ' (백호 강골 연동)' : '');
        const pct = cur * bonus;
        const { cap, cost, steps, nextCost } = quoteTraining(store, key, store.trainMult);
        return (
          <div key={key} className="row-item">
            <div className="row-col">
              <div className="row-title">
                <img className="ico" src={`./assets/ui/icons/${ico}.png`} alt="" />
                <span>
                  {name} Lv.{cur}
                </span>
                <span className="tag num">+{pct}%</span>
              </div>
              <div className="row-sub">{desc}</div>
            </div>
            <button
              type="button"
              className="btn gold num"
              disabled={cur >= cap || store.resources.silver < nextCost}
              onClick={() => {
                const res = store.upgradeTrain(key);
                if (res.steps > 0) {
                  soundManager.play('ui');
                  showToast(`${name} +${res.steps} (${res.cost}냥)`);
                }
              }}
            >
              {cur >= cap ? '상한' : `${steps > 1 ? steps + '회 ' : ''}${steps ? cost : nextCost}냥`}
            </button>
          </div>
        );
      })}

      <div className="row-item selected">
        <div className="row-col">
          <div className="row-title">
            <img className="ico" src="./assets/ui/icons/pill.png" alt="" />
            <span>경지 돌파 · {store.realm === 0 ? '삼류 → 이류' : '이류 달성'}</span>
          </div>
          <div className="row-sub num">
            수련 합계 {balance.training.breakthrough}단계 달성 시 상한 {balance.training.caps[1]} 해금 (
            {totalTraining(store)}/{balance.training.breakthrough})
          </div>
        </div>
        {store.realm === 0 && (
          <button
            type="button"
            className="btn"
            disabled={totalTraining(store) < balance.training.breakthrough}
            onClick={() => {
              if (store.breakthroughRealm()) {
                soundManager.play('combo');
                showBanner('경지 돌파! 삼류 → 이류 (수련 상한 20)');
              }
            }}
          >
            돌파
          </button>
        )}
      </div>
    </>
  );
}
