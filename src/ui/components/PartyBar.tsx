import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import { comboTotal } from '../../engine/combos';
import heroesData from '../../engine/party';
import { analyzeComboLinks, getHeroName } from '../utils/format';
import { HeroPortrait } from './HeroPortrait';
import { ProgressBar } from './ProgressBar';

export function PartyBar({ engine, showToast }: { engine: BattleEngine; showToast: (msg: string) => void }) {
  const queue = useGameStore((s) => s.queue);
  const books = useGameStore((s) => s.books);
  const toggleQueue = useGameStore((s) => s.toggleQueue);

  const anyArmorBroken = engine.enemies.some((e) => !e.dead && engine.isEnemyArmorBroken(e));
  const comboLinks = analyzeComboLinks(books, queue);
  const wounded = engine.enemies.some((e) => !e.dead && e.wounds.length);
  const chain = engine.hasteUntil > engine.battleTime || engine.flurryUntil > engine.battleTime;
  const guarded = engine.heroes.some((h) => !h.dead && h.shieldHp > 0);
  const live = [
    anyArmorBroken && '파갑',
    wounded && '내상',
    chain && books.maehwa.holder >= 0 && '연격',
    guarded && (books.nahan.holder >= 0 || !comboLinks.queuedComboReady) && '호신'
  ]
    .filter(Boolean)
    .join(' · ');
  const exploiterId = books.chuhon?.holder !== undefined && books.chuhon.holder >= 0 ? books.chuhon.holder : 3;

  return (
    <div className="party-wrap">
      <div className={`combo-link-strip ${live ? 'live' : ''}`.trim()}>
        {live ? (
          <span>합공 기운 · {live}</span>
        ) : comboLinks.queuedComboReady && comboLinks.openerHeroId !== null ? (
          <span className="combo-chain-flow">
            <span>합공 연계</span>
            <span className="combo-chip">{getHeroName(comboLinks.openerHeroId)} · 파갑</span>
            <span className="combo-arrow">━━▶</span>
            <span className="combo-chip">{getHeroName(exploiterId)} · 추혼</span>
          </span>
        ) : (
          <span>합공 대기 · 초상화로 절기 예약</span>
        )}
        <span className="num">합공 {comboTotal(engine.combos)}회</span>
      </div>

      <div className="party-grid">
        {heroesData.map((h, i) => {
          const rh = engine.heroes[i];
          const qIdx = queue.indexOf(i);
          const eq = engine.getHeroBooks(i);
          const ready = Boolean(rh && !rh.dead && eq.ultimate && rh.mp >= 100);
          const isOpener = eq.ultimate === 'pagap';
          const isExploiter = eq.ultimate === 'chuhon' || eq.external === 'samjae';
          const comboLit =
            !rh?.dead &&
            ((anyArmorBroken && isExploiter) ||
              (eq.ultimate === 'cheonroe' && (anyArmorBroken || wounded)) ||
              (eq.ultimate === 'mancheon' && wounded) ||
              (eq.external === 'maehwa' && chain) ||
              (eq.external === 'nahan' && !!rh?.shieldHp) ||
              (eq.ultimate === 'hoechun' && guarded));
          const comboTag = comboLit
            ? '합공'
            : comboLinks.queuedComboReady && isOpener
              ? '시동'
              : comboLinks.queuedComboReady && eq.ultimate === 'chuhon'
                ? '연계'
                : null;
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
                nameOutside
                frameRank={frameRank}
                dead={Boolean(rh?.dead)}
                ultBookId={eq.ultimate}
                queueOrder={qIdx >= 0 ? qIdx + 1 : undefined}
                comboTag={comboTag}
              />
              <div className="hero-pod">
                <span className="hero-pod-name">{h.name}</span>
                <ProgressBar value={rh ? rh.hp : 100} max={rh ? Math.max(1, rh.maxHp) : 100} tone="hp" height={6} />
                <ProgressBar value={rh && eq.ultimate ? rh.mp : 0} max={100} tone={ready ? 'stage' : 'mp'} height={5} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
