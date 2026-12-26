import { RECOMMEND_DISCIPLE } from './utils/recommend';
import { useEffect, useRef, useState } from 'react';
import booksData from '../data/books.json';
import heroesData from '../data/heroes.json';
import balance from '../data/balance.json';
import { guaranteeNew } from '../store/economy';
import { useGameStore } from '../store/gameStore';
import { soundManager } from '../audio/soundManager';
import { BOOK_ICON, CAT_KR } from './components/art';
import { getBookEffectSummary } from './utils/format';
import { GameButton } from './components/GameButton';
import { GameIcon } from './components/GameIcon';
import { HeroPortrait } from './components/HeroPortrait';
import { ResourceChip } from './components/ResourceChip';

type GachaPhase = 'idle' | 'shaking' | 'unsealing' | 'revealed';

interface DrawOutcome {
  bookId: string;
  isNew: boolean;
  msg: string;
}

interface GachaScreenProps {
  onClose: () => void;
  onGoBooks: (bookId?: string) => void;
  onNewBook?: (bookId: string) => void;
  onToast: (msg: string) => void;
}

export function GachaScreen({ onClose, onGoBooks, onNewBook, onToast }: GachaScreenProps) {
  const store = useGameStore();
  const [phase, setPhase] = useState<GachaPhase>('idle');
  const [result, setResult] = useState<DrawOutcome | null>(null);
  const [previewHeroId, setPreviewHeroId] = useState<number>(0);

  const pendingOutcome = useRef<DrawOutcome | null>(null);
  const t1 = useRef<number | null>(null);
  const t2 = useRef<number | null>(null);

  const clearTimers = () => {
    if (t1.current) window.clearTimeout(t1.current);
    if (t2.current) window.clearTimeout(t2.current);
    t1.current = null;
    t2.current = null;
  };

  useEffect(() => () => clearTimers(), []);

  const revealNow = (outcome: DrawOutcome) => {
    clearTimers();
    pendingOutcome.current = null;
    soundManager.play('seal');
    if (outcome.isNew) onNewBook?.(outcome.bookId);
    setResult(outcome);
    setPreviewHeroId(RECOMMEND_DISCIPLE[outcome.bookId]?.heroId ?? 0);
    setPhase('revealed');
  };

  const handleDraw = () => {
    if (phase === 'shaking' || phase === 'unsealing') return;
    if (store.resources.tickets <= 0) {
      onToast('장부의 성장 과제나 보스 돌파로 뽑기권을 얻으세요.');
      return;
    }

    // Commit draw exactly ONCE right away so skipping/closing can NEVER lose the book or double-deduct.
    const res = store.doGacha();
    if (!res.ok || !res.bookId) {
      onToast(res.msg);
      return;
    }

    const outcome: DrawOutcome = { bookId: res.bookId, isNew: Boolean(res.isNew), msg: res.msg };
    pendingOutcome.current = outcome;
    soundManager.play('ui');
    setResult(null);
    setPhase('shaking');

    t1.current = window.setTimeout(() => {
      soundManager.play('crack');
      setPhase('unsealing');
    }, 900);

    t2.current = window.setTimeout(() => {
      revealNow(outcome);
    }, 1750);
  };

  const handleSkip = () => {
    if (pendingOutcome.current) {
      revealNow(pendingOutcome.current);
    }
  };

  const activeOutcome = result ?? pendingOutcome.current;
  const revealedDef = result ? (booksData.find((b) => b.id === result.bookId) ?? null) : null;
  const revealedState = result ? store.books[result.bookId] : null;
  const rec = result ? RECOMMEND_DISCIPLE[result.bookId] : null;
  const pendingRank = activeOutcome
    ? (booksData.find((b) => b.id === activeOutcome.bookId)?.rank.toLowerCase() ?? 'r')
    : 'r';
  const collected = booksData.filter(b => store.books[b.id].owned).length;
  const nextDraw = collected === booksData.length ? '서가 수집 완료' :
    guaranteeNew(store.growth.draws) ? '이번 뽑기 신규 확정' : '이번엔 전체 추첨 · 다음 신규 확정';
  const animating = phase === 'shaking' || phase === 'unsealing';

  return (
    <div className="gacha-screen ui">
      <img className="gacha-bg-img" src="./assets/sprites/pavilion_bg.png" alt="" aria-hidden="true" />
      <div className="gacha-vignette" aria-hidden="true" />

      {/* Top Bar */}
      <header className="gacha-top">
        <GameButton
          variant="paper"
          size="sm"
          onClick={() => {
            soundManager.play('ui');
            clearTimers();
            onClose();
          }}
        >
          ← 전투로
        </GameButton>
        <div className="gacha-plaque ink-stroke">청운문 장경각</div>
        <ResourceChip icon="scroll" value={store.resources.tickets} label="뽑기권" variant="ticket" />
      </header>

      {/* Main Scripture Pavilion Stage */}
      <section className="gacha-stage">
        {phase !== 'revealed' || !revealedDef || !revealedState ? (
          <div className="gacha-altar">
            <div className="gacha-pedestal">
              {phase === 'unsealing' && <div className={`gacha-aura-ring ${pendingRank}`} />}
              <div className={`pedestal-book ${phase === 'shaking' ? 'shaking' : ''}`}>
                <img
                  className="gacha-scroll-art"
                  src={
                    phase === 'unsealing'
                      ? './assets/ui/gacha/scroll_open.png'
                      : './assets/ui/gacha/scroll_sealed.png'
                  }
                  alt=""
                  draggable={false}
                />
              </div>
              <span className="gacha-seal-badge">
                {phase === 'shaking' ? '봉인 공명 중…' : phase === 'unsealing' ? '봉인 해제!' : '봉인된 비급 서안'}
              </span>
            </div>

            <div className="gacha-info-box">
              <h2 className="gacha-heading ink-stroke">
                {phase === 'shaking'
                  ? '비급 두루마리가 공명하고 있습니다'
                  : phase === 'unsealing'
                    ? '봉인이 풀리며 비급의 기운이 드러납니다!'
                    : '장경각 서안에서 비급 봉인을 해제하세요'}
              </h2>
              <p className="gacha-desc">
                소장 {collected}/{booksData.length}종 · 누적 {store.growth.draws}회
                <br />
                {animating ? '봉인을 푸는 중…' : nextDraw}
                <br />
                중복 비급 → 필사본 (수련치 +{balance.duplicateXp})
              </p>
            </div>

            {animating && (
              <GameButton variant="paper" size="sm" onClick={handleSkip}>
                연출 건너뛰기 ›
              </GameButton>
            )}
          </div>
        ) : (
          <div className="gacha-reveal">
            <div className={`stamp ${result?.isNew ? 'new' : 'dup'}`}>
              {result?.isNew ? '신규 비급 소장!' : `중복 필사본 · 수련치 +${balance.duplicateXp}`}
            </div>

            <div className="reveal-hero-row">
              <span
                className={`frame ${revealedDef.rank.toLowerCase()}`}
                style={{ '--slot': '80px', '--tone': '#FFF7E0' } as React.CSSProperties}
              >
                <GameIcon name={BOOK_ICON[revealedDef.id] ?? 'nav/books'} size={56} />
              </span>
              <div className="reveal-meta">
                <div className="reveal-title">
                  <span>{revealedDef.name}</span>
                  <span className={`tag tag-${revealedDef.rank.toLowerCase()}`}>{revealedDef.rank}</span>
                  <span className="tag">{CAT_KR[revealedDef.category]}</span>
                </div>
                <div className="reveal-stars">
                  {'★'.repeat(revealedState.star)}
                  {'☆'.repeat(balance.maxStar - revealedState.star)}
                </div>
                <div className="reveal-status">{getBookEffectSummary(revealedDef.id, revealedState.star)}</div>
              </div>
            </div>

            {/* Recommended Transfer Hanji Panel */}
            <div className="gpanel gpanel--hanji transfer-card">
              <div className="transfer-head">
                <span className="rec-badge">추천 전수</span>
                <strong>{heroesData[previewHeroId].name}</strong>
                {rec && previewHeroId === rec.heroId && <small>· 최적 궁합</small>}
              </div>
              <p className="transfer-reason">
                {rec && previewHeroId === rec.heroId
                  ? rec.tip
                  : `${heroesData[previewHeroId].name}에게 ${revealedDef.name} 비급을 바로 전수하고 다음 전투에서 시험합니다.`}
              </p>

              <div className="gacha-party-pick">
                {heroesData.map((h, i) => (
                  <button
                    key={h.id}
                    type="button"
                    className={`pick-hero ${previewHeroId === i ? 'selected' : ''}`}
                    onClick={() => {
                      soundManager.play('ui');
                      setPreviewHeroId(i);
                    }}
                  >
                    <HeroPortrait heroId={i} frameRank={previewHeroId === i ? 'ur' : 'n'} size="full" />
                    <small>{h.name}</small>
                  </button>
                ))}
              </div>

              <GameButton
                variant="gold"
                block
                onClick={() => {
                  soundManager.play('combo');
                  if (!store.transferBook(revealedDef.id, previewHeroId)) {
                    onToast('이미 해당 제자에게 전수된 비급입니다.');
                    return;
                  }
                  onToast(`${revealedDef.name} → ${heroesData[previewHeroId].name} 바로 전수 완료!`);
                }}
              >
                <GameIcon name="up" size={18} />
                {heroesData[previewHeroId].name}에게 바로 전수
              </GameButton>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Action Dock */}
      <footer className="gacha-footer">
        <div className="gacha-footer-row">
          <GameButton
            variant="paper"
            onClick={() => {
              soundManager.play('ui');
              clearTimers();
              onGoBooks(revealedDef?.id);
            }}
          >
            <GameIcon name="nav/books" size={20} />
            비급 서가
          </GameButton>
          <GameButton
            variant="special"
            style={{ flex: 1 }}
            disabled={animating || store.resources.tickets <= 0}
            onClick={handleDraw}
          >
            <GameIcon name="scroll" size={18} />
            {animating ? '봉인 해제 중…' : `비급 뽑기 1회 (${store.resources.tickets}장)`}
          </GameButton>
        </div>
      </footer>
    </div>
  );
}
