import { useState } from 'react';
import booksData from '../data/books.json';
import heroesData from '../data/heroes.json';
import { useGameStore } from '../store/gameStore';
import { soundManager } from '../audio/soundManager';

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

interface GachaScreenProps {
  onClose: () => void;
  onGoBooks: (bookId?: string) => void;
  onToast: (msg: string) => void;
}

export function GachaScreen({ onClose, onGoBooks, onToast }: GachaScreenProps) {
  const store = useGameStore();
  const [revealing, setRevealing] = useState(false);
  const [result, setResult] = useState<{ bookId: string; isNew: boolean; msg: string } | null>(null);
  const [previewHeroId, setPreviewHeroId] = useState<number>(0);

  const handleDraw = () => {
    if (revealing) return;
    if (store.resources.tickets <= 0) {
      onToast('자유 뽑기권이 부족합니다. (1-5·1-10 돌파 또는 정산으로 획득)');
      return;
    }
    soundManager.play('ui');
    setRevealing(true);
    window.setTimeout(() => {
      const res = store.doGacha();
      setRevealing(false);
      if (res.ok && res.bookId) {
        soundManager.play('combo');
        const isNew = res.msg.startsWith('신규');
        setResult({ bookId: res.bookId, isNew, msg: res.msg });
        setPreviewHeroId(RECOMMEND_HERO[res.bookId]?.heroId ?? 0);
      } else {
        onToast(res.msg);
      }
    }, 320);
  };

  const revealedDef = result ? booksData.find((b) => b.id === result.bookId) ?? null : null;
  const revealedState = result ? store.books[result.bookId] : null;
  const rec = result ? RECOMMEND_HERO[result.bookId] : null;

  return (
    <div className="gacha-screen ui">
      {/* Top Bar */}
      <header className="panel wallet gacha-top">
        <button
          type="button"
          className="btn paper gacha-back"
          onClick={() => {
            soundManager.play('ui');
            onClose();
          }}
        >
          ← 전투로
        </button>
        <div className="gacha-plaque">장경각 · 비급 뽑기</div>
        <div className="gacha-tickets">
          <img className="ico" src="./assets/ui/icons/scroll.png" alt="" />
          <b className="num">{store.resources.tickets}장</b>
        </div>
      </header>

      {/* Main Pavilion Stage */}
      <section className="gacha-stage">
        <div className="lattice-bg" aria-hidden="true" />

        {!revealedDef || !revealedState ? (
          <div className="gacha-altar">
            <div className={`pedestal-book ${revealing ? 'shaking' : ''}`}>
              <span className="frame sr" style={{ '--slot': '92px', '--tone': '#244A45' } as React.CSSProperties}>
                <img className="ico" src="./assets/ui/icons/book.png" alt="" />
              </span>
            </div>
            <h2 className="gacha-heading">장경각 서가를 열어 비급을 찾으세요</h2>
            <p className="gacha-desc">
              1장 시험 비급 8종 풀 · 미보유 비급 우선 보정
              <br />
              이미 소장한 비급은 필사본(공용 수련치 +30)으로 전환됩니다.
            </p>
          </div>
        ) : (
          <div className="gacha-reveal">
            <div className={`stamp ${result?.isNew ? 'new' : 'dup'}`}>
              {result?.isNew ? '신규 소장' : '필사본 +30'}
            </div>

            <div className="reveal-hero-row">
              <span
                className={`frame ${revealedDef.rank.toLowerCase()}`}
                style={{ '--slot': '84px', '--tone': '#FFF2CE' } as React.CSSProperties}
              >
                <img className="ico" src={`./assets/ui/icons/${BOOK_ICON[revealedDef.id] ?? 'book'}.png`} alt="" />
              </span>
              <div className="reveal-meta">
                <div className="reveal-title">
                  <strong>{revealedDef.name}</strong>
                  <span className={`tag tag-${revealedDef.rank.toLowerCase()}`}>{revealedDef.rank}</span>
                  <span className="tag">{CAT_KR[revealedDef.category]}</span>
                </div>
                <div className="reveal-stars">
                  {'★'.repeat(revealedState.star)}
                  {'☆'.repeat(5 - revealedState.star)}
                </div>
                <div className="reveal-status">
                  {revealedState.holder >= 0 ? `${heroesData[revealedState.holder].name} 장착 중` : '장경각 보관 중'}
                </div>
              </div>
            </div>

            {/* Recommended Transfer Hanji Panel */}
            <div className="panel modal transfer-card">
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
                    <span
                      className={`frame ${previewHeroId === i ? 'ur' : 'n'}`}
                      style={{ '--slot': '100%', '--tone': PORTRAIT_BG[i] } as React.CSSProperties}
                    >
                      <span
                        className="face"
                        style={{ backgroundPosition: `${PORTRAIT_POS[i][0]} ${PORTRAIT_POS[i][1]}` }}
                      />
                    </span>
                    <small>{h.name}</small>
                  </button>
                ))}
              </div>

              <div className="transfer-actions">
                <button
                  type="button"
                  className="btn gold"
                  style={{ flex: 1 }}
                  onClick={() => {
                    soundManager.play('combo');
                    store.transferBook(revealedDef.id, previewHeroId);
                    onToast(`${revealedDef.name} → ${heroesData[previewHeroId].name} 바로 전수 완료!`);
                  }}
                >
                  <img className="ico" src="./assets/ui/icons/up.png" alt="" />
                  {heroesData[previewHeroId].name}에게 바로 전수
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Action Dock */}
      <footer className="panel dock gacha-footer">
        <div className="gacha-footer-row">
          <button
            type="button"
            className="btn paper"
            onClick={() => {
              soundManager.play('ui');
              onGoBooks(revealedDef?.id);
            }}
          >
            <img className="ico" src="./assets/ui/icons/book.png" alt="" />
            비급 서가
          </button>
          <button
            type="button"
            className="btn gold"
            style={{ flex: 1 }}
            disabled={revealing || store.resources.tickets <= 0}
            onClick={handleDraw}
          >
            <img className="ico" src="./assets/ui/icons/scroll.png" alt="" />
            {revealing ? '서가 여는 중…' : `비급 뽑기 1회 (보유 ${store.resources.tickets}장)`}
          </button>
        </div>
      </footer>
    </div>
  );
}
