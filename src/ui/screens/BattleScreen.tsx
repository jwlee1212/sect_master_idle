import { useCallback } from 'react';
import type { BattleEngine } from '../../engine/battleEngine';
import { comboTotal } from '../../engine/combos';
import { BattleStage } from '../../render/BattleStage';
import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import { quoteTraining } from '../../store/economy';
import stagesData from '../../data/stages.json';
import balance from '../../data/balance.json';

import { GameButton } from '../components/GameButton';
import { GameIcon } from '../components/GameIcon';
import { ProgressBar } from '../components/ProgressBar';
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
  reducedMotion: boolean;
}

export function BattleScreen({
  engine,
  onHudTick,
  banner,
  defeat,
  clearDefeat,
  showToast,
  toggleTab,
  openGacha,
  reducedMotion
}: Props) {
  const formation = useGameStore((s) => s.formation);
  const toggleFormation = useGameStore((s) => s.toggleFormation);
  const stageState = useGameStore((s) => s.stage);
  const toggleAutoChallenge = useGameStore((s) => s.toggleAutoChallenge);
  const setCurrentStage = useGameStore((s) => s.setCurrentStage);
  const tickets = useGameStore((s) => s.resources.tickets);
  const silver = useGameStore((s) => s.resources.silver);
  const speed = useGameStore((s) => s.speed);
  const toggleSpeed = useGameStore((s) => s.toggleSpeed);
  const autoUlt = useGameStore((s) => s.autoUlt);
  const toggleAutoUlt = useGameStore((s) => s.toggleAutoUlt);
  const repeat = useGameStore((s) => s.repeat);
  const toggleRepeat = useGameStore((s) => s.toggleRepeat);
  const realm = useGameStore((s) => s.realm);
  const train = useGameStore((s) => s.train);

  const onRally = useCallback(
    (ok: boolean) => {
      soundManager.play('ui');
      if (ok) useGameStore.getState().markGrowth('rally');
      if (ok) {
        showToast('장문인의 손짓 · 일행 집결!');
      } else if (engine.isTraveling) {
        showToast('이동 중 · 조우 후 집결할 수 있습니다');
      } else {
        showToast(`집결 재사용 대기 (${engine.rallyCd.toFixed(1)}초)`);
      }
    },
    [engine, showToast]
  );

  const curStage = stagesData.find((s) => s.id === engine.stageId) ?? stagesData[0];
  const boss = engine.enemies.find((e) => !e.dead && e.boss) ?? null;
  const canBreakthrough = realm === 0 && train.sword + train.hp + train.qi >= balance.training.breakthrough;

  const snap = { realm, train, resources: { silver } } as Parameters<typeof quoteTraining>[0];
  const canTrainAny = (['sword', 'hp', 'qi'] as const).some((k) => {
    const q = quoteTraining(snap, k, 1);
    return train[k] < q.cap && silver >= q.nextCost;
  });

  return (
    <section className="battle-wrap">
      <BattleStage engine={engine} onRally={onRally} onHudTick={onHudTick} reducedMotion={reducedMotion} />

      <div className="stage-hud">
        {/* Left Quick Rail */}
        <div className="quick-col">
          <GameButton
            variant="wooden"
            size="sm"
            className="quick-btn"
            onClick={() => {
              soundManager.play('ui');
              toggleFormation();
              engine.repositionFormation();
              showToast(`진법 전환 · ${useGameStore.getState().formation === 'front' ? '앞막이' : '산개'}`);
            }}
          >
            <GameIcon name="nav/formation" size={22} />
            <span>진법</span>
            <span className="quick-sub">{formation === 'front' ? '앞막이' : '산개'}</span>
          </GameButton>

          <GameButton variant="wooden" size="sm" className="quick-btn" onClick={() => toggleTab('sect')}>
            <GameIcon name="nav/arena" size={22} />
            <span>연무장</span>
            <span className="quick-sub num">합공 {comboTotal(engine.combos)}</span>
          </GameButton>
        </div>

        {/* Center Wuxia Stage Signboard + Boss HP Bar */}
        <div className="stage-center">
          <div
            className={`wuxia-plaque ${boss ? 'boss-active' : ''}`}
            onClick={() => toggleTab('stages')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') toggleTab('stages');
            }}
          >
            <div className="plaque-top">
              <GameIcon name="flag" size={15} />
              <span className="ink-stroke">
                {curStage.code} {curStage.name}
              </span>
              {boss && <span className="boss-seal">두목</span>}
            </div>
            <div className="plaque-bar">
              <ProgressBar value={engine.waveIdx + 1} max={engine.waveCount} tone="stage" height={8} />
              <small className="num">
                {engine.waveIdx + 1}/{engine.waveCount}
              </small>
            </div>
            <div className="plaque-sub">
              <button
                type="button"
                className={`auto-pill ${stageState.autoChallenge ? 'on' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  soundManager.play('ui');
                  toggleAutoChallenge();
                }}
              >
                자동 도전 {stageState.autoChallenge ? 'ON' : 'OFF'}
              </button>
              {engine.isTraveling && <span className="travel-pill">이동 중</span>}
              {engine.patrolMode && <span className="patrol-pill">순찰 중</span>}
              {boss && curStage.timeLimit > 0 && (
                <span className="timer-pill num">
                  {Math.max(0, curStage.timeLimit - engine.battleTime).toFixed(1)}초
                </span>
              )}
            </div>
          </div>

          {boss && (
            <div className="boss-hp-card">
              <div className="boss-hp-head">
                <span>{boss.name}</span>
                <span className="num">
                  {boss.hp.toLocaleString()} / {boss.maxHp.toLocaleString()}
                </span>
              </div>
              <ProgressBar value={boss.hp} max={boss.maxHp} tone="boss" height={8} />
            </div>
          )}
        </div>

        {/* Right Quick Rail (No redundant triple ticket text) */}
        <div className="quick-col">
          <GameButton
            variant="special"
            size="sm"
            className="quick-btn"
            notify={tickets}
            onClick={() => {
              soundManager.play('ui');
              openGacha();
            }}
          >
            <GameIcon name="nav/books" size={22} />
            <span>장경각</span>
            <span className="quick-sub">{tickets > 0 ? '봉인 해제' : '비급 뽑기'}</span>
          </GameButton>

          <GameButton variant="wooden" size="sm" className="quick-btn" onClick={() => toggleTab('ledger')}>
            <GameIcon name="nav/ledger" size={22} />
            <span>장부</span>
            <span className="quick-sub">순찰</span>
          </GameButton>
        </div>
      </div>

      {banner && <div className="banner ink-stroke">{banner}</div>}

      {defeat && (
        <div className="defeat-bar">
          <div>
            <b>{defeat.title}</b>
            <span>{defeat.tip}</span>
          </div>
          <GameButton
            variant="vermilion"
            size="sm"
            onClick={() => {
              clearDefeat();
              const nextId = defeat.id;
              setCurrentStage(nextId);
              engine.startStage(nextId, false);
            }}
          >
            다시 도전
          </GameButton>
        </div>
      )}

      {/* Floating Bottom Controls */}
      <div className="battle-controls">
        <div className="ctrl-left">
          <GameButton
            variant="gold"
            className="ctrl-train-cta"
            recommended={canBreakthrough || canTrainAny}
            notify={canBreakthrough}
            onClick={() => toggleTab('train')}
          >
            <GameIcon name="sword" size={18} />
            함께 수련
          </GameButton>
        </div>
        <div className="ctrl-right">
          <GameButton
            variant="paper"
            size="sm"
            className="num"
            selected={speed > 1}
            onClick={() => {
              soundManager.play('ui');
              toggleSpeed();
            }}
          >
            ×{speed}
          </GameButton>
          <GameButton
            variant="paper"
            size="sm"
            selected={repeat}
            aria-pressed={repeat}
            onClick={() => {
              soundManager.play('ui');
              toggleRepeat();
              showToast(`절기 반복 ${!repeat ? 'ON' : 'OFF'}`);
            }}
          >
            <span className={`ctrl-toggle-dot ${repeat ? 'on' : ''}`} />
            반복
          </GameButton>
          <GameButton
            variant="jade"
            size="sm"
            selected={autoUlt}
            aria-pressed={autoUlt}
            onClick={() => {
              soundManager.play('ui');
              toggleAutoUlt();
            }}
          >
            <span className={`ctrl-toggle-dot ${autoUlt ? 'on' : ''}`} />
            {autoUlt ? '절기 자동' : '절기 수동'}
          </GameButton>
        </div>
      </div>
    </section>
  );
}
