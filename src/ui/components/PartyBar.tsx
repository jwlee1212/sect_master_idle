import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import heroesData from '../../data/heroes.json';
import { analyzeComboLinks, getHeroName } from '../utils/format';
import { HeroPortrait } from './HeroPortrait';
import { ProgressBar } from './ProgressBar';

export function PartyBar({ engine, showToast }: { engine: BattleEngine; showToast: (msg: string) => void }) {
  const queue = useGameStore((s) => s.queue);
  const books = useGameStore((s) => s.books);
  const toggleQueue = useGameStore((s) => s.toggleQueue);

  const anyArmorBroken = engine.enemies.some((e) => !e.dead && engine.isEnemyArmorBroken(e));
  const comboLinks = analyzeComboLinks(books, queue);

  return (
    <div className="party-wrap">
      {(anyArmorBroken || comboLinks.queuedComboReady) && comboLinks.openerHeroId !== null && (
        <div className="combo-link-strip">
          <span>
            {anyArmorBroken
              ? '파갑 발동! 지금 연계 타격 가능'
              : `합공 예약 · ${getHeroName(comboLinks.openerHeroId)} → ${getHeroName(books.chuhon?.holder ?? 3)}`}
          </span>
          <span className="num">합공 {engine.combos.needle + engine.combos.pierce}회</span>
        </div>
      )}

      <div className="party-grid">
        {heroesData.map((h, i) => {
          const rh = engine.heroes[i];
          const qIdx = queue.indexOf(i);
          const eq = engine.getHeroBooks(i);
          const ready = Boolean(rh && !rh.dead && eq.ultimate && rh.mp >= 100);
          const isOpener = eq.ultimate === 'pagap';
          const isExploiter = eq.ultimate === 'chuhon' || eq.external === 'samjae';
          const comboLit = anyArmorBroken && isExploiter;
          const comboTag = comboLit ? '합공' : comboLinks.queuedComboReady && (isOpener || eq.ultimate === 'chuhon') ? '연계' : null;
          const frameRank = qIdx >= 0 ? 'ur' : ready ? 'sr' : isOpener || isExploiter ? 'r' : 'n';

          return (
            <button
              key={h.id}
              aria-label={`${h.name} 절기 예약`}
              aria-pressed={qIdx >= 0}
              type="button"
              className={`hero-slot ${rh?.dead ? 'dead' : ''} ${ready ? 'ready' : ''} ${qIdx >= 0 ? 'queued' : ''}`.trim()}
              onClick={() => {
                soundManager.play('ui');
                if (!eq.ultimate) {
                  showToast(`${h.name}에게 장착된 절기가 없습니다`);
                  return;
                }
                toggleQueue(i);
              }}
            >
              <HeroPortrait
                heroId={i}
                name={h.name}
                frameRank={frameRank}
                dead={Boolean(rh?.dead)}
                ultBookId={eq.ultimate}
                queueOrder={qIdx >= 0 ? qIdx + 1 : undefined}
                comboTag={comboTag}
              />
              <ProgressBar value={rh ? rh.hp : 100} max={rh ? Math.max(1, rh.maxHp) : 100} tone="hp" height={6} />
              <ProgressBar value={rh && eq.ultimate ? rh.mp : 0} max={100} tone="mp" height={5} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
