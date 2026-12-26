import { useMemo, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import balance from '../../data/balance.json';
import { quoteTraining, totalTraining } from '../../store/economy';
import { calcPartyPower, calcTrainingPowerDelta } from '../../engine/combatPower';
import { formatPower } from '../utils/format';
import { GameButton } from '../components/GameButton';
import { GameIcon } from '../components/GameIcon';
import { ProgressBar } from '../components/ProgressBar';

export interface TrainingScreenProps {
  showToast: (msg: string) => void;
  showBanner: (msg: string) => void;
  onBreakthrough?: (beforePower: number) => void;
}

export function TrainingScreen({ showToast, showBanner, onBreakthrough }: TrainingScreenProps) {
  const store = useGameStore();
  const [recentGain, setRecentGain] = useState<{ key: string; text: string; seq: number } | null>(null);

  const power = useMemo(
    () => calcPartyPower({ train: store.train, books: store.books, realm: store.realm }),
    [store.train, store.books, store.realm]
  );
  const trainSum = totalTraining(store);
  const canBreak = store.realm === 0 && trainSum >= balance.training.breakthrough;

  return (
    <>
      <div className="train-hero-banner">
        <div>
          <div style={{ fontSize: 11, color: '#a8d5c9', fontWeight: 700 }}>
            현재 경지 · {store.realm === 0 ? '삼류 문파' : '이류 문파'}
          </div>
          <div className="train-power-num num ink-stroke">전투력 {formatPower(power)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11, color: '#ffe896', fontWeight: 700 }}>보유 은자</div>
          <div className="num" style={{ fontSize: 16, fontWeight: 700 }}>
            {store.resources.silver.toLocaleString()}냥
          </div>
        </div>
      </div>

      {(
        [
          ['sword', 'sword', '검술 수련', '전원 공격력'],
          ['hp', 'heart', '체력 단련', '전원 최대 체력'],
          ['qi', 'energy', '운기 조식', '내공 회복 속도']
        ] as const
      ).map(([key, ico, name, stat]) => {
        const cur = store.train[key];
        const bonus = Math.round(balance.training[key] * 100);
        const curPct = cur * bonus;
        const { cap, cost, steps, nextCost } = quoteTraining(store, key, store.trainMult);
        const previewSteps = steps > 0 ? steps : cur < cap ? 1 : 0;
        const nextPct = (cur + previewSteps) * bonus;
        const powerDelta = calcTrainingPowerDelta(
          { train: store.train, books: store.books, realm: store.realm },
          key,
          previewSteps
        );
        const canAfford = cur < cap && store.resources.silver >= nextCost;

        return (
          <div key={key} className="scard train-card">
            <div className="train-ico-box">
              <GameIcon name={ico} size={28} />
            </div>
            <div className="scard-col">
              <div className="scard-title">
                <span>{name}</span>
                <span className="tag num">
                  Lv.{cur}/{cap}
                </span>
              </div>
              <div className="train-delta-row num">
                <span>
                  {stat} +{curPct}%
                </span>
                {cur < cap && (
                  <>
                    <span className="stat-up">→ +{nextPct}%</span>
                    {powerDelta > 0 && <span className="power-up">(+{formatPower(powerDelta)})</span>}
                  </>
                )}
              </div>
              <ProgressBar value={cur} max={cap} tone="xp" height={5} />
            </div>
            <GameButton
              variant="gold"
              size="sm"
              recommended={canAfford}
              disabled={!canAfford}
              className="num"
              onClick={() => {
                const res = store.upgradeTrain(key);
                if (res.steps > 0) {
                  soundManager.play('ui');
                  setRecentGain({ key, text: `+${res.steps} Lv`, seq: Date.now() });
                  showToast(`${name} +${res.steps} (${res.cost}냥)`);
                }
              }}
            >
              {cur >= cap ? '상한' : `${steps > 1 ? `+${steps} ` : ''}${steps ? cost : nextCost}냥`}
            </GameButton>

            {recentGain && recentGain.key === key && (
              <span key={recentGain.seq} className="float-gain">
                {recentGain.text}
              </span>
            )}
          </div>
        );
      })}

      <div className="scard scard--accent">
        <div className="train-ico-box">
          <GameIcon name="pill" size={28} />
        </div>
        <div className="scard-col">
          <div className="scard-title">
            <span>경지 돌파</span>
            <span className="tag tag-gold">{store.realm === 0 ? '삼류 → 이류' : '이류 달성'}</span>
          </div>
          <div className="scard-sub num">
            수련 합계 {balance.training.breakthrough}단계 달성 시 상한 {balance.training.caps[1]} 해금 ({trainSum}/
            {balance.training.breakthrough})
          </div>
          <ProgressBar value={trainSum} max={balance.training.breakthrough} tone="stage" height={6} />
        </div>
        {store.realm === 0 && (
          <GameButton
            variant="vermilion"
            size="sm"
            recommended={canBreak}
            notify={canBreak}
            disabled={!canBreak}
            onClick={() => {
              const beforePower = power;
              if (store.breakthroughRealm()) {
                soundManager.play('combo');
                showBanner('경지 돌파! 삼류 → 이류 (수련 상한 20)');
                onBreakthrough?.(beforePower);
              }
            }}
          >
            돌파
          </GameButton>
        )}
      </div>
    </>
  );
}
