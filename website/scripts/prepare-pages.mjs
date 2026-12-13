import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCatalogMarkdown, README_URL, REFRESH_SECONDS, REPOSITORY } from '../server/catalog.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, 'website/dist/client');
const screenshots = join(root, 'assets/screenshots');
const upstream = `https://raw.githubusercontent.com/${REPOSITORY}/main/assets/screenshots/`;
mkdirSync(join(output, 'previews'), { recursive: true });
mkdirSync(join(output, 'data'), { recursive: true });

// Only publish referenced raster images. A content hash invalidates cached covers
// when a contributor replaces a screenshot without changing its name.
function cover(url) {
  if (!url?.startsWith(upstream)) return url?.startsWith('https://') ? url : null;
  const path = decodeURIComponent(new URL(url).pathname.slice(new URL(upstream).pathname.length));
  const extension = path.match(/\.(png|jpe?g|webp)$/i)?.[1];
  const file = realpathSync(join(screenshots, path));
  if (!extension || !file.startsWith(screenshots + sep)) throw new Error(`Invalid cover: ${url}`);
  const bytes = readFileSync(file);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
  const target = `previews/${hash}.${extension.toLowerCase()}`;
  writeFileSync(join(output, target), bytes);
  return './' + target;
}

const read = name => readFileSync(join(root, name), 'utf8');
const english = parseCatalogMarkdown(read('README.md'));
const chinese = parseCatalogMarkdown(read('README.zh-CN.md'), { readmePath: 'README.zh-CN.md' });
const byUrl = new Map(chinese.filter(w => w.demoUrl).map(w => [w.demoUrl, w]));
const byId = new Map(chinese.map(w => [w.id, w]));
const works = english.map(work => {
  // Translated names can have different IDs. Keep one canonical order and set of links.
  const translation = byUrl.get(work.demoUrl) ?? byId.get(work.id);
  const zh = translation && {
    name: translation.name, description: translation.description, sourceCategory: translation.sourceCategory,
  };
  return { ...work, zh, imageUrl: cover(work.imageUrl) };
});
if (!works.length) throw new Error('Refusing to publish an empty catalogue');
const checkedAt = new Date().toISOString();
const catalog = JSON.stringify({
  works, refreshAfterSeconds: REFRESH_SECONDS,
  source: { repository: REPOSITORY, url: README_URL, checkedAt, lastSuccessfulAt: checkedAt, stale: false, status: 'fresh' },
});
writeFileSync(join(output, 'data/catalog.json'), catalog);
// Replace Vite's small development fallback with this release's complete snapshot.
writeFileSync(join(output, 'data/catalog-fallback.json'), catalog);
console.log(`Prepared ${works.length} works for GitHub Pages`);
