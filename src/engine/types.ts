import type { ComboCounts } from './combos';
export type GrowthEvent = 'transfer' | 'queue' | 'formation' | 'rally' | 'ledger' | 'compared';
export type GrowthState = Record<GrowthEvent, boolean> & {
  draws: number;
  claimed: number[];
  equippedPeak: number;
};

export type BookCategory = 'external' | 'internal' | 'footwork' | 'ultimate';
export type BookRank = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
export type FormationType = 'front' | 'spread';

export interface HeroDef {
  id: number;
  name: string;
  color: string;
  hp: number;
  atk: number;
  def: number;
  aspd: number;
  range: number;
  mpRate: number;
  trait: string;
  traitName: string;
}

export interface BookState {
  owned: boolean;
  star: number;
  holder: number; // -1 if unequipped
}

export interface SaveDataV1 {
  version: 1;
  savedAt: number;
  resources: { silver: number; xp: number; tickets: number; debt: number };
  realm: number;
  train: { sword: number; hp: number; qi: number };
  stage: { current: number; maxCleared: number; autoChallenge: boolean };
  formation: FormationType;
  queue: number[];
  books: Record<string, BookState>;
  codex: ComboCounts;
  growth: GrowthState;
  patrol: { lastSettledAt: number; silverFrac: number; xpFrac: number };
}

export interface Loadout {
  holders: Record<string, number>;
  formation: FormationType;
  queue: number[];
  repeat: boolean;
  autoUlt: boolean;
}
export interface GameSave extends SaveDataV1 {
  stage: SaveDataV1['stage'] & { cleared: number[]; patrolMode: boolean };
  repeat: boolean;
  autoUlt: boolean;
  presets: (Loadout | null)[];
}
