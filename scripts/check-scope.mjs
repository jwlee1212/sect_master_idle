import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const folder = basename(git('rev-parse', '--show-toplevel'));
const role = { 'cheongunmun-codex': 'codex', 'cheongunmun-antigravity': 'antigravity' }[folder];
const branch = git('branch', '--show-current');
if (!role || !branch.startsWith(role + '/')) {
  console.error('전용 폴더와 브랜치를 확인하세요.', folder, branch);
  process.exit(1);
}
const staged = process.argv.includes('--staged');
const files = new Set(git('diff', '--no-renames', '--name-only', '-z', ...(staged ? ['--cached'] : ['HEAD'])).split('\0').filter(Boolean));
if (!staged) {
  for (const file of git('ls-files', '-o', '--exclude-standard', '-z').split('\0')) if (file) files.add(file);
}
const paths = {
  codex: ['src/engine/', 'src/store/', 'src/services/', 'src/data/', 'src/ui/', 'src/audio/', 'tests/', 'e2e/', 'public/assets/audio/', 'docs/codex/'],
  antigravity: ['src/render/', 'src/styles/', 'public/assets/sprites/', 'public/assets/ui/', 'public/assets/fonts/', 'scripts/art/', 'docs/art/']
};
const individual = {codex: ['scripts/audio.mjs'], antigravity: ['scripts/atlas.mjs','scripts/build-ui-assets.mjs','scripts/doyun.mjs','scripts/trail.mjs']};
const blocked = [...files].filter(file => !paths[role].some(p => file.startsWith(p)) && !individual[role].includes(file));
if (blocked.length) {
  console.error('담당 범위 밖의 파일입니다. 통합 담당에게 전달하세요.', ...blocked);
  process.exit(1);
}
console.log(role, branch, files.size, '개 파일 검사 통과');
