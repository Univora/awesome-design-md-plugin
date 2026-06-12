import { describe, it, expect } from 'vitest';
import {
  DesignFrontmatterSchema,
  parseFrontmatter,
  type DesignFrontmatter,
} from '../../src/lib/schema.js';

const SAMPLE = `---
version: 1
name: Acme
description: |
  Acme is a fictional brand.
  CTAs are subtle: a near-black.
colors:
  primary: "#000000"
typography:
  body: Inter
rounded: 4
spacing: 8
components: button card
---
# Body
markdown content
`;

describe('schema', () => {
  it('parses a well-formed frontmatter with all 7 known fields', () => {
    const { meta, body, warnings } = parseFrontmatter(SAMPLE);
    expect(warnings).toEqual([]);
    const parsed: DesignFrontmatter = DesignFrontmatterSchema.parse(meta);
    expect(parsed.name).toBe('Acme');
    expect(parsed.version).toBe('1');
    expect(typeof parsed.description).toBe('string');
    expect(body.trim()).toBe('# Body\nmarkdown content');
  });

  it('rejects frontmatter missing the required name field', () => {
    const metaMissingName = { version: '1', description: 'no name here' };
    const result = DesignFrontmatterSchema.safeParse(metaMissingName);
    expect(result.success).toBe(false);
    // The validating wrapper should throw on the same input, surfacing
    // the validation failure to callers instead of returning garbage.
    const raw = `---
version: 1
description: no name here
---
body
`;
    expect(() => parseFrontmatter(raw)).toThrow();
  });

  it('passes unknown top-level keys through and surfaces a warning per key', () => {
    const raw = `---
name: Acme
experimental_thing: yes
future_flag: hello
---
body
`;
    const { meta, warnings } = parseFrontmatter(raw);
    const parsed = DesignFrontmatterSchema.parse(meta) as DesignFrontmatter & {
      experimental_thing?: unknown;
      future_flag?: unknown;
    };
    expect(parsed.experimental_thing).toBe('yes');
    expect(parsed.future_flag).toBe('hello');
    expect(warnings).toContain('unknown frontmatter key: experimental_thing');
    expect(warnings).toContain('unknown frontmatter key: future_flag');
  });

  it('handles malformed YAML gracefully without throwing', () => {
    // Unmatched quote; the lenient parser may still extract `name` or return empty meta.
    const raw = `---
name: "unterminated
description: oops
---
body
`;
    let meta: Record<string, unknown> = {};
    let body = '';
    let threw = false;
    try {
      const r = parseFrontmatter(raw);
      meta = r.meta;
      body = r.body;
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    // Either name is missing (validation would reject) or present (validation passes);
    // what matters is graceful handling, not the verdict.
    if (typeof meta.name === 'string' && meta.name.length > 0) {
      const result = DesignFrontmatterSchema.safeParse(meta);
      expect(result.success).toBe(true);
    } else {
      const result = DesignFrontmatterSchema.safeParse(meta);
      expect(result.success).toBe(false);
    }
    expect(typeof body).toBe('string');
  });

  it('returns body verbatim, including the empty-body case', () => {
    const withBody = `---
name: Acme
---
# heading
paragraph
`;
    const noBody = `---
name: Acme
---
`;
    const r1 = parseFrontmatter(withBody);
    const r2 = parseFrontmatter(noBody);
    expect(r1.body.trim()).toBe('# heading\nparagraph');
    expect(r2.body).toBe('');
  });

  it('emits one warning per unknown top-level key when several are present', () => {
    const raw = `---
name: Acme
unknown_a: 1
unknown_b: 2
unknown_c: 3
known_extra: ok
---
body
`;
    const { warnings } = parseFrontmatter(raw);
    expect(warnings).toContain('unknown frontmatter key: unknown_a');
    expect(warnings).toContain('unknown frontmatter key: unknown_b');
    expect(warnings).toContain('unknown frontmatter key: unknown_c');
    expect(warnings).toContain('unknown frontmatter key: known_extra');
    expect(warnings).toHaveLength(4);
  });
});
