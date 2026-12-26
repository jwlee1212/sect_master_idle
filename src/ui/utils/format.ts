import { combos } from '../../engine/combos';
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
      return `이동속도 +${pct}% · 시작 ${balance.combat.yuunTime}초간 전원 공속 +20%${star === 5 ? ' · 10초마다 재발동' : ''}`;
    case 'geumgang':
      return `방어력 +40% · 받는 피해 ${pct}% 감소 · 시작 후 12초마다 ${star === 5 ? '전원' : '전열'}에 체력 15% 보호막 5초`;
    case 'jaha':
      return `외공 피해 +${pct}% · 외공 시전 시 내공 +${balance.combat.jahaMp + Math.max(0, star - 1)}`;
    case 'nahan':
      return `외공 ${pct}% 강타 · 보호막 보유 시 피해 +30%${star >= 5 ? ' (5성 호신 보호막)' : ''}`;
    case 'doksa':
      return `외공 ${pct}% 피해 · 대상에게 내상 ${star >= 5 ? 3 : 2}중첩 부여 (6초)`;
    case 'flash':
      return `쾌검 ${pct}%×4연타 · 치명타 시 재사용 1초 단축${star >= 5 ? ' (연격 중 확정 치명)' : ''}`;
    case 'hanbing':
      return `직접 적중 시 ${pct}% 확률로 내상 1중첩 · 6초 유지`;
    case 'cheongmyeong':
      return `내공 회복·공격 절기 피해 +${pct}%${star === 5 ? ' · 파갑 적 직접 처치 시 내공 +25' : ''}`;
    case 'cheonma':
      return `직격 ${star === 5 ? 15 : 20}회 후 10초간 공격 +${pct}% · 공속 +30% · 흡혈 10% · 외부 치유 절반${star === 5 ? ' · 주변 2명에 피해 40% 복제' : ''}`;
    case 'budong':
      return `받는 피해 ${pct}% 감소${star === 5 ? ' · 강타 후 3초간 추가 30% 감소' : ''}`;
    case 'maehwa_step':
      return `일반 공격 회피 ${pct}% · 회피 시 4초간 전원 평타·외공 추가타${star === 5 ? ' · 시작부터 8초마다 발동' : ''}`;
    case 'heogong':
      return `집결 이동 +60% · 3초 내 첫 직격 피해 +${pct}%${star === 5 ? ' · 집결 시 근접 적 파갑 3초' : ''}`;
    case 'chilsung':
      return `치명 확률 +${pct}% · 내상 적 직격 후 3초간 이동·공속 +15%${star === 5 ? ' · 치명 시 2초 연장' : ''}`;
    case 'mancheon':
      return `전장 전체 ${pct}% 암기 폭우 · 내상당 공격력 18% 추가 · ${star === 5 ? '내상 유지 및 주변 2명에 3중첩' : '내상 소모'}`;
    case 'cheonroe':
      return `절기 ${pct}% 낙뢰 일섬 · 대상 파갑·내상 종류당 피해 +35%${star === 5 ? ' · 처치 시 내공 +40' : ''}`;
    default:
      return `무공 위력 ${pct}%`;
  }
}

export function getBookComboHint(bookId: string): string | null {
  const lines = Object.values(combos).filter(combo => combo.target === bookId || combo.sources.includes(bookId))
    .map(combo => {
      const name = (id: string) => booksData.find(b => b.id === id)?.name;
      const other = combo.target === bookId ? combo.sources.map(name).join(' 또는 ') : name(combo.target);
      return combo.name + ' · ' + other + ' 연계 · ' + combo.effect;
    });
  return lines.length ? lines.join(' / ') : null;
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
