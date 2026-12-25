import heroes from '../../data/heroes.json';
import balance from '../../data/balance.json';
import { useGameStore } from '../../store/gameStore';
import { patrolRate } from '../../services/offlineService';
import type { BattleEngine } from '../../engine/battleEngine';
import type { BattleReport } from '../../engine/practice';

export function ResultRow({ result: r, label }: { result: BattleReport; label: string }) {
  return (
    <div className="row-item">
      <div className="row-col">
        <div className="row-title">
          {label} · 1-{r.stage} <span className="tag">{r.outcome}</span> {r.time.toFixed(1)}초
        </div>
        <div className="row-sub num">
          피해 {r.damage.toLocaleString()} · 궁수 피해 {r.rear.toLocaleString()} · 생존 {r.alive}명
        </div>
        <div className="row-sub num">
          첫 타격 {r.firstHit?.toFixed(2) ?? '—'}초 · 추가 침 {r.needle}회 · 관통 {r.pierce}회
        </div>
      </div>
    </div>
  );
}

export function LedgerScreen({ engine, reports }: { engine: BattleEngine; reports: BattleReport[] }) {
  const store = useGameStore(),
    rate = patrolRate(store);
  const total = Math.max(
    1,
    engine.stageDmg.reduce((a, b) => a + b, 0)
  );
  return (
    <>
      <div className="row-item selected">
        <div className="row-col">
          <div className="row-title">
            순찰 · {rate.code} 기준 시간당 {rate.silverPerHour}냥 / 수련치 {rate.xpPerHour}
          </div>
          <div className="row-sub">
            복귀 시 최대 {balance.patrolHours}시간 자동 정산 · 최근 +{store.lastReward.silver}냥 / +
            {store.lastReward.xp}
          </div>
        </div>
      </div>
      {import.meta.env.DEV && (
        <div className="row-sub">
          개발용 · 1시간 정산 미리보기 {rate.silverPerHour}냥 / {rate.xpPerHour} 수련치 (미지급)
        </div>
      )}
      {reports.map((result, i) => (
        <ResultRow key={i} result={result} label={i ? '이전' : '최근'} />
      ))}
      <div className="row-title">
        진행 중 · 추가 침 {engine.combos.needle}회 / 관통 {engine.combos.pierce}회
      </div>
      {heroes.map((h, i) => (
        <div className="row-item" key={i}>
          <div className="row-title">
            {h.name}
            <span className="tag">{h.traitName}</span>
          </div>
          <b className="num">
            {engine.stageDmg[i].toLocaleString()} ({Math.round((100 * engine.stageDmg[i]) / total)}%)
          </b>
        </div>
      ))}
    </>
  );
}
