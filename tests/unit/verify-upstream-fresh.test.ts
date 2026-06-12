import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, utimesSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkUpstreamFresh } from '../../scripts/verify-upstream-fresh.js';

const tempDirs: string[] = [];

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

function setMtime(file: string, ageDays: number): void {
  const now = Date.now() / 1000;
  const past = now - ageDays * 86400;
  utimesSync(file, past, past);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('checkUpstreamFresh', () => {
  it('passes when UPSTREAM_SHA was touched recently', () => {
    const d = freshDir('upfresh-');
    const sha = join(d, 'UPSTREAM_SHA');
    writeFileSync(sha, 'abc123\n');
    setMtime(sha, 1);
    const r = checkUpstreamFresh(sha, 21);
    expect(r.ok).toBe(true);
    expect(r.ageDays).toBeLessThan(2);
  });

  it('fails when UPSTREAM_SHA is older than the threshold', () => {
    const d = freshDir('upfresh-');
    const sha = join(d, 'UPSTREAM_SHA');
    writeFileSync(sha, 'old\n');
    setMtime(sha, 30);
    const r = checkUpstreamFresh(sha, 21);
    expect(r.ok).toBe(false);
    expect(r.ageDays).toBeGreaterThan(21);
  });

  it('returns a soft "missing" result when UPSTREAM_SHA does not exist', () => {
    const d = freshDir('upfresh-');
    const sha = join(d, 'UPSTREAM_SHA');
    const r = checkUpstreamFresh(sha, 21);
    expect(r.ok).toBe(false);
    expect(r.missing).toBe(true);
  });

  it('uses a 21-day default threshold', () => {
    const d = freshDir('upfresh-');
    const sha = join(d, 'UPSTREAM_SHA');
    writeFileSync(sha, 'x\n');
    setMtime(sha, 20);
    expect(checkUpstreamFresh(sha).ok).toBe(true);
    setMtime(sha, 22);
    expect(checkUpstreamFresh(sha).ok).toBe(false);
  });
});

describe('verify-upstream-fresh CLI script', () => {
  it('script file is on disk', () => {
    const scriptPath = join(process.cwd(), 'scripts/verify-upstream-fresh.ts');
    expect(existsSync(scriptPath)).toBe(true);
  });
});
