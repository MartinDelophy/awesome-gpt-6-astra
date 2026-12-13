import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { parseCatalogMarkdown, README_URL, REFRESH_SECONDS, REPOSITORY } from '../server/catalog.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, 'website/dist/client');
const screenshots = join(root, 'assets/screenshots');
const upstream = `https://raw.githubusercontent.com/${REPOSITORY}/main/assets/screenshots/`;
mkdirSync(join(output, 'previews'), { recursive: true });
mkdirSync(join(output, 'data'), { recursive: true });

// Only publish referenced raster images. A content hash invalidates cached covers
// when a contributor replaces a screenshot without changing its name.
function publishImage(bytes, extension) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
  const target = `previews/${hash}.${extension}`;
  writeFileSync(join(output, target), bytes);
  return './' + target;
}

async function cover(work) {
  const url = work.imageUrl;
  // External previews stay on their original hosts. Never fetch contributor URLs in CI.
  if (!url?.startsWith(upstream)) {
    const imageUrl = url?.startsWith('https://') ? url : null;
    return { imageUrl, thumbnailUrl: imageUrl };
  }
  const path = decodeURIComponent(new URL(url).pathname.slice(new URL(upstream).pathname.length));
  const extension = path.match(/\.(png|jpe?g|webp)$/i)?.[1];
  const file = realpathSync(join(screenshots, path));
  if (!extension || !file.startsWith(screenshots + sep)) throw new Error(`Invalid cover: ${url}`);
  const bytes = readFileSync(file);
  let thumbnail;
  try {
    thumbnail = await sharp(bytes)
      .autoOrient()
      .resize(540, 540, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
  } catch (cause) {
    throw new Error(`Cannot generate a thumbnail for ${url}`, { cause });
  }
  const { width, height } = (await sharp(bytes).metadata()).autoOrient;
  const gallery = await sharp(bytes).autoOrient()
    .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 90, smartSubsample: true })
    .toBuffer();
  return {
    aspectRatio: width / height,
    imageUrl: publishImage(bytes, extension.toLowerCase()),
    galleryUrl: publishImage(gallery, 'webp'),
    thumbnailUrl: publishImage(thumbnail, 'webp'),
  };
}

const read = name => readFileSync(join(root, name), 'utf8');
const english = parseCatalogMarkdown(read('README.md'));
const chinese = parseCatalogMarkdown(read('README.zh-CN.md'), { readmePath: 'README.zh-CN.md' });
const byUrl = new Map(chinese.filter(w => w.demoUrl).map(w => [w.demoUrl, w]));
const byId = new Map(chinese.map(w => [w.id, w]));
// Process one cover at a time to keep memory bounded as the catalog grows.
const works = [];
for (const work of english) {
  // Translated names can have different IDs. Keep one canonical order and set of links.
  const translation = byUrl.get(work.demoUrl) ?? byId.get(work.id);
  const zh = translation && {
    name: translation.name, description: translation.description, sourceCategory: translation.sourceCategory,
  };
  works.push({ ...work, zh, ...await cover(work) });
}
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
