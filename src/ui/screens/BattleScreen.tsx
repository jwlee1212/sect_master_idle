import { useCallback } from 'react';
import type { BattleEngine } from '../../engine/battleEngine';
import { BattleStage } from '../../render/BattleStage';
import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import stagesData from '../../data/stages.json';
import type { TabKey, Defeat } from '../App';

interface Props {
  engine: BattleEngine;
  onHudTick: () => void;
  banner: string;
  defeat: Defeat | null;
  clearDefeat: () => void;
  showToast: (message: string) => void;
  toggleTab: (tab: Exclude<TabKey, null>) => void;
  openGacha: () => void;
}
export function BattleScreen({
  engine,
  onHudTick,
  banner,
  defeat,
  clearDefeat,
  showToast,
  toggleTab,
  openGacha
}: Props) {
  const store = useGameStore();
  const onRally = useCallback(
    (ok: boolean) => {
      soundManager.play('ui');
      showToast(ok ? '장문인의 손짓 · 일행 집결!' : `집결 재사용 대기 (${engine.rallyCd.toFixed(1)}초)`);
    },
    [engine, showToast]
  );

  const curStage = stagesData.find((s) => s.id === engine.stageId) ?? stagesData[0];
  const hasBoss = engine.enemies.some((e) => !e.dead && e.boss);

  return (
    <section className="battle-wrap">
      <BattleStage engine={engine} onRally={onRally} onHudTick={onHudTick} />

      <div className="stage-hud">
        <button
          type="button"
          className="formation-tag"
          onClick={() => {
            soundManager.play('ui');
            store.toggleFormation();
            engine.repositionFormation();
            showToast(`진법: ${useGameStore.getState().formation === 'front' ? '앞막이' : '산개'}`);
          }}
        >
          <div>
            진법 <span>{store.formation === 'front' ? '앞막이' : '산개'}</span>
          </div>
          <div className="num">
            합공 <span>{engine.combos.needle + engine.combos.pierce}회</span>
          </div>
        </button>

        <div className="wuxia-plaque" onClick={() => toggleTab('stages')}>
          <div className="plaque-top">
            <img className="ico" src="./assets/ui/icons/flag.png" alt="" />
            <span>
              {curStage.code} {curStage.name}
              {engine.patrolMode ? ' · 순찰' : ''}
            </span>
          </div>
          <div className="plaque-bar">
            <span
              className="meter stage"
              style={{ '--value': `${((engine.waveIdx + 1) / engine.waveCount) * 100}%` } as React.CSSProperties}
            >
              <span />
            </span>
            <small className="num">
              {engine.waveIdx + 1}/{engine.waveCount}
            </small>
          </div>
          <div className="plaque-sub">
            <button
              type="button"
              className={`auto-pill ${store.stage.autoChallenge ? 'on' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                soundManager.play('ui');
                store.toggleAutoChallenge();
              }}
            >
              자동 도전 {store.stage.autoChallenge ? 'ON' : 'OFF'}
            </button>
            {hasBoss && curStage.timeLimit > 0 && (
              <span className="timer-pill num">{Math.max(0, curStage.timeLimit - engine.battleTime).toFixed(1)}초</span>
            )}
          </div>
        </div>

        <div className="quick-rail">
          <button type="button" className="btn paper" onClick={() => toggleTab('ledger')}>
            <img className="ico" src="./assets/ui/icons/chest.png" alt="" />
            장부
          </button>
          <button
            type="button"
            className={`btn paper ${store.resources.tickets > 0 ? 'notify' : ''}`}
            onClick={() => {
              soundManager.play('ui');
              openGacha();
            }}
          >
            <img className="ico" src="./assets/ui/icons/book.png" alt="" />
            뽑기
          </button>
        </div>
      </div>

      {banner && <div className="banner">{banner}</div>}

      {defeat && (
        <div className="defeat-bar">
          <div>
            <b>{defeat.title}</b>
            <span>{defeat.tip}</span>
          </div>
          <button
            type="button"
            className="btn gold"
            onClick={() => {
              clearDefeat();
              const nextId = defeat.id;
              store.setCurrentStage(nextId);
              engine.startStage(nextId, false);
            }}
          >
            다시 도전
          </button>
        </div>
      )}

      <div className="battle-controls">
        <button type="button" className="btn gold" onClick={() => toggleTab('train')}>
          <img
            className="ico"
            src="./assets/ui/icons/sword.png"
            alt=""
            style={{ '--size': '18px' } as React.CSSProperties}
          />
          함께 수련
        </button>
        <div className="ctrl-right">
          <button
            type="button"
            className="btn paper num"
            onClick={() => {
              soundManager.play('ui');
              store.toggleSpeed();
            }}
          >
            ×{store.speed}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={store.autoUlt}
            onClick={() => {
              soundManager.play('ui');
              store.toggleAutoUlt();
            }}
          >
            {store.autoUlt ? '절기 자동' : '절기 수동'}
          </button>
        </div>
      </div>
    </section>
  );
}
