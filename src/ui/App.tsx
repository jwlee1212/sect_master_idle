import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import stagesData from '../data/stages.json';
import { BattleEngine } from '../engine/battleEngine';
import { useGameStore } from '../store/gameStore';
import { BattleScreen } from './screens/BattleScreen';
import { soundManager } from '../audio/soundManager';
import { GachaScreen } from './GachaScreen';

import { ResourceBar } from './components/ResourceBar';
import { PartyBar } from './components/PartyBar';
import { BookScreen } from './screens/BookScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { StageScreen } from './screens/StageScreen';
import { LedgerScreen } from './screens/LedgerScreen';
import { SectScreen } from './screens/SectScreen';
import { lastStage } from '../store/progression';
import { watchLifecycle } from '../services/lifecycleService';
import { report, type BattleReport } from '../engine/practice';
export interface Defeat {
  id: number;
  title: string;
  tip: string;
}
export type TabKey = 'sect' | 'train' | 'books' | 'stages' | 'ledger' | null;

export function App() {
  const store = useGameStore();
  const [activeTab, setActiveTab] = useState<TabKey>(null);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState('chuhon');
  const [reports, setReports] = useState<BattleReport[]>([]);
  const [banner, setBanner] = useState('');
  const [toast, setToast] = useState('');
  const [defeat, setDefeat] = useState<Defeat | null>(null);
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
        shiftQueue: (index) => useGameStore.getState().shiftQueue(index),
        getRepeat: () => useGameStore.getState().repeat,
        getAutoUlt: () => useGameStore.getState().autoUlt,
        onKillSilver: (amt) => useGameStore.getState().addSilver(amt),
        onCombo: (kind, label) => {
          useGameStore.getState().recordCombo(kind);
          showBanner(label);
        },
        onStageClear: (stageId, patrol) => {
          const st = useGameStore.getState();

          const result = report(engine, '승리');
          setReports((prev) => [result, ...prev].slice(0, 2));
          const { msg } = st.markStageCleared(stageId);
          showToast(msg);
          if (st.stage.autoChallenge && !patrol && stageId < lastStage) {
            st.setCurrentStage(stageId + 1);
            engine.startStage(stageId + 1, false);
          } else {
            engine.startStage(stageId, patrol);
          }
        },
        onDefeat: (stageId, reason, tip) => {
          const result = report(engine, reason);
          setReports((prev) => [result, ...prev].slice(0, 2));
          const code = stagesData[stageId - 1]?.code ?? `1-${stageId}`;
          setDefeat({ id: stageId, title: `${code} 도전 실패 (${reason})`, tip });
          const safe = Math.max(1, Math.min(useGameStore.getState().stage.maxCleared, stageId - 1));

          useGameStore.getState().setCurrentStage(safe, true);
          engine.startStage(safe, true);
        },
        onSfx: (name) => soundManager.play(name),
        onBanner: showBanner
      }),
    [showBanner, showToast]
  );

  useEffect(() => watchLifecycle(showToast), [showToast]);
  useEffect(
    () => () => {
      if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );
  const onHudTick = useCallback(() => setHudTick((v) => (v + 1) % 10000), []);
  const curStage = stagesData[engine.stageId - 1];
  const toggleTab = (t: Exclude<TabKey, null>) => {
    soundManager.play('ui');
    setActiveTab((prev) => (prev === t ? null : t));
  };

  if (store.status === 'protected')
    return (
      <main className="shell ui recovery">
        <section className="panel modal">
          <h2>저장 기록을 보호하고 있습니다</h2>
          <p>
            다른 창에서 저장했거나 기록을 읽을 수 없습니다. 기존 기록은 덮어쓰지 않았습니다. 다른 창을 닫고 다시 읽어
            주세요.
          </p>
          <button className="btn gold" onClick={() => location.reload()}>
            다시 읽기
          </button>
        </section>
      </main>
    );
  return (
    <main className="shell ui" onPointerDown={() => soundManager.unlock()}>
      <ResourceBar open={() => toggleTab('sect')} />
      {store.status === 'failed' && (
        <div role="alert" className="save-warning">
          저장 실패 · 저장 공간을 확인하세요.<button onClick={() => store.checkpoint()}>다시 저장</button>
        </div>
      )}
      <BattleScreen
        onHudTick={onHudTick}
        engine={engine}
        banner={banner}
        defeat={defeat}
        clearDefeat={() => setDefeat(null)}
        showToast={showToast}
        toggleTab={toggleTab}
        openGacha={() => {
          setActiveTab(null);
          setGachaOpen(true);
        }}
      />
      {/* 9-Slice Hanji Drawer */}
      {activeTab && !gachaOpen && (
        <section className="panel modal drawer-panel">
          <div className="drawer-head">
            <span>
              {activeTab === 'train' && `함께 수련 · ${store.realm === 0 ? '삼류 경지' : '이류 경지'}`}
              {activeTab === 'books' && '장경각 · 비급 서가 및 전수'}
              {activeTab === 'stages' && '강호 · 1장 관문 선택'}
              {activeTab === 'sect' && '청운문 · 편성과 연무장'}
              {activeTab === 'ledger' && '소연의 장부 · 전투 기록'}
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

          <div className="drawer-body" key={activeTab}>
            {activeTab === 'train' && <TrainingScreen showToast={showToast} showBanner={showBanner} />}
            {activeTab === 'books' && (
              <BookScreen showToast={showToast} selectedBook={selectedBook} setSelectedBook={setSelectedBook} />
            )}
            {activeTab === 'stages' && (
              <StageScreen
                engine={engine}
                showToast={showToast}
                close={() => {
                  setDefeat(null);
                  setActiveTab(null);
                }}
              />
            )}
            {activeTab === 'sect' && <SectScreen engine={engine} showToast={showToast} />}
            {activeTab === 'ledger' && <LedgerScreen engine={engine} reports={reports} />}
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
        <PartyBar engine={engine} showToast={showToast} />
        <button type="button" className="panel quest-bar" onClick={() => toggleTab('stages')}>
          <img className="ico" src="./assets/ui/icons/scroll.png" alt="" />
          <span>
            {store.stage.maxCleared === lastStage
              ? '1장 돌파 · 편성 비교는 문파에서'
              : '다음 목표 · ' +
                stagesData[store.stage.maxCleared].code +
                ' ' +
                stagesData[store.stage.maxCleared].name}
          </span>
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
