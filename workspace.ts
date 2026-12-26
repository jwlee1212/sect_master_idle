import { basename } from 'node:path';

const folder = basename(process.cwd());
export const portOffset = folder === 'cheongunmun-codex' ? 1 : folder === 'cheongunmun-antigravity' ? 2 : 0;
