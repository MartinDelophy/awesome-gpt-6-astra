import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ArrowClockwise,
  CaretDown,
  MagnifyingGlass,
  X,
  Globe,
  SquaresFour,
  ListBullets,
} from '@phosphor-icons/react';
import Gallery from './Gallery.jsx';
import { parseSpeed } from './flight.js';
import WorkViewer from './WorkViewer.jsx';
import Cover from './Cover.jsx';
import { useCatalog, safeUrl, REPO, PAGES } from './catalog.js';

const genres = {
  all: ['全部', 'All'],
  game: ['游戏', 'Games'],
  experiment: ['交互实验', 'Experiments'],
  website: ['网站', 'Websites'],
  app: ['应用', 'Apps'],
  tool: ['工具', 'Tools'],
  other: ['其他', 'Other'],
};
const submitUrl = REPO + '/issues/new?template=submit-game.yml';
const speedKey = 'astra-gallery-speed:' + location.pathname;
const languageKey = 'astra-language:' + location.pathname;
function saved(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private windows. Keep the session choice.
  }
}
const empty = [];
const number = (work) => String(work.sourceOrder + 1).padStart(3, '0');

function External({ href, children, ...rest }) {
  const target = safeUrl(href);
  return target ? (
    <a href={target} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  ) : null;
}

function Sheet({ close, zh, children, label }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    const trigger = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      className="sheet"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="sheet-inner">
        <button className="dismiss" onClick={close} aria-label={zh ? '关闭' : 'Close'}>
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

function About({ zh, close, source, refresh, loading, total }) {
  return (
    <Sheet close={close} zh={zh} label={zh ? '关于项目' : 'About the project'}>
      <div className="sheet-copy about">
        <div className="meta">/about</div>
        <h2>Awesome GPT-6 Astra</h2>
        <p>
          {zh
            ? `这里收录了社区创作者用 GPT-6 Astra 制作的 ${total} 件作品。滚动或拖动画廊来探索，点击一幅画面就能查看作品、作者和体验入口。`
            : `Explore ${total} projects made with GPT-6 Astra. Scroll or drag to travel, then select an image for details, creator credits and a link to try the work.`}
        </p>
        <p>
          {zh
            ? '在左下角选择漫游速度，拖动底部刻度尺快速跳转。按空格暂停或继续，按方向键移动。打开作品后可用左右键翻看。按 ⌘ K 或 Ctrl K 搜索作品、作者或关键词。'
            : 'Choose a speed or drag the scale at the bottom to jump through the gallery. Press Space to pause or resume. Use the arrow keys to move or flip through open works. Press ⌘ K or Ctrl K to search by title, creator or keyword.'}
        </p>
        <p>
          {zh
            ? '这是独立社区项目，与 OpenAI 无隶属关系。模型使用信息由作者或投稿者提供，作品权利归各自权利人所有。'
            : 'An independent community project, unaffiliated with OpenAI. Model use is reported by creators or contributors. Each work belongs to its rights holders.'}
        </p>
        <div className="detail-actions">
          <External className="primary" href={REPO}>
            GitHub <ArrowUpRight />
          </External>
          <External href={submitUrl}>
            {zh ? '提交作品' : 'Submit a work'} <ArrowUpRight />
          </External>
        </div>
        <div className="status">
          <span>
            {PAGES ? (zh ? '目录生成于' : 'Catalog built') : zh ? '上次同步' : 'Last sync'}{' '}
            {source?.lastSuccessfulAt
              ? new Date(source.lastSuccessfulAt).toLocaleString(zh ? 'zh-CN' : 'en')
              : '—'}
          </span>
          <button disabled={loading} onClick={refresh}>
            <ArrowClockwise />
            {zh ? '刷新' : 'Refresh'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function Catalog({
  zh,
  works,
  query,
  setQuery,
  category,
  setCategory,
  sort,
  setSort,
  onSelect,
  searchRef,
}) {
  const [limit, setLimit] = useState(30);
  useEffect(() => setLimit(30), [category, sort, query]);
  const counts = useMemo(() => {
    const result = { all: works.length };
    for (const w of works) result[w.category] = (result[w.category] || 0) + 1;
    return result;
  }, [works]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = works.filter(
      (w) =>
        (category === 'all' || w.category === category) &&
        (!term ||
          [
            w.name,
            w.description,
            w.author?.name,
            w.category,
            w.sourceCategory,
            w.zh?.name,
            w.zh?.description,
            w.zh?.sourceCategory,
            w.searchEnglish,
          ]
            .join(' ')
            .toLowerCase()
            .includes(term)),
    );
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, zh ? 'zh-CN' : 'en'));
    return list;
  }, [works, category, query, sort, zh]);
  return (
    <section className="catalog" aria-label={zh ? '作品目录' : 'Catalog'}>
      <div className="catalog-head">
        <div className="search">
          <MagnifyingGlass />
          <input
            ref={searchRef}
            type="search"
            aria-label={zh ? '搜索作品' : 'Search works'}
            placeholder={zh ? '搜索作品、作者或关键词' : 'Search the catalog'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                searchRef.current.focus();
              }}
              aria-label={zh ? '清空搜索' : 'Clear search'}
            >
              <X />
            </button>
          )}
        </div>
      </div>
      <div className="filters">
        <nav aria-label={zh ? '作品分类' : 'Categories'}>
          {Object.entries(genres)
            .filter(([id]) => counts[id] || id === category)
            .map(([id, names]) => (
              <button key={id} aria-pressed={id === category} onClick={() => setCategory(id)}>
                {names[zh ? 0 : 1]} <sup>{counts[id] || 0}</sup>
              </button>
            ))}
        </nav>
        <label className="sort">
          <select aria-label={zh ? '排序' : 'Sort'} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="source">{zh ? '目录顺序' : 'Catalog order'}</option>
            <option value="name">{zh ? '名称 A–Z' : 'Name A–Z'}</option>
          </select>
          <CaretDown />
        </label>
      </div>
      <div className="grid">
        {results.slice(0, limit).map((work, index) => (
          <article key={work.id}>
            <button className="tile" onClick={() => onSelect(index, results)} aria-label={work.name}>
              <span className="tile-picture" style={{ '--ratio': work.aspectRatio }}>
                <Cover work={work} />
              </span>
              <span className="tile-label">
                <span>{number(work)}</span>
                {work.name}
              </span>
            </button>
            <div className="tile-foot">
              {safeUrl(work.author?.url) ? (
                <External href={work.author.url}>{work.author.name}</External>
              ) : (
                <span>{work.author?.name}</span>
              )}
              <External className="launch" href={work.demoUrl || work.sourceUrl}>
                {zh ? '体验' : 'Explore'} <ArrowUpRight />
              </External>
            </div>
          </article>
        ))}
      </div>
      {!results.length && (
        <div className="fallback">
          <p>{zh ? '没有找到匹配的作品' : 'No matching works'}</p>
          <button
            onClick={() => {
              setCategory('all');
              setQuery('');
            }}
          >
            {zh ? '查看全部作品' : 'Show all works'}
          </button>
        </div>
      )}
      {limit < results.length && (
        <div className="more">
          <button className="primary" onClick={() => setLimit((n) => n + 30)}>
            {zh ? '加载更多' : 'Load more'} · {limit} / {results.length}
          </button>
        </div>
      )}
    </section>
  );
}

