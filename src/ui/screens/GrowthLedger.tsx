import party from '../../engine/party';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { questList } from '../../store/quests';
import { useGameStore } from '../../store/gameStore';
import { combos, comboKeys, comboSources } from '../../engine/combos';
import books from '../../data/books.json';
import { GameButton } from '../components/GameButton';
import { GameIcon } from '../components/GameIcon';
import { ProgressBar } from '../components/ProgressBar';
import { soundManager } from '../../audio/soundManager';
import '../../styles/growth.css';

type Quest = ReturnType<typeof questList>[number];

export function GrowthLedger({
  children,
  go,
  openBook,
  toast
}: {
  children: ReactNode;
  go: (destination: Quest['destination']) => void;
  openBook: (id: string) => void;
  toast: (text: string) => void;
}) {
  const s = useGameStore();
  const [tab, setTab] = useState('성장 과제');
  const [history, setHistory] = useState(false);
  const quests = questList(s);
  const ready = quests.filter((q) => q.done && !q.claimed);
  const done = quests.filter((q) => q.done).length;
  const names = new Map(books.map((b) => [b.id, b.name]));
  function claim(id?: number) {
    const reward = s.claimQuests(id);
    if (reward.count === 0) return;
    soundManager.play('ui');
    toast(
      '과제 ' +
        reward.count +
        '건 · 수련치 +' +
        reward.xp +
        (reward.tickets ? ' · 뽑기권 +' + reward.tickets + '장' : '')
    );
  }
  return (
    <>
      <div className="ledger-tabs">
        {['성장 과제', '합공 도감', '전투 기록'].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={(e) => {
              setTab(name);
              if (name === '전투 기록') s.markGrowth('ledger');
              e.currentTarget.closest('.drawer-body')?.scrollTo(0, 0);
            }}
          >
            {name}
            {name === '성장 과제' && ready.length > 0 ? ' ' + ready.length : ''}
          </button>
        ))}
      </div>
      {tab === '전투 기록' ? (
        children
      ) : tab === '합공 도감' ? (
        <>
          <div className="scard-sub">
            실전 발견 {comboKeys.filter((k) => s.codex[k]).length}/{comboKeys.length} · 비급을 눌러 전수하세요.
          </div>
          {comboKeys.map((k) => {
            const c = combos[k];
            const equipped = (id: string) => s.books[id].holder >= 0;
            const sources = comboSources(k, s.books);
            const escort = party.find(h => h.trait === 'escort');
            const protectedByEscort = escort && (k === 'lotus' || (k === 'iron' && s.books.nahan.holder === escort.id));
            const linked = equipped(c.target) && (sources.some(equipped) || protectedByEscort);
            return (
              <section className="scard scard--col" key={k}>
                <div className="scard-title">
                  {c.name}
                  <span className={'tag ' + (linked ? 'tag-r' : 'tag-n')}>{linked ? '편성 중' : '미편성'}</span>
                  <span className="tag tag-gold">{s.codex[k]}회</span>
                </div>
                <div className="combo-books">
                  {sources.map((id, i) => (
                    <span key={id}>
                      {i > 0 && ' 또는 '}
                      <button onClick={() => openBook(id)}>
                        {names.get(id)}
                        {!c.sources.includes(id) && ' 5성'}
                      </button>
                    </span>
                  ))}
                  {escort && (k === 'iron' || k === 'lotus') && <span>또는 {escort.name}의 호위</span>}
                  <span>→</span>
                  <button onClick={() => openBook(c.target)}>{names.get(c.target)}</button>
                </div>
                <div className="scard-sub">{c.effect}</div>
              </section>
            );
          })}
        </>
      ) : (
        <>
          <div className="scard scard--accent">
            <div className="scard-col">
              <div className="scard-title">
                청운문 첫걸음 · {done}/{quests.length}
              </div>
              <ProgressBar value={done} max={quests.length} tone="stage" />
              <div className="scard-sub">순서에 상관없이 달성할 수 있어요.</div>
            </div>
            <GameButton variant="gold" size="sm" disabled={!ready.length} onClick={() => claim()}>
              모두 받기
            </GameButton>
          </div>
          {[...ready, ...quests.filter((q) => !q.done), ...(history ? quests.filter((q) => q.claimed) : [])].map(
            (q) => (
              <div className={'scard growth-row' + (q.done && !q.claimed ? ' ready' : '')} key={q.id}>
                <span className="growth-seal">{String(q.id).padStart(2, '0')}</span>
                <div className="scard-col">
                  <div className="scard-title">
                    {q.title}
                    {q.goal > 1 && (
                      <small className="num">
                        {q.current}/{q.goal}
                      </small>
                    )}
                  </div>
                  <div className="scard-sub growth-prize">
                    {q.locked && <span>1-{q.unlock} 돌파 후</span>}
                    <GameIcon name="nav/xp" size={15} /> 수련치 {q.xp}
                    {q.tickets > 0 && (
                      <>
                        <GameIcon name="scroll" size={14} /> 뽑기권 {q.tickets}장
                      </>
                    )}
                  </div>
                </div>
                <GameButton
                  variant={q.done ? 'gold' : 'paper'}
                  size="sm"
                  disabled={q.claimed}
                  onClick={(e) => {
                    if (q.done) claim(q.id);
                    else if (q.locked) go('stages');
                    else if (q.id === 9) {
                      setTab('합공 도감');
                      e.currentTarget.closest('.drawer-body')?.scrollTo(0, 0);
                    } else if (q.destination === 'ledger') {
                      s.markGrowth('ledger');
                      setTab('전투 기록');
                      e.currentTarget.closest('.drawer-body')?.scrollTo(0, 0);
                    } else go(q.destination);
                  }}
                >
                  {q.claimed ? '완료' : q.done ? '받기' : '이동'}
                </GameButton>
              </div>
            )
          )}
          {s.growth.claimed.length > 0 && (
            <GameButton variant="paper" onClick={() => setHistory(!history)}>
              {history ? '받은 과제 접기' : '받은 과제 보기 · ' + s.growth.claimed.length}
            </GameButton>
          )}
        </>
      )}
    </>
  );
}
