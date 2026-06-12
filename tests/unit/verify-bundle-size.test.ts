import { describe, it, expect } from 'vitest';
import { checkBundleSizeDelta } from '../../scripts/verify-bundle-size.js';

describe('checkBundleSizeDelta', () => {
  it('passes when sources/ growth is under the 20% threshold', () => {
    const r = checkBundleSizeDelta({ previousFiles: 10, currentFiles: 11, maxGrowthPct: 20 });
    expect(r.ok).toBe(true);
    expect(r.growthPct).toBeCloseTo(10, 5);
  });

  it('passes at exactly the 20% threshold (boundary)', () => {
    const r = checkBundleSizeDelta({ previousFiles: 10, currentFiles: 12, maxGrowthPct: 20 });
    expect(r.ok).toBe(true);
  });

  it('fails when sources/ growth exceeds the 20% threshold', () => {
    const r = checkBundleSizeDelta({ previousFiles: 10, currentFiles: 15, maxGrowthPct: 20 });
    expect(r.ok).toBe(false);
    expect(r.growthPct).toBeCloseTo(50, 5);
  });

  it('reports 0% growth when file counts are equal', () => {
    const r = checkBundleSizeDelta({ previousFiles: 100, currentFiles: 100, maxGrowthPct: 20 });
    expect(r.ok).toBe(true);
    expect(r.growthPct).toBe(0);
  });

  it('handles a 0-file previous state (treats any nonzero current as 100%+ growth)', () => {
    const r = checkBundleSizeDelta({ previousFiles: 0, currentFiles: 5, maxGrowthPct: 20 });
    expect(r.ok).toBe(false);
    expect(r.growthPct).toBe(Infinity);
  });

  it('uses a 20% default threshold', () => {
    const yes = checkBundleSizeDelta({ previousFiles: 10, currentFiles: 12 });
    expect(yes.ok).toBe(true);
    const no = checkBundleSizeDelta({ previousFiles: 10, currentFiles: 13 });
    expect(no.ok).toBe(false);
  });
});
