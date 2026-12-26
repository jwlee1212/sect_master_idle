import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import stagesData from '../data/stages.json';
import balance from '../data/balance.json';
import { BattleEngine } from '../engine/battleEngine';
import { useGameStore } from '../store/gameStore';

import { calcPartyPower } from '../engine/combatPower';
import { BattleScreen } from './screens/BattleScreen';
import { soundManager } from '../audio/soundManager';
import { GachaScreen } from './GachaScreen';
import { ResourceBar } from './components/ResourceBar';
import { PartyBar } from './components/PartyBar';
import { QuestBar } from './components/QuestBar';
import { BottomNavigation } from './components/BottomNavigation';
import { GameButton } from './components/GameButton';
import { GameIcon } from './components/GameIcon';
import { GameModal } from './components/GameModal';
import { BookScreen } from './screens/BookScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { StageScreen } from './screens/StageScreen';
import { GrowthLedger } from './screens/GrowthLedger';
import { LedgerScreen } from './screens/LedgerScreen';
import { SectScreen } from './screens/SectScreen';
import { lastStage } from '../store/progression';
import { watchLifecycle } from '../services/lifecycleService';
import { report, type BattleReport } from '../engine/practice';
import { formatPower } from './utils/format';

export interface Defeat {
  id: number;
  title: string;
  tip: string;
}
export type TabKey = 'sect' | 'train' | 'books' | 'stages' | 'ledger' | null;

const DRAWER_ICON: Record<Exclude<TabKey, null>, string> = {
  sect: 'nav/sect',
  train: 'nav/train',
  books: 'nav/books',
  stages: 'nav/stages',
  ledger: 'nav/ledger'
};

