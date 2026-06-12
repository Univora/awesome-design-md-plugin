/**
 * Minimal YAML-frontmatter parser tuned to upstream DESIGN.md shape.
 *
 * The upstream frontmatter has a small, known set of top-level keys
 * (version, name, description, colors, typography, ...). The values are
 * either:
 *   - a quoted string
 *   - a single-line unquoted scalar
 *   - a block (indented multi-line text)
 *
 * The catch: some upstream `description:` values are unquoted multi-line
 * scalars where continuation lines are indented by exactly 2 spaces and
 * contain colons. js-yaml@3 and `yaml@2` both refuse to parse these
 * (e.g. elevenlabs' description has "CTAs are subtle: a near-black").
 *
 * We don't need full YAML for buildCatalog — only `name` and
 * `description` (per spec §6.1 DesignMeta). A targeted line-based parser
 * is more robust here than dragging in a heavier YAML mode.
 */
export function parseFrontmatter(raw: string): { meta: Record<string, unknown>; body: string } {
  const text = raw.startsWith('﻿') ? raw.slice(1) : raw;
  const openMatch = /^---\s*\r?\n/.exec(text);
  if (!openMatch) return { meta: {}, body: text };
  const afterOpen = openMatch.index + openMatch[0].length;
  const rest = text.slice(afterOpen);
  const lines = rest.split(/\r?\n/);
  let closeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = (lines[i] ?? '').trim();
    if (t === '---' || t === '...') {
      closeIdx = i;
      break;
    }
  }
  if (closeIdx === -1) return { meta: {}, body: text };
  const fmLines = lines.slice(0, closeIdx);
  const body = lines.slice(closeIdx + 1).join('\n');

  const meta: Record<string, unknown> = {};
  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i] ?? '';
    // Top-level key: no leading whitespace, contains a colon.
    const keyMatch = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/.exec(line);
    if (!keyMatch) {
      i++;
      continue;
    }
    const key = keyMatch[1]!;
    const tail = keyMatch[2] ?? '';
    if (tail === '' || tail === '|' || tail === '>' || tail === '|+' || tail === '|-') {
      // Block scalar: gather indented continuation lines.
      const valueLines: string[] = [];
      i++;
      while (i < fmLines.length) {
        const next = fmLines[i] ?? '';
        if (next === '' || /^\s/.test(next)) {
          valueLines.push(next.replace(/^\s{2}/, ''));
          i++;
        } else {
          break;
        }
      }
      meta[key] = valueLines.join('\n').trim();
      continue;
    }
    if (tail === '|' || tail === '>') {
      i++;
      continue;
    }
    // Quoted scalar.
    const quote = tail[0];
    if (quote === '"' || quote === "'") {
      if (tail.endsWith(quote) && tail.length >= 2) {
        meta[key] = tail.slice(1, -1);
        i++;
        continue;
      }
      // Multi-line quoted string.
      const buf = [tail.slice(1)];
      i++;
      while (i < fmLines.length) {
        const next = fmLines[i] ?? '';
        if (next.endsWith(quote)) {
          buf.push(next.slice(0, -1));
          i++;
          break;
        }
        buf.push(next);
        i++;
      }
      meta[key] = buf.join('\n');
      continue;
    }
    // Inline list `- foo` or `-foo` (best effort).
    if (tail.startsWith('- ') || tail.startsWith('-')) {
      const items: string[] = [];
      const head = tail.replace(/^-\s*/, '');
      if (head) items.push(head);
      i++;
      while (i < fmLines.length) {
        const next = fmLines[i] ?? '';
        const m = /^\s+-\s*(.*)$/.exec(next);
        if (m) {
          items.push(m[1] ?? '');
          i++;
        } else if (next === '' || /^\s/.test(next)) {
          i++;
        } else {
          break;
        }
      }
      meta[key] = items;
      continue;
    }
    // Unquoted scalar: take the rest of the line as-is, then keep
    // appending continuation lines that are indented by >= 2 spaces
    // (or are blank). This is what real upstream DESCRIPTIONs rely on.
    const buf: string[] = [tail];
    i++;
    while (i < fmLines.length) {
      const next = fmLines[i] ?? '';
      if (next === '') {
        // Treat a single blank line followed by more content as a
        // paragraph break, but if the buffer is non-empty and the next
        // non-blank line is indented, fold the blank in.
        const peek = fmLines[i + 1] ?? '';
        if (peek !== '' && /^\s/.test(peek) && /^[A-Za-z_]/.test(peek.trim()) === false) {
          buf.push('');
          i++;
          continue;
        }
        break;
      }
      if (/^\s/.test(next)) {
        // Continuation line; strip the consistent indent we observed
        // at the start of the block (typically 2 spaces).
        buf.push(next.replace(/^\s{2}/, ''));
        i++;
      } else {
        break;
      }
    }
    meta[key] = buf.join('\n').trim();
  }
  return { meta, body };
}
