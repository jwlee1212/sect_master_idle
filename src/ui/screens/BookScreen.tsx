import { useGameStore } from '../../store/gameStore';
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
  setSelectedBook
}: {
  showToast: (msg: string) => void;
  selectedBook: string;
  setSelectedBook: (id: string) => void;
}) {
  const store = useGameStore();
  const def = booksData.find((b) => b.id === selectedBook) ?? booksData[0];
  const bk = store.books[def.id];
  const upCost = bk.star * balance.starCost;
  const comboHint = getBookComboHint(def.id);
  const starPowerDelta = calcBookStarPowerDelta(
    { train: store.train, books: store.books, realm: store.realm },
    def.id
  );
  const canUpgrade = bk.owned && bk.star < balance.maxStar && store.resources.xp >= upCost;
  const willAffectQueue =
    def.category === 'ultimate' && bk.holder >= 0 && store.queue.includes(bk.holder);

  return (
    <>
      {/* Selected Book Detail Card */}
      <div className="scard scard--accent scard--col">
        <div className="book-detail-head">
          <span
            className={`frame ${def.rank.toLowerCase()}`}
            style={{ '--slot': '60px', '--tone': '#FFF3D1' } as React.CSSProperties}
          >
            <GameIcon name={BOOK_ICON[def.id] ?? 'book'} size={36} />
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
          </div>
        </div>

        <div className="book-effect-box">
          <div>
            <b>현재 효과:</b> {getBookEffectSummary(def.id, bk.star)}
          </div>
          {bk.star < balance.maxStar && (
            <div className="stat-up">
              <b>다음 {bk.star + 1}성:</b> {getBookEffectSummary(def.id, bk.star + 1)}
              {starPowerDelta > 0 ? ` (전투력 +${formatPower(starPowerDelta)})` : ''}
            </div>
          )}
          {comboHint && <div className="book-combo-hint">{comboHint}</div>}
        </div>

        {bk.owned ? (
          <>
            {willAffectQueue && (
              <div className="book-warn">
                전수 안내 · 절기 담당자가 바뀌면 관련된 두 제자의 절기 예약이 자동으로 정리됩니다.
              </div>
            )}
            <div className="transfer-grid">
              {heroesData.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`transfer-hero-btn ${bk.holder === h.id ? 'eq' : ''}`}
                  onClick={() => {
                    soundManager.play('ui');
                    if (!store.transferBook(def.id, h.id)) return;
                    showToast(`${def.name} → ${h.name} 전수 완료!`);
                  }}
                >
                  <HeroPortrait heroId={h.id} frameRank={bk.holder === h.id ? 'ur' : 'n'} size={32} />
                  <span>
                    {h.name}
                    {bk.holder === h.id ? ' ✓' : ''}
                  </span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
              <GameButton
                variant="jade"
                size="sm"
                recommended={canUpgrade}
                disabled={!canUpgrade}
                className="num"
                onClick={() => {
                  if (store.upgradeBook(def.id)) {
                    soundManager.play('combo');
                    showToast(`${def.name} ${bk.star + 1}성 달성!`);
                  }
                }}
              >
                {bk.star >= balance.maxStar ? '최대 5성' : `숙련 강화 (수련치 ${upCost})`}
              </GameButton>
            </div>
          </>
        ) : (
          <div className="book-warn">미보유 비급 · 상단 [뽑기] 버튼으로 장경각에서 획득할 수 있습니다.</div>
        )}
      </div>

      {/* 2-Column Collectible Book Grid */}
      <div className="book-grid">
        {booksData.map((b) => {
          const st = store.books[b.id];
          const upReady = st.owned && st.star < balance.maxStar && store.resources.xp >= st.star * balance.starCost;
          return (
            <button
              key={b.id}
              type="button"
              className={`book-card ${b.id === selectedBook ? 'selected' : ''} ${st.owned ? '' : 'unowned'}`.trim()}
              onClick={() => {
                soundManager.play('ui');
                setSelectedBook(b.id);
              }}
            >
              <span
                className={`frame ${b.rank.toLowerCase()}`}
                style={{ '--slot': '44px', '--edge': '4px', '--tone': '#FFF3D1' } as React.CSSProperties}
              >
                <GameIcon name={BOOK_ICON[b.id] ?? 'book'} size={26} />
              </span>
              <div className="scard-col">
                <div className="scard-title" style={{ fontSize: 12.5 }}>
                  <span>{b.name}</span>
                </div>
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  <span className={`tag tag-${b.rank.toLowerCase()}`}>{b.rank}</span>
                  <span className="tag">{CAT_KR[b.category]}</span>
                </div>
                <div className="scard-sub" style={{ fontSize: 10.5 }}>
                  {st.owned ? `${'★'.repeat(st.star)} · ` : ''}
                  {st.holder >= 0 ? `${heroesData[st.holder].name}` : st.owned ? '보관 중' : '미보유'}
                </div>
              </div>
              {upReady && <span className="nbadge nbadge--dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </>
  );
}
