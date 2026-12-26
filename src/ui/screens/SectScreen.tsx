import { useState } from 'react';
import { canEnter, lastStage } from '../../store/progression';
import stages from '../../data/stages.json';
import heroes from '../../data/heroes.json';
import booksData from '../../data/books.json';
import balance from '../../data/balance.json';
import { useGameStore } from '../../store/gameStore';
import type { Loadout } from '../../engine/types';
import { applyLoadout } from '../../store/inventory';
import { practice, type BattleReport } from '../../engine/practice';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import { comboTotal, comboKeys } from '../../engine/combos';
import { GameButton } from '../components/GameButton';
import { HeroPortrait } from '../components/HeroPortrait';
import { ProgressBar } from '../components/ProgressBar';

function order(queue: number[]) {
  return queue.map((id) => heroes[id].name).join(' → ') || '예약 없음';
}

function getPresetUltForHero(preset: Loadout, heroId: number): string | null {
  for (const b of booksData) {
    if (b.category === 'ultimate' && preset.holders[b.id] === heroId) return b.id;
  }
  return null;
}

export function SectScreen({ engine, showToast }: { engine: BattleEngine; showToast: (msg: string) => void }) {
  const s = useGameStore();
  const [trialStage, setTrialStage] = useState(engine.stageId);
  const [results, setResults] = useState<BattleReport[]>([]);
  const [confirmSlot, setConfirmSlot] = useState<number | null>(null);

  const initialDebt = balance.initial.debt;
  const repaid = Math.max(0, initialDebt - s.resources.debt);

  function compare() {
    soundManager.play('ui');
    const out: BattleReport[] = [];
    for (const p of s.presets) {
      const plan = p && applyLoadout(s.books, p);
      if (!plan) return;
      out.push(practice({ ...plan, train: s.train }, trialStage));
    }
    setResults(out);
    s.markGrowth('compared');
  }

  const maxCompareDmg = Math.max(1, ...results.map((r) => r.damage));

  return (
    <>
      <div className="scard scard--accent scard--col">
        <div className="scard-title">
          <span>청운문 재건 현황</span>
          <span className="tag tag-gold">{s.stage.maxCleared === lastStage ? '무명 문파' : '폐문 직전'}</span>
          <span className="tag">{s.realm === 0 ? '삼류 경지' : '이류 경지'}</span>
        </div>
        <div className="scard-sub num">
          남은 빚 {s.resources.debt.toLocaleString()}냥 (상환 {repaid.toLocaleString()} /{' '}
          {initialDebt.toLocaleString()}냥)
        </div>
        <ProgressBar value={repaid} max={initialDebt} tone="debt" height={7} />
        <div className="scard-sub num">
          누적 합공 {comboTotal(s.codex)}회 · 도감 {comboKeys.filter((key) => s.codex[key] > 0).length}/{comboKeys.length}종 발견
        </div>
      </div>

      <div className="scard">
        <div className="scard-col">
          <div className="scard-title">
            진법 · <span className="tag">{s.formation === 'front' ? '앞막이' : '산개'}</span>
          </div>
          <div className="scard-sub">
            {s.formation === 'front' ? '백호가 전열에서 적의 공격을 유도합니다.' : '사방의 적을 흩어져 상대합니다.'}
          </div>
        </div>
        <GameButton
          variant="jade"
          size="sm"
          onClick={() => {
            soundManager.play('ui');
            s.toggleFormation();
            engine.repositionFormation();
          }}
        >
          전환
        </GameButton>
      </div>

      <div className="scard">
        <div className="scard-col">
          <div className="scard-title">절기 순서 · {order(s.queue)}</div>
          <div className="scard-sub">전투 화면 하단 초상화를 눌러 예약하거나 해제합니다.</div>
        </div>
        <GameButton
          variant="paper"
          size="sm"
          selected={s.repeat}
          aria-pressed={s.repeat}
          onClick={() => {
            soundManager.play('ui');
            s.toggleRepeat();
          }}
        >
          반복 {s.repeat ? 'ON' : 'OFF'}
        </GameButton>
      </div>

      {s.presets.map((p, i) => (
        <div key={i} className="scard">
          <div className="scard-col">
            <div className="scard-title">
              <span>편성 {i + 1}</span>
              {p && (
                <span className="tag">
                  {p.formation === 'front' ? '앞막이' : '산개'} · {p.repeat ? '반복' : '1회'}
                </span>
              )}
            </div>
            <div className="scard-sub">{p ? `예약: ${order(p.queue)}` : '현재 진법·비급·절기 순서를 저장하세요.'}</div>
            {p && (
              <div className="preset-party-strip">
                {heroes.map((h) => {
                  const qPos = p.queue.indexOf(h.id);
                  const ult = getPresetUltForHero(p, h.id);
                  return (
                    <HeroPortrait
                      key={h.id}
                      heroId={h.id}
                      size={30}
                      frameRank={qPos >= 0 ? 'ur' : ult ? 'r' : 'n'}
                      ultBookId={ult}
                      queueOrder={qPos >= 0 ? qPos + 1 : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <GameButton
              variant="paper"
              size="sm"
              onClick={() => {
                soundManager.play('ui');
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
            </GameButton>
            <GameButton
              variant="jade"
              size="sm"
              disabled={!p}
              onClick={() => {
                soundManager.play('ui');
                if (s.loadPreset(i)) {
                  setConfirmSlot(null);
                  engine.repositionFormation();
                  showToast('편성 ' + (i + 1) + ' 적용 완료');
                }
              }}
            >
              적용
            </GameButton>
          </div>
        </div>
      ))}

      <div className="scard scard--accent">
        <div className="scard-col">
          <div className="scard-title">연무장 · 1-{trialStage} 모의전</div>
          <div className="scard-sub">
            편성 1과 편성 2를 같은 조건에서 {balance.practiceSeconds}초 비교합니다. 재화와 전적은 유지됩니다.
          </div>
        </div>
        <GameButton variant="gold" size="sm" disabled={s.presets.includes(null)} onClick={compare}>
          비교
        </GameButton>
      </div>

      <div className="scard">
        <label className="scard-title" htmlFor="trial">
          연습 관문
        </label>
        <select
          id="trial"
          value={trialStage}
          style={{
            minHeight: 36,
            padding: '5px 10px',
            borderRadius: 7,
            border: '2px solid #292334',
            background: '#FFF8E3',
            fontFamily: 'inherit',
            fontWeight: 700
          }}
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

      {results.length === 2 && (
        <div className="compare-grid">
          {results.map((r, i) => {
            const other = results[1 - i];
            const isWinner = r.damage >= other.damage;
            const p = s.presets[i];
            return (
              <div key={i} className={`compare-col ${isWinner ? 'winner' : ''}`.trim()}>
                <div className="scard-title" style={{ justifyContent: 'space-between' }}>
                  <span>
                    편성 {i + 1} {isWinner && r.damage > other.damage ? '★' : ''}
                  </span>
                  <span className={`tag ${r.outcome === '승리' ? 'tag-r' : 'tag-n'}`}>{r.outcome}</span>
                </div>
                {p && (
                  <div className="preset-party-strip">
                    {heroes.map((h) => (
                      <HeroPortrait
                        key={h.id}
                        heroId={h.id}
                        size={24}
                        frameRank={p.queue.includes(h.id) ? 'ur' : 'n'}
                        ultBookId={getPresetUltForHero(p, h.id)}
                      />
                    ))}
                  </div>
                )}
                <div className="num" style={{ fontSize: 13.5, fontWeight: 700 }}>
                  총 피해 {r.damage.toLocaleString()}
                </div>
                <ProgressBar value={r.damage} max={maxCompareDmg} tone={isWinner ? 'stage' : 'xp'} height={7} />
                <div className="scard-sub num">
                  시간 {r.time.toFixed(1)}초 · 생존 {r.alive}명
                </div>
                <div className="scard-sub num">첫 타격 {r.firstHit?.toFixed(2) ?? '—'}초</div>
                <div className="scard-sub num">
                  합공 {comboTotal(r)}회
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
