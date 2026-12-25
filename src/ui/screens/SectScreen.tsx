import { canEnter } from '../../store/progression';
import stages from '../../data/stages.json';
import { useState } from 'react';
import heroes from '../../data/heroes.json';
import balance from '../../data/balance.json';
import { useGameStore } from '../../store/gameStore';
import { applyLoadout } from '../../store/inventory';
import { lastStage } from '../../store/progression';
import { practice, type BattleReport } from '../../engine/practice';
import { ResultRow } from './LedgerScreen';
import type { BattleEngine } from '../../engine/battleEngine';

function order(queue: number[]) {
  return queue.map((id) => heroes[id].name).join(' → ') || '예약 없음';
}
export function SectScreen({ engine, showToast }: { engine: BattleEngine; showToast: (msg: string) => void }) {
  const s = useGameStore();
  const [trialStage, setTrialStage] = useState(engine.stageId);
  const [results, setResults] = useState<BattleReport[]>([]);
  const [confirmSlot, setConfirmSlot] = useState<number | null>(null);
  function compare() {
    const results: BattleReport[] = [];
    for (const p of s.presets) {
      const plan = p && applyLoadout(s.books, p);
      if (!plan) return;
      results.push(practice({ ...plan, train: s.train }, trialStage));
    }
    setResults(results);
  }
  return (
    <>
      <div className="row-item selected">
        <div className="row-col">
          <div className="row-title">
            청운문 · {s.stage.maxCleared === lastStage ? '무명 문파' : '폐문 직전'} · 빚{' '}
            {s.resources.debt.toLocaleString()}냥
          </div>
          <div className="row-sub">
            누적 합공 · 추가 침 {s.codex.needle}회 / 관통 {s.codex.pierce}회
          </div>
        </div>
      </div>
      <div className="row-item">
        <div className="row-col">
          <div className="row-title">현재 진법 · {s.formation === 'front' ? '앞막이' : '산개'}</div>
          <div className="row-sub">
            {s.formation === 'front' ? '백호가 적의 공격을 유도합니다.' : '사방의 적을 흩어져 상대합니다.'}
          </div>
        </div>
        <button
          className="btn"
          onClick={() => {
            s.toggleFormation();
            engine.repositionFormation();
          }}
        >
          전환
        </button>
      </div>
      <div className="row-item">
        <div className="row-col">
          <div className="row-title">절기 순서 · {order(s.queue)}</div>
          <div className="row-sub">전투 화면에서 초상화를 눌러 예약하거나 해제합니다.</div>
        </div>
        <button className="btn" aria-pressed={s.repeat} onClick={s.toggleRepeat}>
          반복 {s.repeat ? 'ON' : 'OFF'}
        </button>
      </div>
      {s.presets.map((p, i) => (
        <div key={i} className="row-item">
          <div className="row-col">
            <div className="row-title">
              편성 {i + 1}{' '}
              {p && (
                <span className="tag">
                  {p.formation === 'front' ? '앞막이' : '산개'} · {p.repeat ? '반복' : '1회'}
                </span>
              )}
            </div>
            <div className="row-sub">{p ? order(p.queue) : '현재 진법과 비급, 절기 순서를 저장하세요.'}</div>
          </div>
          <button
            className="btn paper"
            onClick={() => {
              if (p && confirmSlot !== i) {
                setConfirmSlot(i);
                return;
              }
              s.savePreset(i);
              setResults([]);
              setConfirmSlot(null);
              showToast('편성 ' + (i + 1) + ' 저장 완료');
            }}
          >
            {confirmSlot === i ? '덮어쓰기' : '저장'}
          </button>
          <button
            className="btn"
            disabled={!p}
            onClick={() => {
              if (s.loadPreset(i)) {
                setConfirmSlot(null);
                engine.repositionFormation();
                showToast('편성 ' + (i + 1) + ' 적용 완료');
              }
            }}
          >
            적용
          </button>
        </div>
      ))}
      <div className="row-item selected">
        <div className="row-col">
          <div className="row-title">연무장 · 1-{trialStage} 모의전</div>
          <div className="row-sub">
            두 편성을 같은 조건에서 {balance.practiceSeconds}초간 비교합니다. 재화와 전적은 그대로 유지됩니다.
          </div>
        </div>
        <button className="btn gold" disabled={s.presets.includes(null)} onClick={compare}>
          비교
        </button>
      </div>
      <div className="row-item">
        <label className="row-title" htmlFor="trial">
          연습 관문
        </label>
        <select
          id="trial"
          value={trialStage}
          onChange={(e) => {
            setTrialStage(Number(e.target.value));
            setResults([]);
          }}
        >
          {stages
            .filter((stage) => import.meta.env.DEV || canEnter(s.stage, stage.id))
            .map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.code} {stage.name}
              </option>
            ))}
        </select>
      </div>
      {results.map((r, i) => (
        <ResultRow key={i} result={r} label={'편성 ' + (i + 1)} />
      ))}
    </>
  );
}
