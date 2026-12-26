import booksData from '../../data/books.json';
import heroesData from '../../data/heroes.json';
import balance from '../../data/balance.json';
import type { BookState } from '../../engine/types';

const compactKo = new Intl.NumberFormat('ko-KR', {
  notation: 'compact',
  maximumFractionDigits: 1
});

export function formatAmount(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const n = Math.max(0, Math.floor(v));
  return n < 100000 ? n.toLocaleString('ko-KR') : compactKo.format(n);
}

export function formatPower(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const n = Math.max(0, Math.round(v));
  return n < 1000000 ? n.toLocaleString('ko-KR') : compactKo.format(n);
}

export function getBookEffectSummary(bookId: string, star: number): string {
  const def = booksData.find((b) => b.id === bookId);
  if (!def) return '';
  const mult = def.baseMult + (Math.max(1, star) - 1) * def.perStar;
  const pct = Math.round(mult * 100);
  switch (bookId) {
    case 'samjae':
      return `외공 ${pct}% 피해 · 파갑 대상 공격 시 후열 1명 관통${star >= 5 ? ' (5성 추가 +1명)' : ''}`;
    case 'maehwa':
      return `주변 최대 ${balance.combat.maehwaTargets}명에게 매화 연참 ${Math.round(mult * balance.combat.maehwaMult * 100)}% 피해${star >= 5 ? ' (확정 치명타)' : ''}`;
    case 'pagap':
      return `절기 ${pct}% 치명타 · 대상 방어력 60% 파갑 (${balance.combat.armorDuration + (star >= 5 ? 1 : 0)}초)`;
    case 'chuhon':
      return `절기 ${pct}%×${def.hits ?? 3}연타 · 파갑 적 적중 시 합공 추가 침 +1발`;
    case 'hoechun':
      return `생존 아군 전원 최대 체력 ${pct}% 회복 (최저 체력 +10%)`;
    case 'yuun':
      return `이동속도 +${pct}% · 전투 시작 ${balance.combat.yuunTime}초간 공속 +20%`;
    case 'geumgang':
      return `방어력 +40% · 받는 피해 ${pct}% 감소`;
    case 'jaha':
      return `외공 피해 +${pct}% · 외공 시전 시 내공 +${balance.combat.jahaMp + Math.max(0, star - 1)}`;
    default:
      return `위력 ${pct}%`;
  }
}

export function getBookComboHint(bookId: string): string | null {
  if (bookId === 'pagap') return '합공 시동 · 파갑 후 추혼침(+1발) 또는 삼재검법(후열 관통) 연계';
  if (bookId === 'chuhon') return '합공 연계 · 파갑권으로 방어가 깨진 적에게 추가 침 1발 발사';
  if (bookId === 'samjae') return '합공 연계 · 파갑권으로 방어가 깨진 적 뒤의 궁수까지 관통';
  return null;
}

export interface ComboLinkState {
  openerHeroId: number | null;
  exploiterHeroIds: number[];
  queuedComboReady: boolean;
}

export function analyzeComboLinks(books: Record<string, BookState>, queue: number[]): ComboLinkState {
  const openerHeroId = books.pagap?.owned && books.pagap.holder >= 0 ? books.pagap.holder : null;
  const exploiterHeroIds: number[] = [];
  if (books.chuhon?.owned && books.chuhon.holder >= 0) exploiterHeroIds.push(books.chuhon.holder);
  if (books.samjae?.owned && books.samjae.holder >= 0 && !exploiterHeroIds.includes(books.samjae.holder)) {
    exploiterHeroIds.push(books.samjae.holder);
  }

  let queuedComboReady = false;
  if (openerHeroId !== null && books.chuhon?.owned && books.chuhon.holder >= 0) {
    const oi = queue.indexOf(openerHeroId);
    const ei = queue.indexOf(books.chuhon.holder);
    if (oi >= 0 && ei > oi) queuedComboReady = true;
  }

  return { openerHeroId, exploiterHeroIds, queuedComboReady };
}

export function getHeroName(heroId: number): string {
  return heroesData[heroId]?.name ?? '제자';
}
