import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import heroesData from '../data/heroes.json';
import booksData from '../data/books.json';
import stagesData from '../data/stages.json';
import { BattleEngine } from '../engine/battleEngine';
import { getTrainingStepCost } from '../engine/formulas';
import { useGameStore } from '../store/gameStore';
import { BattleStage } from '../render/BattleStage';
import { soundManager } from '../audio/soundManager';
import { GachaScreen } from './GachaScreen';

const PORTRAIT_POS = [
  ['14.99%', '5.30%'],
  ['51.83%', '5.17%'],
  ['85.39%', '5.05%'],
  ['9.19%', '44.58%'],
  ['48.47%', '44.21%']
];
const PORTRAIT_BG = ['#AFDBBF', '#B7D5EE', '#FFCF85', '#F5B7A8', '#D7C1ED'];
const CAT_KR: Record<string, string> = { external: '외공', internal: '내공', footwork: '신법', ultimate: '절기' };
const BOOK_ICON: Record<string, string> = {
  samjae: 'sword',
  maehwa: 'swords',
  pagap: 'shield',
  chuhon: 'fan',
  hoechun: 'heart',
  yuun: 'up',
  geumgang: 'shield',
  jaha: 'energy'
};

type TabKey = 'sect' | 'train' | 'books' | 'stages' | 'ledger' | null;

