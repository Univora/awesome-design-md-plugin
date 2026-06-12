import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FALLBACK = (slug: string) => `awesome-design-md design: ${slug}
Source: https://github.com/VoltAgent/awesome-design-md
License: MIT (upstream)
This NOTICE is auto-generated. See ../NOTICE for project-level attribution.
`;

export function extractAttribution(designMdPath: string): string | undefined {
  if (!existsSync(designMdPath)) return undefined;
  const raw = readFileSync(designMdPath, 'utf8');
  const m = raw.match(/Attribution:\s*(.+?)(?:\n\n|\n#|$)/s);
  return m ? m[1]!.trim() : undefined;
}

export function ensureNotice(sourcesDir: string): void {
  for (const entry of readdirSync(sourcesDir)) {
    if (entry.startsWith('.')) continue;
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory()) continue;
    const noticePath = join(full, 'NOTICE');
    if (existsSync(noticePath)) continue;
    const attr = extractAttribution(join(full, 'DESIGN.md'));
    const body = attr
      ? `awesome-design-md design: ${entry}\nAttribution: ${attr}\nSource: https://github.com/VoltAgent/awesome-design-md\nLicense: MIT (upstream)\n`
      : FALLBACK(entry);
    writeFileSync(noticePath, body);
  }
}

export function verifyAttribution(sourcesDir: string): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const entry of readdirSync(sourcesDir)) {
    if (entry.startsWith('.')) continue;
    const full = join(sourcesDir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (!existsSync(join(full, 'DESIGN.md'))) continue;
    if (!existsSync(join(full, 'NOTICE'))) missing.push(entry);
  }
  return { ok: missing.length === 0, missing };
}
