import { combos, comboKeys, comboSources } from '../../engine/combos';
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

const percent = (value: number) => Math.round(100 * value) + '%';

export function getBookEffectSummary(bookId: string, star: number): string {
  const def = booksData.find((b) => b.id === bookId);
  if (!def) return '';
  const mult = def.baseMult + (Math.max(1, star) - 1) * def.perStar;
  const pct = percent(mult);
  const max = star >= balance.maxStar;
  const { effects: fx, combat } = balance;
  switch (bookId) {
    case 'samjae':
      return `외공 ${pct} 피해 · 파갑 대상 공격 시 후열 1명 관통${max ? ' (5성 추가 +1명)' : ''}`;
    case 'maehwa':
      return `주변 최대 ${combat.maehwaTargets}명에게 매화 연참 ${percent(mult * combat.maehwaMult)} 피해${max ? ' (확정 치명타)' : ''}`;
    case 'pagap':
      return `절기 ${pct} 치명타 · 방어력 ${percent(combat.armorReduction)} 파갑 ${combat.armorDuration + (max ? fx.pagap.extension : 0)}초${max ? ` · 주변 포함 최대 ${fx.pagap.targets}명` : ''}`;
    case 'chuhon':
      return `절기 ${pct}×${def.hits}연타 · 파갑 시 추가 침 +${max ? fx.chuhon.maxStarExtra : fx.chuhon.extra}발${max ? ' · 마지막 침 방어 무시' : ''}`;
    case 'hoechun':
      return `생존 아군 전원 최대 체력 ${pct} 회복 (최저 체력 +${percent(combat.healLowest)})${max ? ` · 매초 ${percent(fx.hoechun.regen)}씩 ${fx.hoechun.ticks}회 추가 회복` : ''}`;
    case 'yuun':
      return `이동속도 +${pct} · 시작 ${combat.yuunTime}초간 전원 공속 +${percent(combat.yuunAspd - 1)}${max ? ` · ${fx.yuun.interval}초마다 재발동` : ''}`;
    case 'geumgang':
      return `방어력 +${percent(combat.geumgangDef - 1)} · 받는 피해 ${pct} 감소 · 시작 후 ${fx.geumgang.interval}초마다 ${max ? '전원' : '전열'}에 체력 ${percent(fx.geumgang.shield)} 보호막 ${fx.geumgang.duration}초${max ? ` · 흡수량 ${percent(fx.geumgang.reflect)} 반사` : ''}`;
    case 'jaha':
      return `외공 피해 +${pct} · 외공 시전 시 내공 +${combat.jahaMp + Math.max(0, star - 1)}${max ? ` · 외공 재사용 ${percent(1 - combat.jahaCooldown)} 단축 · ${fx.jaha.casts}회 후 다음 외공 +${percent(fx.jaha.bonus)}` : ''}`;
    case 'nahan':
      return `외공 ${pct} 강타 · 보호막 보유 시 피해 +${percent(fx.nahan.guardBonus)}${max ? ` · 명중 후 체력 ${percent(fx.nahan.shield)} 보호막 ${fx.nahan.duration}초` : ''}`;
    case 'doksa':
      return `외공 ${pct} 피해 · 대상에게 내상 ${max ? fx.doksa.maxStarStacks : fx.doksa.stacks}중첩 부여 (${fx.wound.duration}초)`;
    case 'flash':
      return `쾌검 ${pct}×${fx.flash.hits}연타 · 치명 시 재사용 ${fx.flash.cooldownRefund}초 단축${max ? ' (연격 중 확정 치명)' : ''}`;
    case 'hanbing':
      return `직접 적중 시 ${pct} 확률로 내상 1중첩 · ${fx.wound.duration}초 유지${max ? ` · 내상 ${fx.hanbing.stacks}중첩 이상 적 공속 -${percent(fx.hanbing.attackSlow)}` : ''}`;
    case 'cheongmyeong':
      return `내공 회복·공격 절기 피해 +${pct}${max ? ` · 파갑 적 직접 처치 시 내공 +${fx.cheongmyeong.mpRefund}` : ''}`;
    case 'cheonma':
      return `직격 ${max ? fx.cheonma.maxStarHits : fx.cheonma.hits}회 후 ${fx.cheonma.duration}초간 공격 +${pct} · 공속 +${percent(fx.cheonma.attackSpeed)} · 흡혈 ${percent(fx.cheonma.lifeSteal)} · 외부 치유 ${percent(fx.cheonma.externalHeal)}${max ? ` · 주변 ${fx.cheonma.targets}명에 피해 ${percent(fx.cheonma.splash)} 복제` : ''}`;
    case 'budong':
      return `받는 피해 ${pct} 감소${max ? ` · 강타 후 ${fx.budong.duration}초간 추가 ${percent(fx.budong.guard)} 감소` : ''}`;
    case 'maehwa_step':
      return `일반 공격 회피 ${pct} · 회피 시 ${fx.maehwa_step.duration}초간 전원 평타·외공 추가타${max ? ` · 시작부터 ${fx.maehwa_step.interval}초마다 발동` : ''}`;
    case 'heogong':
      return `집결 이동 +${percent(fx.heogong.speed - 1)} · ${fx.heogong.duration}초 내 첫 직격 피해 +${pct}${max ? ` · 집결 시 근접 적 파갑 ${fx.heogong.armorDuration}초` : ''}`;
    case 'chilsung':
      return `치명 확률 +${pct} · 내상 적 직격 후 ${fx.chilsung.duration}초간 이동·공속 +${percent(fx.chilsung.speed)}${max ? ` · 치명 시 내상 ${fx.chilsung.extend}초 연장` : ''}`;
    case 'mancheon':
      return `전장 전체 ${pct} 암기 폭우 · 내상당 공격력 ${percent(fx.mancheon.perStack)} 추가 · ${max ? `내상 유지 및 주변 ${fx.mancheon.targets}명에 ${fx.mancheon.stacks}중첩` : '내상 소모'}`;
    case 'cheonroe':
      return `절기 ${pct} 낙뢰 일섬 · 대상 파갑·내상 종류당 피해 +${percent(fx.cheonroe.perType)}${max ? ` · 처치 시 내공 +${fx.cheonroe.mpRefund}` : ''}`;
    default:
      return `무공 위력 ${pct}`;
  }
}

export function getBookComboHint(bookId: string, books?: Record<string, BookState>): string | null {
  const lines = comboKeys
    .map((k) => ({ ...combos[k], sources: comboSources(k, books) }))
    .filter((combo) => combo.target === bookId || combo.sources.includes(bookId))
    .map((combo) => {
      const name = (id: string) => booksData.find((b) => b.id === id)?.name;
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