export function App() {
  const store = useGameStore();
  const [activeTab, setActiveTab] = useState<TabKey>(null);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState('chuhon');
  const [muted, setMuted] = useState(false);
  const [banner, setBanner] = useState('');
  const [toast, setToast] = useState('');
  const [defeat, setDefeat] = useState<{ title: string; tip: string } | null>(null);
  const [, setHudTick] = useState(0);
  const bannerTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showBanner = useCallback((msg: string) => {
    setBanner(msg);
    if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(''), 1500);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 1600);
  }, []);

  const engine = useMemo(
    () =>
      new BattleEngine({
        getTrain: () => useGameStore.getState().train,
        getBooks: () => useGameStore.getState().books,
        getFormation: () => useGameStore.getState().formation,
        getQueue: () => useGameStore.getState().queue,
        shiftQueue: () => useGameStore.getState().shiftQueue(),
        getAutoUlt: () => useGameStore.getState().autoUlt,
        getAutoStage: () => useGameStore.getState().stage.autoChallenge,
        onKillSilver: (amt) => useGameStore.getState().addSilver(amt),
        onCombo: (kind, label) => {
          useGameStore.getState().recordCombo(kind);
          showBanner(label);
        },
        onStageClear: (stageId, patrol) => {
          const st = useGameStore.getState();
          const { msg } = st.markStageCleared(stageId);
          showToast(msg);
          if (st.stage.autoChallenge && !patrol && stageId < 10) {
            st.setCurrentStage(stageId + 1);
            engine.startStage(stageId + 1, false);
          } else {
            engine.startStage(stageId, patrol);
          }
        },
        onDefeat: (stageId, reason, tip) => {
          const code = stagesData[stageId - 1]?.code ?? `1-${stageId}`;
          setDefeat({ title: `${code} 도전 실패 (${reason})`, tip });
          const safe = Math.max(1, Math.min(useGameStore.getState().stage.maxCleared, stageId - 1));
          engine.startStage(safe, true);
        },
        onSfx: (name) => soundManager.play(name),
        onBanner: showBanner
      }),
    [showBanner, showToast]
  );

  useEffect(() => {
    const handle = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        const res = useGameStore.getState().claimPatrol();
        if (res.silver > 0) showToast(`복귀 정산: 은자 +${res.silver}냥 · 수련치 +${res.xp}`);
      }
    });
    return () => {
      handle.then((h) => h.remove()).catch(() => {});
    };
  }, [showToast]);

  const onHudTick = useCallback(() => setHudTick((v) => (v + 1) % 10000), []);
  const onRally = useCallback(
    (ok: boolean) => {
      soundManager.play('ui');
      showToast(ok ? '장문인의 손짓 · 일행 집결!' : `집결 재사용 대기 (${engine.rallyCd.toFixed(1)}초)`);
    },
    [engine, showToast]
  );

  const curStage = stagesData.find((s) => s.id === engine.stageId) ?? stagesData[0];
  const hasBoss = engine.enemies.some((e) => !e.dead && e.boss);
  const anyArmorBroken = engine.enemies.some((e) => !e.dead && engine.isEnemyArmorBroken(e));
  const totalCombos = store.codex.needle + store.codex.pierce;

  const toggleTab = (t: Exclude<TabKey, null>) => {
    soundManager.play('ui');
    setActiveTab((prev) => (prev === t ? null : t));
  };

  return (
    <main className="shell ui" onPointerDown={() => soundManager.unlock()}>
      {/* Top 9-Slice Wallet HUD */}
      <header className="panel wallet top-hud">
        <button type="button" className="sect-trigger" onClick={() => toggleTab('sect')}>
          <img className="ico" src="./assets/ui/icons/sect.png" alt="" style={{ '--size': '22px' } as React.CSSProperties} />
          <span>청운문</span>
          <small>{store.realm === 0 ? '삼류' : '이류'}</small>
        </button>

        <div className="res-strip">
          <span className="res-item num">
            <img className="ico" src="./assets/ui/icons/coin.png" alt="" />
            {store.resources.silver.toLocaleString()}
          </span>
          <span className="res-item num">
            <img className="ico" src="./assets/ui/icons/leaf.png" alt="" />
            {store.resources.xp.toLocaleString()}
          </span>
        </div>

        <button
          type="button"
          className="mute-btn"
          aria-label="음소거 전환"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            soundManager.setMuted(next);
          }}
        >
          {muted ? '음소거' : '소리'}
        </button>
      </header>

      {/* PixiJS Battlefield */}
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
              합공 <span>{totalCombos}회</span>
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
                style={{ '--value': `${((engine.waveIdx + 1) / 3) * 100}%` } as React.CSSProperties}
              >
                <span />
              </span>
              <small className="num">{engine.waveIdx + 1}/3</small>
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
                setActiveTab(null);
                setGachaOpen(true);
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
                setDefeat(null);
                const nextId = Math.min(10, store.stage.maxCleared + 1);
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
            <img className="ico" src="./assets/ui/icons/sword.png" alt="" style={{ '--size': '18px' } as React.CSSProperties} />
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

      {/* 9-Slice Hanji Drawer */}
      {activeTab && !gachaOpen && (
        <section className="panel modal drawer-panel">
          <div className="drawer-head">
            <span>
              {activeTab === 'train' && `함께 수련 · ${store.realm === 0 ? '삼류 경지' : '이류 경지'}`}
              {activeTab === 'books' && '장경각 · 비급 서가 및 전수'}
              {activeTab === 'stages' && '강호 · 1장 관문 선택'}
              {activeTab === 'sect' && '청운문 · 문파 현황'}
              {activeTab === 'ledger' && '소연의 장부 · 순찰 정산'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {activeTab === 'train' && (
                <div className="seg-group">
                  {([1, 10, 99] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${store.trainMult === m ? 'on' : ''}`}
                      onClick={() => store.setTrainMult(m)}
                    >
                      {m === 99 ? 'MAX' : `×${m}`}
                    </button>
                  ))}
                </div>
              )}
              {activeTab === 'books' && (
                <button
                  type="button"
                  className={`btn gold ${store.resources.tickets > 0 ? 'notify' : ''}`}
                  style={{ minHeight: 30, fontSize: 11, '--edge': '6px' } as React.CSSProperties}
                  onClick={() => {
                    soundManager.play('ui');
                    setActiveTab(null);
                    setGachaOpen(true);
                  }}
                >
                  뽑기 화면 ({store.resources.tickets})
                </button>
              )}
              <button
                type="button"
                className="btn paper"
                style={{ minHeight: 28, minWidth: 28, padding: 0, '--edge': '5px' } as React.CSSProperties}
                onClick={() => setActiveTab(null)}
              >
                ×
              </button>
            </div>
          </div>

          <div className="drawer-body">
            {activeTab === 'train' && (
              <>
                {(
                  [
                    ['sword', 'sword', '검술', '전원 기본 공격력 +5%/단계', store.train.sword * 5],
                    ['hp', 'heart', '체력', '전원 기본 체력 +5%/단계 (백호 강골 연동)', store.train.hp * 5],
                    ['qi', 'energy', '운기', '전원 초당 내공 회복 +3%/단계', store.train.qi * 3]
                  ] as const
                ).map(([key, ico, name, desc, pct]) => {
                  const cur = store.train[key];
                  const cap = store.realm === 0 ? 10 : 20;
                  const nextCost = getTrainingStepCost(cur);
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
                        {cur >= cap ? '상한' : `${nextCost}냥`}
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
                      수련 합계 10단계 달성 시 상한 20 해금 ({store.train.sword + store.train.hp + store.train.qi}/10)
                    </div>
                  </div>
                  {store.realm === 0 && (
                    <button
                      type="button"
                      className="btn"
                      disabled={store.train.sword + store.train.hp + store.train.qi < 10}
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
            )}

            {activeTab === 'books' &&
              (() => {
                const def = booksData.find((b) => b.id === selectedBook) ?? booksData[0];
                const bk = store.books[def.id];
                const upCost = bk.star * 30;
                return (
                  <>
                    <div className="row-item selected" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div className="row-title">
                          <img className="ico" src={`./assets/ui/icons/${BOOK_ICON[def.id] ?? 'book'}.png`} alt="" />
                          <span>{def.name}</span>
                          <span className={`tag tag-${def.rank.toLowerCase()}`}>{def.rank}</span>
                          <span className="tag">{CAT_KR[def.category]}</span>
                          {def.comboTag && (
                            <span className="tag tag-combo">{def.comboTag === 'opener' ? '빈틈을 엶' : '빈틈을 노림'}</span>
                          )}
                        </div>
                        <b style={{ color: '#A3660A' }}>{'★'.repeat(bk.star) + '☆'.repeat(5 - bk.star)}</b>
                      </div>
                      {bk.owned ? (
                        <>
                          <div className="transfer-grid">
                            {heroesData.map((h) => (
                              <button
                                key={h.id}
                                type="button"
                                className={`transfer-btn ${bk.holder === h.id ? 'eq' : ''}`}
                                onClick={() => {
                                  soundManager.play('ui');
                                  store.transferBook(def.id, h.id);
                                  showToast(`${def.name} → ${h.name} 전수 완료!`);
                                }}
                              >
                                {h.name}
                                {bk.holder === h.id ? ' ✓' : ''}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                            <button
                              type="button"
                              className="btn num"
                              disabled={bk.star >= 5 || store.resources.xp < upCost}
                              onClick={() => {
                                if (store.upgradeBook(def.id)) {
                                  soundManager.play('combo');
                                  showToast(`${def.name} ${bk.star + 1}성 달성!`);
                                }
                              }}
                            >
                              {bk.star >= 5 ? '최대 5성' : `숙련 강화 (수련치 ${upCost})`}
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="row-sub" style={{ marginTop: 6, color: '#A63D32', fontWeight: 800 }}>
                          미보유 비급 · 상단 [뽑기 화면]에서 획득할 수 있습니다.
                        </div>
                      )}
                    </div>

                    {booksData.map((b) => {
                      const st = store.books[b.id];
                      return (
                        <div
                          key={b.id}
                          className={`row-item ${b.id === selectedBook ? 'selected' : ''}`}
                          style={{ cursor: 'pointer', opacity: st.owned ? 1 : 0.62 }}
                          onClick={() => setSelectedBook(b.id)}
                        >
                          <div className="row-col">
                            <div className="row-title">
                              <img className="ico" src={`./assets/ui/icons/${BOOK_ICON[b.id] ?? 'book'}.png`} alt="" />
                              <span>{b.name}</span>
                              <span className={`tag tag-${b.rank.toLowerCase()}`}>{b.rank}</span>
                              <span className="tag">{CAT_KR[b.category]}</span>
                            </div>
                            <div className="row-sub">
                              {st.owned ? `${'★'.repeat(st.star)} · ` : ''}
                              {st.holder >= 0 ? `${heroesData[st.holder].name} 장착` : st.owned ? '보관 중' : '미보유'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}

            {activeTab === 'stages' && (
              <div className="stage-grid">
                {stagesData.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`stage-card ${s.id === engine.stageId ? 'cur' : ''}`}
                    onClick={() => {
                      soundManager.play('ui');
                      setDefeat(null);
                      store.setCurrentStage(s.id);
                      engine.startStage(s.id, false);
                      setActiveTab(null);
                      showToast(`${s.code} ${s.name} 진입!`);
                    }}
                  >
                    <b>
                      {s.code} {s.name}
                      {s.timeLimit > 0 ? ' (보스)' : ''}
                    </b>
                    <small className="num">
                      순찰 {s.silverPerHour}냥/h · 수련치 {s.xpPerHour}/h
                    </small>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'sect' && (
              <>
                <div className="row-item">
                  <div className="row-col">
                    <div className="row-title">
                      <img className="ico" src="./assets/ui/icons/sect.png" alt="" />
                      <span>청운문 · {store.stage.maxCleared >= 10 ? '무명 문파' : '폐문 직전'}</span>
                    </div>
                    <div className="row-sub num">
                      남은 빚 {store.resources.debt.toLocaleString()}냥 · 합공 교본 (침 {store.codex.needle}회 / 관통{' '}
                      {store.codex.pierce}회)
                    </div>
                  </div>
                </div>
                <div className="row-item">
                  <div className="row-col">
                    <div className="row-title">진법 설정 · {store.formation === 'front' ? '앞막이' : '산개'}</div>
                    <div className="row-sub">앞막이: 백호 전열 어그로 / 산개: 양옆 궁수 분산 대응</div>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      store.toggleFormation();
                      engine.repositionFormation();
                    }}
                  >
                    전환
                  </button>
                </div>
              </>
            )}

            {activeTab === 'ledger' && (
              <>
                <div className="row-item selected">
                  <div className="row-col">
                    <div className="row-title">
                      <img className="ico" src="./assets/ui/icons/chest.png" alt="" />
                      <span>순찰 수입 정산 (1시간 테스트)</span>
                    </div>
                    <div className="row-sub num">
                      현재 단가: 은자 {curStage.silverPerHour}냥 + 수련치 {curStage.xpPerHour}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn gold"
                    onClick={() => {
                      const res = store.claimPatrol(Date.now(), 1);
                      soundManager.play('combo');
                      showToast(`+1시간 정산: ${res.silver}냥 · 수련치 ${res.xp}`);
                    }}
                  >
                    +1시간 정산
                  </button>
                </div>
                {heroesData.map((h, i) => {
                  const total = Math.max(1, engine.stageDmg.reduce((a, b) => a + b, 0));
                  const d = engine.stageDmg[i];
                  return (
                    <div key={h.id} className="row-item">
                      <div className="row-col">
                        <div className="row-title">
                          <span>{h.name}</span>
                          <span className="tag">{h.traitName}</span>
                        </div>
                      </div>
                      <b className="num" style={{ fontSize: 12 }}>
                        {d.toLocaleString()} ({Math.round((d / total) * 100)}%)
                      </b>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </section>
      )}

      {/* Dedicated Full-Screen Gacha View */}
      {gachaOpen && (
        <GachaScreen
          onClose={() => setGachaOpen(false)}
          onGoBooks={(bookId) => {
            if (bookId) setSelectedBook(bookId);
            setGachaOpen(false);
            setActiveTab('books');
          }}
          onToast={showToast}
        />
      )}

      {toast && <div className="toast">{toast}</div>}

      {/* Bottom 9-Slice Dock */}
      <footer className="panel dock bottom-dock">
        <div className="party-grid">
          {heroesData.map((h, i) => {
            const rh = engine.heroes[i];
            const qIdx = store.queue.indexOf(i);
            const eq = engine.getHeroBooks(i);
            const ready = Boolean(rh && !rh.dead && eq.ultimate && rh.mp >= 100);
            const comboLit = anyArmorBroken && (eq.ultimate === 'chuhon' || eq.external === 'samjae');
            const frameRank = qIdx >= 0 ? 'ur' : ready ? 'sr' : 'n';
            return (
              <button
                key={h.id}
                type="button"
                className={`hero-slot ${rh?.dead ? 'dead' : ''}`}
                onClick={() => {
                  soundManager.play('ui');
                  if (!eq.ultimate) {
                    showToast(`${h.name}에게 장착된 절기가 없습니다`);
                    return;
                  }
                  store.toggleQueue(i);
                }}
              >
                {qIdx >= 0 && <span className="q-badge num">{qIdx + 1}</span>}
                {comboLit && <span className="combo-pip">합</span>}
                <span className={`frame ${frameRank}`} style={{ '--tone': PORTRAIT_BG[i] } as React.CSSProperties}>
                  <span className="face" style={{ backgroundPosition: `${PORTRAIT_POS[i][0]} ${PORTRAIT_POS[i][1]}` }} />
                  <span className="hero-nm">{h.name}</span>
                </span>
                <span
                  className="meter"
                  style={{ '--value': `${rh ? (rh.hp / Math.max(1, rh.maxHp)) * 100 : 100}%` } as React.CSSProperties}
                >
                  <span />
                </span>
                <span
                  className="meter mp"
                  style={{ '--value': `${rh && eq.ultimate ? rh.mp : 0}%` } as React.CSSProperties}
                >
                  <span />
                </span>
              </button>
            );
          })}
        </div>

        <button type="button" className="panel quest-bar" onClick={() => toggleTab('stages')}>
          <img className="ico" src="./assets/ui/icons/scroll.png" alt="" />
          <span>1-3 방패병 합공 돌파 · 1-10 산채주 도전</span>
          <span className="q-right num">{curStage.code} ›</span>
        </button>

        <nav className="nav-grid">
          {(
            [
              ['sect', 'sect', '문파'],
              ['train', 'robe', '제자'],
              ['books', 'book', '비급'],
              ['stages', 'swords', '강호'],
              ['ledger', 'bag', '장부']
            ] as const
          ).map(([key, ico, lbl]) => (
            <button
              key={key}
              type="button"
              className={`nav-tab ${activeTab === key ? 'active' : ''}`}
              onClick={() => toggleTab(key)}
            >
              <img className="ico" src={`./assets/ui/icons/${ico}.png`} alt="" />
              <span>{lbl}</span>
            </button>
          ))}
        </nav>
      </footer>
    </main>
  );
}
