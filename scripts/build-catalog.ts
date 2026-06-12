import { buildCatalog, writeCatalog } from '../src/lib/catalog.js';
import { join } from 'node:path';

const sourcesDir = join(process.cwd(), 'sources/upstream/awesome-design-md');
const out = join(sourcesDir, 'catalog.json');
const meta = buildCatalog(sourcesDir);
writeCatalog(meta, out);
console.log(`wrote ${meta.length} designs -> ${out}`);
