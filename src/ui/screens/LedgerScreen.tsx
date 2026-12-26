import heroes from '../../data/heroes.json';
import balance from '../../data/balance.json';
import { useGameStore } from '../../store/gameStore';
import { patrolRate } from '../../services/offlineService';
import type { BattleEngine } from '../../engine/battleEngine';
import type { BattleReport } from '../../engine/practice';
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
          첫 타격 {r.firstHit?.toFixed(2) ?? '—'}초 · 추가 침 {r.needle}회 · 관통 {r.pierce}회
        </div>
      </div>
    </div>
  );
}

export function LedgerScreen({ engine, reports }: { engine: BattleEngine; reports: BattleReport[] }) {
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
          <span>오프라인 순찰 · {rate.code} 기준</span>
        </div>
        <div className="scard-sub num">
          시간당 은자 {rate.silverPerHour}냥 / 수련치 {rate.xpPerHour} · 최대 {balance.patrolHours}시간 자동 정산
        </div>
        <div className="scard-sub num">
          최근 복귀 수령: 은자 +{store.lastReward.silver}냥 / 수련치 +{store.lastReward.xp}
        </div>
      </div>

      {import.meta.env.DEV && (
        <div className="scard-sub">
          개발용 · 1시간 정산 미리보기 {rate.silverPerHour}냥 / {rate.xpPerHour} 수련치 (미지급)
        </div>
      )}

      {reports.map((result, i) => (
        <ResultRow key={i} result={result} label={i ? '이전 전투' : '최근 전투'} />
      ))}

      <div className="scard scard--col">
        <div className="scard-title" style={{ justifyContent: 'space-between' }}>
          <span>현재 전투 기여도</span>
          <span className="tag tag-combo num">
            침 {engine.combos.needle} · 관통 {engine.combos.pierce}
          </span>
        </div>
        {heroes.map((h, i) => {
          const dmg = engine.stageDmg[i];
          const share = Math.round((100 * dmg) / total);
          return (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <HeroPortrait heroId={h.id} size={34} frameRank="n" />
              <div className="dps-row" style={{ flex: 1 }}>
                <div className="dps-row-head">
                  <span>
                    {h.name} <small style={{ color: '#5c554c' }}>({h.traitName})</small>
                  </span>
                  <span className="num">
                    {dmg.toLocaleString()} ({share}%)
                  </span>
                </div>
                <ProgressBar value={dmg} max={maxHeroDmg} tone={dmg === maxHeroDmg && dmg > 0 ? 'stage' : 'xp'} height={6} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
