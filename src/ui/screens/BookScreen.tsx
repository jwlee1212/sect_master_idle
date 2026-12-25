import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import heroesData from '../../data/heroes.json';
import balance from '../../data/balance.json';
import booksData from '../../data/books.json';
import { BOOK_ICON, CAT_KR } from '../components/art';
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
                    if (!store.transferBook(def.id, h.id)) return;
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
                disabled={bk.star >= balance.maxStar || store.resources.xp < upCost}
                onClick={() => {
                  if (store.upgradeBook(def.id)) {
                    soundManager.play('combo');
                    showToast(`${def.name} ${bk.star + 1}성 달성!`);
                  }
                }}
              >
                {bk.star >= balance.maxStar ? '최대 5성' : `숙련 강화 (수련치 ${upCost})`}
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
}
