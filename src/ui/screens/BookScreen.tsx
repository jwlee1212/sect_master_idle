import { RECOMMEND_DISCIPLE } from '../utils/recommend';
import { useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { masteryCost } from '../../store/economy';
import { soundManager } from '../../audio/soundManager';
import heroesData from '../../data/heroes.json';
import balance from '../../data/balance.json';
import booksData from '../../data/books.json';
import { calcBookStarPowerDelta } from '../../engine/combatPower';
import { BOOK_ICON, CAT_KR } from '../components/art';
import { formatPower, getBookComboHint, getBookEffectSummary } from '../utils/format';
import { GameButton } from '../components/GameButton';
import { GameIcon } from '../components/GameIcon';
import { HeroPortrait } from '../components/HeroPortrait';

export function BookScreen({
  showToast,
  selectedBook,
  setSelectedBook,
  newBookIds = []
}: {
  showToast: (msg: string) => void;
  selectedBook: string;
  setSelectedBook: (id: string) => void;
  newBookIds?: string[];
}) {
  const store = useGameStore();
  const [filter, setFilter] = useState('all');
  const def = booksData.find((b) => b.id === selectedBook) ?? booksData[0];
  const bk = store.books[def.id];
  const upCost = masteryCost(def.id, bk.star);
  const comboHint = getBookComboHint(def.id, store.books);
  const rec = RECOMMEND_DISCIPLE[def.id];
  const starPowerDelta = calcBookStarPowerDelta(
    { train: store.train, books: store.books, realm: store.realm },
    def.id
  );
  const canUpgrade = bk.owned && bk.star < balance.maxStar && store.resources.xp >= upCost;
  const willAffectQueue =
    def.category === 'ultimate' && store.queue.length > 0;

  const findEquippedInCategory = (heroId: number, category: string) => {
    for (const item of booksData) {
      if (item.category !== category || item.id === def.id) continue;
      const st = store.books[item.id];
      if (st?.owned && st.holder === heroId) return item.name;
    }
    return null;
  };

  return (
    <>
      {/* Selected Martial Arts Tome Showcase Card */}
      <div className="scard scard--accent scard--col">
        <div className="book-detail-head">
          <span
            className={`frame ${def.rank.toLowerCase()} book-cover-frame`}
            style={{ '--tone': '#FFF6DF' } as React.CSSProperties}
          >
            <GameIcon name={BOOK_ICON[def.id] ?? 'nav/books'} size={46} />
          </span>
          <div className="scard-col">
            <div className="scard-title">
              <span>{def.name}</span>
              <span className={`tag tag-${def.rank.toLowerCase()}`}>{def.rank}</span>
              <span className="tag">{CAT_KR[def.category]}</span>
              {def.comboTag && (
                <span className="tag tag-combo">{def.comboTag === 'opener' ? '합공 시동' : '합공 연계'}</span>
              )}
            </div>
            <div className="book-stars">
              {'★'.repeat(bk.star)}
              {'☆'.repeat(balance.maxStar - bk.star)}
            </div>
            {rec && (
              <div className="book-meta-row">
                <span className="book-rec-pill">
                  추천 전수: {heroesData[rec.heroId].name} · {rec.tip}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="book-effect-box">
          <div>
            <b>현재 효과:</b> {getBookEffectSummary(def.id, bk.star)}
          </div>
          {bk.star < balance.maxStar && (
            <div className="stat-up">
              <b>다음 {bk.star + 1}성:</b> {getBookEffectSummary(def.id, bk.star + 1)}
              {starPowerDelta > 0 ? ` (전투력 +${formatPower(starPowerDelta)} ▲)` : ''}
            </div>
          )}
          {comboHint && <div className="book-combo-hint">{comboHint}</div>}
        </div>

        {bk.owned ? (
          <>
            {willAffectQueue && (
              <div className="book-warn">
                절기 담당자가 변경되면 관련된 두 제자의 절기 예약이 자동으로 정리됩니다.
              </div>
            )}
            <div className="transfer-grid">
              {heroesData.map((h) => {
                const isHolder = bk.holder === h.id;
                const isRec = rec?.heroId === h.id;
                const replacing = findEquippedInCategory(h.id, def.category);
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={`transfer-hero-btn ${isHolder ? 'eq' : ''} ${isRec ? 'rec' : ''}`.trim()}
                    onClick={() => {
                      soundManager.play('ui');
                      if (!store.transferBook(def.id, h.id)) return;
                      showToast(
                        replacing
                          ? `${h.name}: ${replacing} 해제 → ${def.name} 전수!`
                          : `${def.name} → ${h.name} 전수 완료!`
                      );
                    }}
                  >
                    <HeroPortrait heroId={h.id} frameRank={isHolder ? 'ur' : isRec ? 'sr' : 'n'} size={34} />
                    <span>
                      {h.name}
                      {isHolder ? ' ✓' : ''}
                    </span>
                    <small style={{ fontSize: 9, opacity: 0.82 }}>
                      {isHolder ? '장착 중' : replacing ? `${replacing} 교체` : isRec ? '추천' : `${CAT_KR[def.category]} 빈칸`}
                    </small>
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <span className="scard-sub num">
                보유 수련치: <b>{store.resources.xp.toLocaleString()}</b>
              </span>
              <GameButton
                variant="jade"
                size="sm"
                recommended={canUpgrade}
                disabled={!canUpgrade}
                className="num"
                onClick={() => {
                  if (store.upgradeBook(def.id)) {
                    soundManager.play('combo');
                    showToast(`${def.name} ${bk.star + 1}성 숙련 달성!`);
                  }
                }}
              >
                {bk.star >= balance.maxStar ? '최대 5성 달성' : `숙련 강화 (수련치 ${upCost})`}
              </GameButton>
            </div>
          </>
        ) : (
          <div className="book-warn">미보유 비급 · 상단 [장경각 뽑기] 버튼에서 비급을 획득할 수 있습니다.</div>
        )}
      </div>

      {/* 2-Column Collectible Martial Arts Tome Shelf */}
      <div className="scard-title">소장 비급 {booksData.filter(b => store.books[b.id].owned).length}/{booksData.length}종</div>
      <div className="shelf-filter">
        {['all', ...Object.keys(CAT_KR)].map(category => (
          <button key={category} aria-pressed={category === filter} onClick={() => setFilter(category)}>
            {CAT_KR[category] ?? '전체'}
          </button>
        ))}
      </div>
      <div className="book-grid">
        {booksData.filter(b => filter === 'all' || b.category === filter).map((b) => {
          const st = store.books[b.id];
          const upReady = st.owned && st.star < balance.maxStar && store.resources.xp >= masteryCost(b.id, st.star);
          const isNew = newBookIds.includes(b.id);
          const rankLow = b.rank.toLowerCase();
          return (
            <button
              key={b.id}
              type="button"
              className={`book-card book-card--${rankLow} ${b.id === selectedBook ? 'selected' : ''} ${st.owned ? '' : 'unowned'}`.trim()}
              onClick={event => {
                soundManager.play('ui');
                setSelectedBook(b.id);
                event.currentTarget.closest('.drawer-body')?.scrollTo(0, 0);
              }}
            >
              <span
                className={`frame ${rankLow}`}
                style={{ '--slot': '48px', '--edge': '4px', '--tone': '#FFF7E0' } as React.CSSProperties}
              >
                <GameIcon name={BOOK_ICON[b.id] ?? 'nav/books'} size={34} />
              </span>
              <div className="scard-col">
                <div className="scard-title" style={{ fontSize: 13 }}>
                  <span>{b.name}</span>
                  {isNew && <span className="tag tag-combo">NEW</span>}
                </div>
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  <span className={`tag tag-${rankLow}`}>{b.rank}</span>
                  <span className="tag">{CAT_KR[b.category]}</span>
                </div>
                {st.holder >= 0 ? (
                  <div className="book-holder-chip">
                    <HeroPortrait heroId={st.holder} size={16} frameRank="sr" />
                    <span>
                      {heroesData[st.holder].name} · {'★'.repeat(st.star)}
                    </span>
                  </div>
                ) : (
                  <div className="scard-sub" style={{ fontSize: 10.5 }}>
                    {st.owned ? `${'★'.repeat(st.star)} · 서가 보관` : '미보유'}
                  </div>
                )}
              </div>
              {upReady && <span className="nbadge nbadge--dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </>
  );
}
