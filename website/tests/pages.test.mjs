import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { parseCatalogMarkdown } from '../server/catalog.js';

const output = new URL('../dist/client/', import.meta.url);
const read = path => readFileSync(new URL(path, output), 'utf8');
const catalog = JSON.parse(read('data/catalog.json'));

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
    if (works[i].imageUrl?.startsWith('https://raw.githubusercontent.com/' + catalog.source.repository + '/main/assets/screenshots/')) {
      assert.match(work.imageUrl, /^\.\/previews\/[a-f0-9]+\.(jpe?g|png|webp)$/);
      assert.ok(statSync(new URL(work.imageUrl, output)).size > 0);
    } else if (work.imageUrl) {
      assert.equal(new URL(work.imageUrl).protocol, 'https:');
    }
  }
});
