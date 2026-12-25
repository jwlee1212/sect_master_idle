import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import type { BattleEngine } from '../../engine/battleEngine';
import heroesData from '../../data/heroes.json';
import { PORTRAIT_BG, PORTRAIT_POS } from './art';
export function PartyBar({ engine, showToast }: { engine: BattleEngine; showToast: (msg: string) => void }) {
  const store = useGameStore();
  const anyArmorBroken = engine.enemies.some((e) => !e.dead && engine.isEnemyArmorBroken(e));
  return (
    <div className="party-grid">
      {heroesData.map((h, i) => {
        const rh = engine.heroes[i];
        const qIdx = store.queue.indexOf(i);
        const eq = engine.getHeroBooks(i);
        const ready = Boolean(rh && !rh.dead && eq.ultimate && rh.mp >= 100);
        const comboLit = anyArmorBroken && (eq.ultimate === 'chuhon' || eq.external === 'samjae');
        const frameRank = qIdx >= 0 ? 'ur' : ready ? 'sr' : 'n';
        return (
          <button
            key={h.id}
            aria-label={h.name + ' 절기 예약'}
            aria-pressed={qIdx >= 0}
            type="button"
            className={`hero-slot ${rh?.dead ? 'dead' : ''}`}
            onClick={() => {
              soundManager.play('ui');
              if (!eq.ultimate) {
                showToast(`${h.name}에게 장착된 절기가 없습니다`);
                return;
              }
              store.toggleQueue(i);
            }}
          >
            {qIdx >= 0 && <span className="q-badge num">{qIdx + 1}</span>}
            {comboLit && <span className="combo-pip">합</span>}
            <span className={`frame ${frameRank}`} style={{ '--tone': PORTRAIT_BG[i] } as React.CSSProperties}>
              <span className="face" style={{ backgroundPosition: `${PORTRAIT_POS[i][0]} ${PORTRAIT_POS[i][1]}` }} />
              <span className="hero-nm">{h.name}</span>
            </span>
            <span
              className="meter"
              style={{ '--value': `${rh ? (rh.hp / Math.max(1, rh.maxHp)) * 100 : 100}%` } as React.CSSProperties}
            >
              <span />
            </span>
            <span
              className="meter mp"
              style={{ '--value': `${rh && eq.ultimate ? rh.mp : 0}%` } as React.CSSProperties}
            >
              <span />
            </span>
          </button>
        );
      })}
    </div>
  );
}
