import { comboTotal } from '../../engine/combos';
import heroes from '../../data/heroes.json';
import balance from '../../data/balance.json';
import { useGameStore } from '../../store/gameStore';
import { patrolRate } from '../../services/offlineService';
import type { BattleEngine } from '../../engine/battleEngine';
import type { BattleReport } from '../../engine/practice';
import type { Defeat, TabKey } from '../App';
import { GameButton } from '../components/GameButton';
import { HeroPortrait } from '../components/HeroPortrait';
import { ProgressBar } from '../components/ProgressBar';

export function ResultRow({ result: r, label }: { result: BattleReport; label: string }) {
  return (
    <div className="scard">
      <div className="scard-col">
        <div className="scard-title">
          <span>
            {label} · 1-{r.stage}
          </span>
          <span className={`tag ${r.outcome === '승리' ? 'tag-r' : 'tag-combo'}`}>{r.outcome}</span>
          <span className="num" style={{ fontSize: 12 }}>
            {r.time.toFixed(1)}초
          </span>
        </div>
        <div className="scard-sub num">
          피해 {r.damage.toLocaleString()} · 궁수 피해 {r.rear.toLocaleString()} · 생존 {r.alive}명
        </div>
        <div className="scard-sub num">
          첫 타격 {r.firstHit?.toFixed(2) ?? '—'}초 · 합공 {comboTotal(r)}회
        </div>
      </div>
    </div>
  );
}

export function LedgerScreen({
  engine,
  reports,
  lastDefeat,
  onNavigate
}: {
  engine: BattleEngine;
  reports: BattleReport[];
  lastDefeat?: Defeat | null;
  onNavigate?: (tab: Exclude<TabKey, null>) => void;
}) {
  const store = useGameStore();
  const rate = patrolRate(store);
  const total = Math.max(
    1,
    engine.stageDmg.reduce((a, b) => a + b, 0)
  );
  const maxHeroDmg = Math.max(1, ...engine.stageDmg);

  return (
    <>
      <div className="scard scard--accent scard--col">
        <div className="scard-title">
          <span>접속·방치 순찰 · {rate.code} 기준</span>
        </div>
        <div className="scard-sub num">
          시간당 은자 {rate.silverPerHour}냥 / 수련치 {rate.xpPerHour} · 최대 {balance.patrolHours}시간 방치 정산
        </div>
        <div className="scard-sub num">
          최근 복귀 수령 · 은자 +{store.lastReward.silver}냥 / 수련치 +{store.lastReward.xp}
        </div>
      </div>

      {lastDefeat && (
        <div className="scard" style={{ borderColor: '#D94B3D', background: '#FFF1EE' }}>
          <div className="scard-col">
            <div className="scard-title">
              <span className="tag tag-combo">패배 원인 진단</span>
              <span>{lastDefeat.title}</span>
            </div>
            <div className="scard-sub" style={{ color: '#4A2522', fontWeight: 700 }}>
              {lastDefeat.tip}
            </div>
          </div>
          {onNavigate && (
            <GameButton
              variant="gold"
              size="sm"
              onClick={() =>
                onNavigate(
                  lastDefeat.tip.includes('비급') || lastDefeat.tip.includes('숙련')
                    ? 'books'
                    : lastDefeat.tip.includes('진법') || lastDefeat.tip.includes('예약')
                      ? 'sect'
                      : 'train'
                )
              }
            >
              보완하기
            </GameButton>
          )}
        </div>
      )}

      {reports.map((result, i) => (
        <ResultRow key={i} result={result} label={i ? '이전 전투' : '최근 전투'} />
      ))}

      <div className="scard scard--col">
        <div className="scard-title" style={{ justifyContent: 'space-between' }}>
          <span>현재 전투 기여도</span>
          <span className="tag tag-combo num">
            합공 {engine.comboCount}회
          </span>
        </div>
        {heroes.map((h, i) => {
          const dmg = engine.stageDmg[i];
          const share = Math.round((100 * dmg) / total);
          const isMvp = dmg === maxHeroDmg && dmg > 0;
          return (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <HeroPortrait heroId={h.id} size={34} frameRank={isMvp ? 'ur' : 'n'} />
              <div className="dps-row" style={{ flex: 1 }}>
                <div className="dps-row-head">
                  <span>
                    {h.name} <small style={{ color: '#5c554c' }}>({h.traitName})</small>{' '}
                    {isMvp && <span className="tag tag-gold">최고</span>}
                  </span>
                  <span className="num">
                    {dmg.toLocaleString()} ({share}%)
                  </span>
                </div>
                <ProgressBar value={dmg} max={maxHeroDmg} tone={isMvp ? 'stage' : 'xp'} height={6} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
