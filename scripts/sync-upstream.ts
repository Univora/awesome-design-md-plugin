import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'VoltAgent/awesome-design-md';
const REF = 'main';
const ROOT = 'sources/upstream/awesome-design-md';
const TMP = `${ROOT}.tmp`;

function sh(cmd: string): string {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

sh(`git clone --depth 1 --filter=blob:none --sparse https://github.com/${REPO}.git ${TMP}`);
sh(`git -C ${TMP} sparse-checkout set design-md`);

const srcTree = sh(`git -C ${TMP} ls-tree -r HEAD --name-only`)
  .split('\n')
  .filter(p => p.startsWith('design-md/'));

const targetRoot = join(process.cwd(), ROOT);
if (existsSync(targetRoot)) rmSync(targetRoot, { recursive: true, force: true });
mkdirSync(targetRoot, { recursive: true });

for (const rel of srcTree) {
  const target = join(targetRoot, rel.replace(/^design-md\//, ''));
  mkdirSync(join(target, '..'), { recursive: true });
  const content = sh(`git -C ${TMP} show HEAD:${rel}`);
  writeFileSync(target, content);
}

const sha = sh(`git -C ${TMP} rev-parse HEAD`);
writeFileSync(join(targetRoot, 'UPSTREAM_SHA'), sha + '\n');

rmSync(TMP, { recursive: true, force: true });
console.log(`Synced ${srcTree.length} files from ${REPO}@${sha.slice(0, 7)}`);
