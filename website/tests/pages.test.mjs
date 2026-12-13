import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import sharp from 'sharp';
import { cropFor } from '../src/flight.js';
import { parseCatalogMarkdown } from '../server/catalog.js';

const output = new URL('../dist/client/', import.meta.url);
const read = path => readFileSync(new URL(path, output), 'utf8');
const catalog = JSON.parse(read('data/catalog.json'));

test('Pages starts in English and ships the masthead image in the project directory', async () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>[^<]*GPT-6 Astra Community Showcase<\/title>/);
  const image = await sharp(readFileSync(new URL('astra-wordmark.png', output))).metadata();
  assert.equal(image.hasAlpha, true);
  assert.ok(image.width >= 720 && image.width / image.height > 9);
});

test('Pages loads its built assets from the project directory, without server routes', () => {
  const assets = [...read('index.html').matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
  const entry = assets.find(path => path.endsWith('.js'));
  assert.ok(entry);
  for (const path of assets) {
    assert.ok(path.startsWith('./'), path);
    assert.ok(statSync(new URL(path, output)).isFile());
  }
  assert.match(read(entry), /data\/catalog\.json/);
  assert.doesNotMatch(read(entry), /\/api\/(catalog|preview)/);
});

test('Pages publishes the full catalog, translations and current fallback', () => {
  const works = parseCatalogMarkdown(readFileSync(new URL('../../README.md', import.meta.url), 'utf8'));
  const zh = parseCatalogMarkdown(readFileSync(new URL('../../README.zh-CN.md', import.meta.url), 'utf8'));
  const translations = new Map(zh.filter(w => w.demoUrl).map(w => [w.demoUrl, w]));
  const byId = new Map(zh.map(w => [w.id, w]));
  assert.deepEqual(catalog.works.map(w => w.id), works.map(w => w.id));
  assert.deepEqual(JSON.parse(read('data/catalog-fallback.json')), catalog);
  assert.equal(catalog.source.stale, false);
  for (const [i, work] of catalog.works.entries()) {
    assert.equal(work.demoUrl, works[i].demoUrl);
    const expected = translations.get(works[i].demoUrl) ?? byId.get(works[i].id);
    assert.deepEqual(work.zh, expected && {
      name: expected.name, description: expected.description, sourceCategory: expected.sourceCategory,
    }, work.name);
  }
});

test('Pages preserves full-size covers and emits proportional, content-hashed WebP thumbnails', async () => {
  const works = parseCatalogMarkdown(readFileSync(new URL('../../README.md', import.meta.url), 'utf8'));
  const upstream = `https://raw.githubusercontent.com/${catalog.source.repository}/main/assets/screenshots/`;
  for (const [i, work] of catalog.works.entries()) {
    const url = works[i].imageUrl;
    if (!url?.startsWith(upstream)) {
      assert.equal(work.imageUrl, url?.startsWith('https://') ? url : null, work.name);
      assert.equal(work.thumbnailUrl, work.imageUrl, work.name);
      continue;
    }
    assert.match(work.imageUrl, /^\.\/previews\/[a-f0-9]+\.(jpe?g|png|webp)$/);
    const original = readFileSync(new URL('../../assets/screenshots/' + url.slice(upstream.length), import.meta.url));
    assert.ok(original.equals(readFileSync(new URL(work.imageUrl, output))), work.name);
    const thumb = readFileSync(new URL(work.thumbnailUrl, output));
    const hash = createHash('sha256').update(thumb).digest('hex').slice(0, 20);
    assert.equal(work.thumbnailUrl, `./previews/${hash}.webp`, work.name);
    const { width, height } = (await sharp(original).metadata()).autoOrient;
    const scaled = await sharp(thumb).metadata();
    const factor = Math.min(1, 540 / Math.max(width, height));
    assert.equal(scaled.format, 'webp', work.name);
    assert.equal(scaled.width, Math.round(width * factor), work.name);
    assert.equal(scaled.height, Math.round(height * factor), work.name);
  }
});

test('Gallery portraits keep available source detail and use immutable local URLs', async () => {
  for (const work of catalog.works) {
    if (!work.imageUrl?.startsWith('./previews/')) {
      assert.equal(work.galleryUrl, undefined);
      continue;
    }
    const bytes = readFileSync(new URL(work.galleryUrl, output));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
    assert.equal(work.galleryUrl, `./previews/${hash}.webp`, work.name);
    const original = readFileSync(new URL(work.imageUrl, output));
    const { width, height } = (await sharp(original).metadata()).autoOrient;
    const portrait = await sharp(bytes).metadata();
    const expected = Math.min(960, Math.min(height, width * 4 / 3) / cropFor(work).zoom);
    assert.equal(portrait.format, 'webp');
    assert.ok(Math.abs(portrait.height - expected) <= 1, work.name);
    assert.ok(Math.abs(portrait.width - expected * 0.75) <= 1, work.name);
  }
});
