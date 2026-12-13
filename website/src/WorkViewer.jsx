import { useId, useLayoutEffect, useRef, useState } from 'react';
import { preview, REPO, safeUrl } from './catalog.js';
import { cropFor } from './flight.js';
import './WorkViewer.css';

// Keep the small image visible while the original loads. A failed request
// leaves the other image, or the title if neither cover is available.
function Picture({ work, large = false }) {
  const { x, y, zoom } = cropFor(work);
  const small = preview(work, true);
  const original = preview(work);
  const [ready, setReady] = useState(false);
  const full = large && original && original !== small;
  return (
    <span className="wv-picture" style={{ '--wv-crop': `${x}% ${y}%`, '--wv-zoom': zoom }}>
      <span>{work.name}</span>
      {small && !ready && (
        <img
          src={small}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onError={({ currentTarget: img }) => {
            if (!large && original && img.getAttribute('src') !== original) img.src = original;
            else img.hidden = true;
          }}
        />
      )}
      {full && (
        <img
          src={original}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={() => setReady(true)}
          onError={({ currentTarget }) => {
            currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

function Link({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export default function WorkViewer({ sequence, initialIndex, zh, close }) {
  const dialog = useRef(null);
  const cover = useRef(null);
  const heading = useId();
  const notes = useId();
  const [{ index, direction }, setPage] = useState({ index: initialIndex, direction: 0 });
  const [expanded, setExpanded] = useState(false);
  const work = sequence[index];
  const count = sequence.length;
  const number = String((work.sourceOrder ?? index) + 1).padStart(4, '0');
  const author = work.author?.name;
  // On the small paper slip use one title, keeping both in the full caption.
  const names = work.name.split(' / ');
  const cjk = /[\u3040-\u9fff]/;
  const bilingual = names.length === 2 && cjk.test(names[0]) !== cjk.test(names[1]);
  const shortName = bilingual ? names.find((name) => cjk.test(name) === zh) : work.name;
  const profile = safeUrl(work.author?.url);
  const demo = safeUrl(work.demoUrl);
  const source = safeUrl(work.sourceUrl) || safeUrl(work.repoUrl) || REPO;
  const previous = zh ? '上一个' : 'Previous';
  const next = zh ? '下一个' : 'Next';
  const toggleText = expanded ? (zh ? '收起' : 'Back') : zh ? '资料' : 'Info';

  useLayoutEffect(() => {
    const el = dialog.current;
    const trigger = document.activeElement;
    const from = trigger?.closest('button.frame, button.tile')?.getBoundingClientRect();
    el.showModal();
    if (from?.width && from.height) {
      const to = cover.current.getBoundingClientRect();
      const x = from.left + from.width / 2 - to.left - to.width / 2;
      const y = from.top + from.height / 2 - to.top - to.height / 2;
      const scale = Math.min(from.width / to.width, from.height / to.height);
      el.style.setProperty('--wv-start', `translate(${x}px, ${y}px) scale(${scale})`);
    }
    return () => {
      el.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    dialog.current.scrollTop = 0;
    // An arrow key may have replaced a focused credit link or image.
    if (!dialog.current.contains(document.activeElement)) cover.current.focus({ preventScroll: true });
  }, [index, expanded]);

  function move(delta) {
    if (count < 2) return;
    setExpanded(false);
    setPage(({ index: i }) => ({ index: (i + delta + count) % count, direction: delta }));
  }

  function keys(event) {
    if (count < 2 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  function neighbor(delta) {
    const item = sequence[(index + delta + count) % count];
    return (
      <button
        className={`wv-neighbor ${delta < 0 ? 'wv-prev' : 'wv-next'}`}
        aria-label={`${delta < 0 ? previous : next} · ${item.name}`}
        onClick={() => move(delta)}
      >
        <span key={item.id} className="wv-mini">
          <Picture work={item} />
        </span>
      </button>
    );
  }

  const toggle = () => setExpanded((value) => !value);
  return (
    <dialog
      ref={dialog}
      className={`wv-viewer${expanded ? ' wv-expanded' : ''}`}
      style={{ '--wv-direction': direction }}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={keys}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="wv-stage">
        <button
          ref={cover}
          className="wv-cover"
          aria-label={
            expanded
              ? zh
                ? '返回封面'
                : 'Show cover'
              : zh
                ? '查看原图和作品资料'
                : 'Show full image and details'
          }
          aria-controls={notes}
          aria-expanded={expanded}
          onClick={toggle}
        >
          <span key={work.id} className={`wv-main ${direction ? 'wv-turn' : 'wv-open'}`}>
            <Picture work={work} large />
            {!expanded && (
              <span className="wv-label" aria-hidden="true">
                <small>Astra · No. {number}</small>
                <em>{shortName}</em>
                {author && <span>{author}</span>}
                <span>{work.sourceCategory}</span>
              </span>
            )}
          </span>
        </button>
        {count > 1 && !expanded && neighbor(-1)}
        {count > 1 && !expanded && neighbor(1)}
      </div>
      <div className="wv-caption" aria-live="polite" aria-atomic="true">
        <div key={work.id}>
          <h2 id={heading}>{work.name}</h2>
          <p>
            {work.sourceCategory}
            {work.sourceCategory && author && ' · '}
            {author && (profile ? <Link href={profile}>{author}</Link> : author)}
          </p>
        </div>
      </div>
      <nav className="wv-actions" aria-label={zh ? '浏览作品' : 'Browse works'}>
        {count > 1 && <button onClick={() => move(-1)}>{previous}</button>}
        {demo && <Link href={demo}>{zh ? '立即体验' : 'Play now'}</Link>}
        <button onClick={toggle} aria-expanded={expanded} aria-controls={notes}>
          {toggleText}
        </button>
        <button onClick={close}>{zh ? '关闭' : 'Close'}</button>
        {count > 1 && <button onClick={() => move(1)}>{next}</button>}
      </nav>
      <div className="wv-notes" id={notes} hidden={!expanded}>
        {work.description && <p>{work.description}</p>}
        <Link href={source}>
          {source === REPO + '/blob/main/README.md' || source === REPO
            ? zh
              ? '作品目录'
              : 'Catalog'
            : zh
              ? '项目资料'
              : 'Project resources'}
        </Link>
      </div>
    </dialog>
  );
}
