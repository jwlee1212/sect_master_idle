import { useEffect, useRef, useState } from 'react';
import booksData from '../data/books.json';
import heroesData from '../data/heroes.json';
import balance from '../data/balance.json';
import { useGameStore } from '../store/gameStore';
import { soundManager } from '../audio/soundManager';
import { BOOK_ICON, CAT_KR } from './components/art';
import { getBookEffectSummary } from './utils/format';
import { GameButton } from './components/GameButton';
import { GameIcon } from './components/GameIcon';
import { HeroPortrait } from './components/HeroPortrait';
import { ResourceChip } from './components/ResourceChip';

const RECOMMEND_HERO: Record<string, { heroId: number; reason: string }> = {
  samjae: { heroId: 0, reason: '장문인의 기본 검술과 맞물려 파갑 후 후열 관통에 유리합니다.' },
  maehwa: { heroId: 1, reason: '유진의 우직한 노력(연속 외공 강화)과 시너지가 가장 높습니다.' },
  pagap: { heroId: 2, reason: '전열에서 버티는 백호가 방패병의 방어를 가장 먼저 깰 수 있습니다.' },
  chuhon: { heroId: 3, reason: '소연의 약점 간파(+30%)와 합공 추가 침이 극대화됩니다.' },
  hoechun: { heroId: 4, reason: '아린의 천생내공(+35%)으로 보스 강타 전 회복을 앞당깁니다.' },
  yuun: { heroId: 1, reason: '근접 검수 유진의 첫 접근과 초반 공속을 크게 끌어올립니다.' },
  geumgang: { heroId: 2, reason: '전열 탱커 백호의 생존력과 강골 효율을 안정적으로 보강합니다.' },
  jaha: { heroId: 0, reason: '외공 피해와 내공 순환을 동시에 높여 장문인 기초 교습을 앞당깁니다.' }
};

type GachaPhase = 'idle' | 'shaking' | 'unsealing' | 'revealed';

interface DrawOutcome {
  bookId: string;
  isNew: boolean;
  msg: string;
}

interface GachaScreenProps {
  onClose: () => void;
  onGoBooks: (bookId?: string) => void;
  onToast: (msg: string) => void;
}

export function GachaScreen({ onClose, onGoBooks, onToast }: GachaScreenProps) {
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
    soundManager.play('combo');
    setResult(outcome);
    setPreviewHeroId(RECOMMEND_HERO[outcome.bookId]?.heroId ?? 0);
    setPhase('revealed');
  };

  const handleDraw = () => {
    if (phase === 'shaking' || phase === 'unsealing') return;
    if (store.resources.tickets <= 0) {
      onToast('자유 뽑기권이 부족합니다. (1-5·1-10 돌파로 획득)');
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
  const rec = result ? RECOMMEND_HERO[result.bookId] : null;
  const pendingRank = activeOutcome
    ? (booksData.find((b) => b.id === activeOutcome.bookId)?.rank.toLowerCase() ?? 'r')
    : 'r';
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
                <span
                  className={`frame ${phase === 'unsealing' ? pendingRank : 'sr'}`}
                  style={{ '--slot': '98px', '--tone': '#244A45' } as React.CSSProperties}
                >
                  <GameIcon name={phase === 'unsealing' ? 'scroll' : 'book'} size={54} />
                </span>
              </div>
              <span className="gacha-seal-badge">
                {phase === 'shaking' ? '서가 진동 중…' : phase === 'unsealing' ? '봉인 해제!' : '붉은 봉인'}
              </span>
            </div>

            <div className="gacha-info-box">
              <h2 className="gacha-heading ink-stroke">
                {phase === 'shaking'
                  ? '비급 두루마리가 공명하고 있습니다'
                  : phase === 'unsealing'
                    ? '봉인이 풀리며 기운이 새어 나옵니다!'
                    : '장경각 서가에서 비급을 찾으세요'}
              </h2>
              <p className="gacha-desc">
                1장 무공 비급 8종 · 미보유 비급 우선 보정
                <br />
                중복 비급은 필사본(수련치 +{balance.duplicateXp})으로 자동 전환됩니다.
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
                style={{ '--slot': '84px', '--tone': '#FFF3D1' } as React.CSSProperties}
              >
                <GameIcon name={BOOK_ICON[revealedDef.id] ?? 'book'} size={48} />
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
                  ? rec.reason
                  : `${heroesData[previewHeroId].name}에게 ${revealedDef.name}을(를) 바로 전수하고 다음 전투에서 시험할 수 있습니다.`}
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
                    onToast('이미 전수한 비급입니다.');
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
            <GameIcon name="book" size={18} />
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
