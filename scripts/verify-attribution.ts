import { verifyAttribution } from '../src/lib/attribution.js';
const r = verifyAttribution('sources/upstream/awesome-design-md');
if (!r.ok) {
  console.error('Missing NOTICE for:', r.missing);
  process.exit(1);
}
console.log('Attribution OK');