export function App() {
  const status = useGameStore((s) => s.status);
  const realm = useGameStore((s) => s.realm);
  const train = useGameStore((s) => s.train);
  const trainMult = useGameStore((s) => s.trainMult);
  const setTrainMult = useGameStore((s) => s.setTrainMult);
  const tickets = useGameStore((s) => s.resources.tickets);
  const checkpoint = useGameStore((s) => s.checkpoint);

  const [activeTab, setActiveTab] = useState<TabKey>(null);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState('chuhon');
  const [newBookIds, setNewBookIds] = useState<string[]>([]);
  const [reports, setReports] = useState<BattleReport[]>([]);
  const [banner, setBanner] = useState('');
  const [toast, setToast] = useState('');
  const [defeat, setDefeat] = useState<Defeat | null>(null);
  const [lastDefeat, setLastDefeat] = useState<Defeat | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const [breakthroughModal, setBreakthroughModal] = useState<{ beforePower: number; afterPower: number } | null>(null);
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
        getTravelSeconds: (stageId) => {
          const stg = stagesData[stageId - 1];
          if (!stg || !('route' in stg && stg.route)) return 0;
          return reducedMotionRef.current ? balance.combat.travel.reducedSeconds : balance.combat.travel.seconds;
        },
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
          const info: Defeat = { id: stageId, title: `${code} 도전 실패 (${reason})`, tip };
          setDefeat(info);
          setLastDefeat(info);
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
  const toggleTab = (t: Exclude<TabKey, null>) => {
    soundManager.play('ui');
    setActiveTab((prev) => (prev === t ? null : t));
  };

  const canBreakthrough = realm === 0 && train.sword + train.hp + train.qi >= balance.training.breakthrough;

  if (status === 'protected')
    return (
      <main className="shell ui recovery">
        <section className="gpanel gpanel--hanji" style={{ padding: 18 }}>
          <h2 className="font-title" style={{ marginTop: 0 }}>
            저장 기록을 보호하고 있습니다
          </h2>
          <p className="scard-sub" style={{ marginBottom: 14 }}>
            다른 창에서 저장했거나 기록을 읽을 수 없습니다. 기존 기록은 덮어쓰지 않았습니다. 다른 창을 닫고 다시 읽어
            주세요.
          </p>
          <GameButton variant="gold" block onClick={() => location.reload()}>
            다시 읽기
          </GameButton>
        </section>
      </main>
    );

  return (
    <main
      className={`shell ui ${reducedMotion ? 'reduced-motion' : ''}`.trim()}
      onPointerDown={() => soundManager.unlock()}
    >
      <ResourceBar
        open={() => toggleTab('sect')}
        openGacha={() => {
          setActiveTab(null);
          setGachaOpen(true);
        }}
        reducedMotion={reducedMotion}
        toggleReducedMotion={() => setReducedMotion((v) => !v)}
      />

      {status === 'failed' && (
        <div role="alert" className="save-warning">
          저장 실패 · 저장 공간을 확인하세요. <button onClick={() => checkpoint()}>다시 저장</button>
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
        reducedMotion={reducedMotion}
      />

      {/* Full-Width Docked Growth Sheet */}
      {activeTab && !gachaOpen && (
        <section className="drawer-panel">
          <div className="drawer-head">
            <span className="drawer-head-title ink-stroke">
              <GameIcon name={DRAWER_ICON[activeTab]} size={20} />
              <span>
                {activeTab === 'train' && `함께 수련 · ${realm === 0 ? '삼류 경지' : '이류 경지'}`}
                {activeTab === 'books' && '장경각 · 비급 서가'}
                {activeTab === 'stages' && '강호 · 1장 관문 선택'}
                {activeTab === 'sect' && '청운문 · 편성과 연무장'}
                {activeTab === 'ledger' && '소연의 장부'}
              </span>
            </span>
            <div className="drawer-head-actions">
              {activeTab === 'train' && (
                <div className="seg-group">
                  {([1, 10, 99] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${trainMult === m ? 'on' : ''}`}
                      onClick={() => setTrainMult(m)}
                    >
                      {m === 99 ? 'MAX' : `×${m}`}
                    </button>
                  ))}
                </div>
              )}
              {activeTab === 'books' && (
                <GameButton
                  variant="special"
                  size="sm"
                  notify={tickets}
                  onClick={() => {
                    soundManager.play('ui');
                    setActiveTab(null);
                    setGachaOpen(true);
                  }}
                >
                  장경각 뽑기
                </GameButton>
              )}
              <GameButton variant="paper" size="sm" onClick={() => setActiveTab(null)} aria-label="창 닫기">
                ×
              </GameButton>
            </div>
          </div>

          <div className="drawer-body" key={activeTab}>
            {activeTab === 'train' && (
              <TrainingScreen
                showToast={showToast}
                showBanner={showBanner}
                onBreakthrough={(beforePower) => {
                  const afterPower = calcPartyPower({
                    train: useGameStore.getState().train,
                    books: useGameStore.getState().books,
                    realm: useGameStore.getState().realm
                  });
                  setBreakthroughModal({ beforePower, afterPower });
                }}
              />
            )}
            {activeTab === 'books' && (
              <BookScreen
                showToast={showToast}
                selectedBook={selectedBook}
                setSelectedBook={(id) => {
                  setSelectedBook(id);
                  setNewBookIds((prev) => prev.filter((x) => x !== id));
                }}
                newBookIds={newBookIds}
              />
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
            {activeTab === 'ledger' && (
              <GrowthLedger
                toast={showToast}
                openBook={id => { setSelectedBook(id); setActiveTab('books'); }}
                go={destination => {
                  if (destination === 'gacha') {
                    setActiveTab(null);
                    setGachaOpen(true);
                  } else setActiveTab(destination === 'battle' ? null : destination);
                }}
              >
                <LedgerScreen
                  engine={engine}
                  reports={reports}
                  lastDefeat={lastDefeat}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              </GrowthLedger>
            )}
          </div>
        </section>
      )}

      {/* Dedicated Full-Screen Scripture Pavilion Gacha */}
      {gachaOpen && (
        <GachaScreen
          onClose={() => setGachaOpen(false)}
          onNewBook={(bookId) => setNewBookIds((prev) => (prev.includes(bookId) ? prev : [...prev, bookId]))}
          onGoBooks={(bookId) => {
            if (bookId) {
              setSelectedBook(bookId);
              setNewBookIds((prev) => prev.filter((x) => x !== bookId));
            }
            setGachaOpen(false);
            setActiveTab('books');
          }}
          onToast={showToast}
        />
      )}

      {/* Realm Breakthrough Ceremony Modal */}
      <GameModal open={Boolean(breakthroughModal)} onClose={() => setBreakthroughModal(null)}>
        {breakthroughModal && (
          <div className="breakthrough-card">
            <span className="breakthrough-seal">경지 돌파</span>
            <GameIcon name="nav/sect" size={64} alt="청운문" />
            <div className="breakthrough-realm">삼류 → 이류 달성!</div>
            <div className="scard-sub">
              수련 상한이 <b>Lv.{balance.training.caps[1]}</b>까지 해금되었습니다.
            </div>
            <div className="scard scard--accent" style={{ width: '100%', justifyContent: 'center' }}>
              <span className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                전투력 {formatPower(breakthroughModal.beforePower)} →{' '}
                <span className="stat-up">{formatPower(breakthroughModal.afterPower)}</span>
              </span>
            </div>
            <GameButton variant="gold" block onClick={() => setBreakthroughModal(null)}>
              확인
            </GameButton>
          </div>
        )}
      </GameModal>

      {toast && <div className="toast">{toast}</div>}

      {/* Bottom Dock: Party Cards + Scroll QuestBar + Sculpted 5-Tab Shelf */}
      <footer className="bottom-dock">
        <PartyBar engine={engine} showToast={showToast} />
        <QuestBar onAction={() => toggleTab('ledger')} />
        <BottomNavigation
          activeTab={activeTab}
          onSelect={toggleTab}
          ticketCount={tickets}
          canBreakthrough={canBreakthrough}
        />
      </footer>
    </main>
  );
}
