import { describe, it, expect, afterEach } from 'vitest';
import { ensureNotice, verifyAttribution, extractAttribution } from '../../src/lib/attribution.js';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tempDirs: string[] = [];

function makeDesign(dir: string, slug: string, attribution?: string) {
  const sub = join(dir, slug);
  mkdirSync(sub, { recursive: true });
  const attr = attribution ? `\n\nAttribution: ${attribution}\n` : '';
  writeFileSync(
    join(sub, 'DESIGN.md'),
    `---
name: ${slug}
description: x
category: x
tags: [a]
---
# body${attr}`,
  );
}

function freshDir(prefix: string): string {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
});

describe('attribution', () => {
  it('writes NOTICE with attribution block when present in DESIGN.md', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'linear', '© Linear, MIT');
    ensureNotice(dir);
    const n = readFile(join(dir, 'linear', 'NOTICE'));
    expect(n).toContain('© Linear, MIT');
    expect(n).toContain('awesome-design-md');
  });

  it('writes fallback NOTICE when no attribution block', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'noattr');
    ensureNotice(dir);
    const n = readFile(join(dir, 'noattr', 'NOTICE'));
    expect(n).toContain('awesome-design-md');
    expect(n).toContain('MIT');
  });

  it('is idempotent', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'idem');
    ensureNotice(dir);
    const a = readFile(join(dir, 'idem', 'NOTICE'));
    ensureNotice(dir);
    const b = readFile(join(dir, 'idem', 'NOTICE'));
    expect(a).toBe(b);
  });

  it('verifyAttribution reports missing', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'a');
    makeDesign(dir, 'b');
    ensureNotice(dir);
    rmSync(join(dir, 'a', 'NOTICE'));
    const r = verifyAttribution(dir);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(['a']);
  });

  it('verifyAttribution returns ok=true when every design has a NOTICE', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'x');
    makeDesign(dir, 'y');
    ensureNotice(dir);
    expect(verifyAttribution(dir)).toEqual({ ok: true, missing: [] });
  });

  it('extractAttribution returns the attribution string from a DESIGN.md', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'linear', '© Linear, MIT');
    expect(extractAttribution(join(dir, 'linear', 'DESIGN.md'))).toBe('© Linear, MIT');
  });

  it('extractAttribution returns undefined when DESIGN.md has no attribution line', () => {
    const dir = freshDir('attr-');
    makeDesign(dir, 'noattr');
    expect(extractAttribution(join(dir, 'noattr', 'DESIGN.md'))).toBeUndefined();
  });

  it('extractAttribution returns undefined when DESIGN.md does not exist', () => {
    const dir = freshDir('attr-');
    expect(extractAttribution(join(dir, 'missing', 'DESIGN.md'))).toBeUndefined();
  });
});

function readFile(path: string): string {
  return readFileSync(path, 'utf8');
}