const startPosition = () => ({ x: 0.16, y: -0.16, resumeAt: performance.now() + 1400 });

export function App() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [zh, setZh] = useState(() => {
    const lang = params.get('lang') ?? saved(languageKey);
    return lang === 'zh' || lang === 'zh-CN';
  });
  const [list, setList] = useState(
    ['q', 'type', 'sort'].some((k) => params.has(k)) || params.get('view') === 'catalog',
  );
  const [category, setCategory] = useState(
    Object.hasOwn(genres, params.get('type')) ? params.get('type') : 'all',
  );
  const [query, setQuery] = useState(params.get('q') || '');
  const [sort, setSort] = useState(params.get('sort') === 'name' ? 'name' : 'source');
  const [panel, setPanel] = useState(null);
  const [restart, setRestart] = useState(0);
  const [speed, setSpeed] = useState(() => parseSpeed(saved(speedKey)));
  function onSpeed(value) {
    const rate = parseSpeed(value);
    setSpeed(rate);
    remember(speedKey, String(rate));
  }
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    function stop(event) {
      if (event.matches) setPaused(true);
    }
    media.addEventListener('change', stop);
    return () => media.removeEventListener('change', stop);
  }, []);
  const { catalog, loading, error, refresh } = useCatalog();
  const wordmark = useRef(null);
  const searchRef = useRef(null),
    travel = useRef(null);
  if (!travel.current) travel.current = startPosition();
  const records = catalog?.works || empty;
  const works = useMemo(
    () =>
      records.map((w) =>
        zh && w.zh
          ? { ...w, ...w.zh, searchEnglish: [w.name, w.description, w.sourceCategory].join(' ') }
          : w,
      ),
    [zh, records],
  );
  function showList(value) {
    setPanel(null);
    setList(value);
    window.scrollTo(0, 0);
  }
  function close() {
    setPanel(null);
  }
  function openWork(initialIndex, sequence) {
    // Freeze the browsing order while a dialog is open, even across a data refresh.
    setPanel({ initialIndex, sequence });
  }
  useEffect(() => {
    const qs = new URLSearchParams();
    if (list) {
      qs.set('view', 'catalog');
      if (category !== 'all') qs.set('type', category);
      if (query) qs.set('q', query);
      if (sort === 'name') qs.set('sort', sort);
    }
    // A shared link takes precedence over the recipient's saved language.
    qs.set('lang', zh ? 'zh' : 'en');
    history.replaceState(null, '', location.pathname + '?' + qs);
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = zh ? 'Astra — GPT-6 Astra 社区作品集' : 'Astra — GPT-6 Astra Community Showcase';
  }, [list, zh, category, query, sort]);
  useEffect(() => {
    function keys(event) {
      if (panel) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        showList(true);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
      if (event.key === 'Escape' && list && !query) {
        showList(false);
        wordmark.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, [panel, list, query]);

  return (
    <main className={list ? 'list-mode' : 'gallery-mode'}>
      <header className="masthead">
        <nav aria-label={zh ? '主导航' : 'Main navigation'}>
          <button aria-current={!list ? 'page' : undefined} onClick={() => showList(false)}>
            <SquaresFour weight="fill" aria-hidden="true" />
            {zh ? '画廊' : 'Gallery'}
          </button>
          <button
            aria-current={list ? 'page' : undefined}
            onClick={() => showList(true)}
            title={zh ? '目录与搜索' : 'Search works'}
          >
            <ListBullets weight="bold" aria-hidden="true" />
            {zh ? '目录' : 'Catalog'}
            {!!works.length && <sup>{works.length}</sup>}
          </button>
        </nav>
        <button
          className="wordmark"
          ref={wordmark}
          aria-label="GPT-6 Astra"
          onClick={() => {
            travel.current = startPosition();
            setRestart((n) => n + 1);
            showList(false);
          }}
        >
          <img src={import.meta.env.BASE_URL + 'astra-wordmark.png'} alt="GPT-6 Astra" draggable="false" />
        </button>
        <div className="utilities">
          <button onClick={() => setPanel('about')} aria-haspopup="dialog">
            {zh ? '关于' : 'About'}
          </button>
          <External href={submitUrl}>
            {zh ? '投稿' : 'Submit'} <ArrowUpRight weight="bold" aria-hidden="true" />
          </External>
          <button
            className="locale"
            lang={zh ? 'en' : 'zh-CN'}
            aria-label={zh ? 'Switch to English' : '切换中文'}
            onClick={() => {
              remember(languageKey, zh ? 'en' : 'zh');
              setZh(!zh);
            }}
          >
            <Globe aria-hidden="true" />
            {zh ? 'EN' : '中文'}
          </button>
        </div>
      </header>
      {!works.length ? (
        <div className="fallback" role="status">
          <p>
            {loading
              ? zh
                ? '正在加载作品…'
                : 'Loading works…'
              : zh
                ? '暂时无法获取作品'
                : 'Catalog unavailable'}
          </p>
          {!loading && (
            <>
              <button onClick={refresh}>{zh ? '重试' : 'Retry'}</button>{' '}
              <External href={REPO}>GitHub</External>
            </>
          )}
        </div>
      ) : list ? (
        <Catalog
          {...{ zh, works, category, setCategory, query, setQuery, sort, setSort, searchRef }}
          onSelect={openWork}
        />
      ) : (
        <Gallery
          key={restart}
          {...{ zh, works, travel, paused, setPaused, speed, onSpeed }}
          onSelect={openWork}
          suspended={!!panel}
        />
      )}
      {error && !!works.length && (
        <button className="offline" onClick={refresh}>
          {zh ? '正在显示缓存目录，点击重试' : 'Showing cached catalog · Retry'} <ArrowClockwise />
        </button>
      )}
      {panel === 'about' ? (
        <About {...{ zh, close, loading, refresh }} source={catalog?.source} total={works.length} />
      ) : (
        panel && <WorkViewer {...panel} zh={zh} close={close} />
      )}
    </main>
  );
}
