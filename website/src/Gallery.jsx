import { useLayoutEffect, useMemo, useRef } from 'react';
import { Cursor, HandPalm, Pause, Play } from '@phosphor-icons/react';
import {
  measureSheet,
  orderCovers,
  rowStride,
  speeds,
  stepFlight,
  tileMatrix,
  visibleTiles,
  wrap,
} from './flight.js';
import Cover from './Cover.jsx';

const clamp = (v, max) => Math.max(-max, Math.min(max, v));

// A small color fringe on the outer columns reproduces the lens edge while
// the center and the full-size work viewer keep the original image colors.
function EdgeFilters() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="lens-filters">
      <defs>
        {[-1, 1].map((side) => (
          <filter id={side < 0 ? 'lens-left' : 'lens-right'} key={side} colorInterpolationFilters="sRGB">
            <feOffset in="SourceGraphic" dx={side * 1.2} result="redShift" />
            <feOffset in="SourceGraphic" dx={-side * 1.2} result="blueShift" />
            <feColorMatrix in="redShift" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red" />
            <feColorMatrix
              in="SourceGraphic"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="green"
            />
            <feColorMatrix
              in="blueShift"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blue"
            />
            <feBlend in="red" in2="green" mode="screen" result="rg" />
            <feBlend in="rg" in2="blue" mode="screen" />
            <feGaussianBlur stdDeviation=".6 .2" />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

export default function Gallery({
  works,
  zh,
  onSelect,
  suspended,
  travel,
  paused,
  setPaused,
  speed,
  onSpeed,
}) {
  const sequence = useMemo(() => orderCovers(works), [works]);
  const count = sequence.length;
  const stride = rowStride(count);
  // At most sixteen rows are mounted, including a buffer on both edges. Reuse
  // the catalog cyclically if a small fallback snapshot cannot fill the wall.
  const size = count * Math.ceil((stride * 16) / count);
  const stage = useRef(null),
    position = useRef(null),
    tip = useRef(null),
    cursor = useRef(null);

  useLayoutEffect(() => {
    const surface = stage.current;
    const cards = [...surface.children];
    const dimensions = sequence.map(({ aspectRatio }) => ({ aspectRatio }));
    function measure(img) {
      if (!img?.naturalHeight || !img.naturalWidth) return;
      const item = dimensions[cards.indexOf(img.parentElement) % count];
      if (item && !item.aspectRatio) {
        item.aspectRatio = img.naturalWidth / img.naturalHeight;
        return true;
      }
    }
    for (const card of cards) measure(card.firstElementChild);
    const pointer = cursor.current,
      title = tip.current;
    const camera = travel.current;
    const slider = position.current;
    // The ruler covers a full vertical sweep, starting at the opening work's catalog number.
    const origin = sequence[0].sourceOrder ?? 0;
    let seeking = false;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let layout,
      raf,
      last = 0,
      active = new Set(cards);
    let horizontal = 0,
      vertical = 0,
      drag = null,
      skipClick = false,
      hovered = null,
      focused = false;

    function resize() {
      layout = measureSheet(surface.clientWidth, surface.clientHeight);
      invalidate();
    }
    function clearHover() {
      hovered = null;
      title.hidden = true;
      pointer.hidden = true;
    }
    function label(card) {
      if (card === hovered) return;
      hovered = card;
      title.hidden = !card;
      if (card) title.textContent = card.getAttribute('aria-label');
    }
    function cursorAt(event, card) {
      if (event.pointerType !== 'mouse') return;
      pointer.hidden = false;
      pointer.style.transform = 'translate3d(' + event.clientX + 'px,' + event.clientY + 'px,0)';
      pointer.dataset.mode = card ? 'open' : 'drag';
    }
    function draw() {
      if (!seeking) {
        const row = wrap(camera.y + origin, count);
        // Keep the End key at the right stop until the next lap starts.
        slider.value = row === 0 && slider.valueAsNumber === count ? count : row.toFixed(2);
      }
      const next = new Set();
      for (const { index, x, y, w, h, focusable } of visibleTiles(
        layout,
        camera,
        stride,
        size,
        dimensions,
      )) {
        const card = cards[index];
        next.add(card);
        if (card.style.getPropertyValue('--w') !== w + 'px') card.style.setProperty('--w', w + 'px');
        if (card.style.getPropertyValue('--h') !== h + 'px') card.style.setProperty('--h', h + 'px');
        if (card.hidden) card.hidden = false;
        const img = card.firstElementChild;
        if (img.dataset.src && !img.hasAttribute('src')) img.src = img.dataset.src;
        const edge = Math.abs(x) > layout.width * 0.32 ? (x < 0 ? 'left' : 'right') : '';
        if (card.dataset.edge !== edge) card.dataset.edge = edge;
        card.style.transform = 'matrix3d(' + tileMatrix({ ...layout, w, h }, x, y).join(',') + ')';
        const tab = focusable ? 0 : -1;
        if (card.tabIndex !== tab) card.tabIndex = tab;
      }
      for (const card of active)
        if (!next.has(card)) {
          card.hidden = true;
          card.tabIndex = -1;
          if (hovered === card) clearHover();
        }
      active = next;
      const picked = document.activeElement;
      if (surface.contains(picked) && picked !== surface && picked.tabIndex < 0)
        surface.focus({ preventScroll: true });
    }
    function paint(now) {
      raf = 0;
      if (document.hidden || suspended) {
        last = 0;
        return;
      }
      const dt = Math.min(0.06, (now - (last || now)) / 1000);
      last = now;
      const auto = !paused && !drag && !focused && !hovered && !seeking;
      const left = stepFlight(horizontal, dt, 0, reduced.matches);
      const down = stepFlight(
        vertical,
        dt,
        auto && !horizontal && now >= camera.resumeAt ? speed : 0,
        reduced.matches,
      );
      horizontal = left.remaining;
      vertical = down.remaining;
      camera.x += left.distance;
      camera.y += down.distance;
      if (left.distance || down.distance) draw();
      if (auto || horizontal || vertical) invalidate();
    }
    function invalidate() {
      if (!raf && !suspended) raf = requestAnimationFrame(paint);
    }
    function advance(dx, dy) {
      if (suspended) return;
      clearHover();
      if (surface.contains(document.activeElement)) surface.focus({ preventScroll: true });
      horizontal = clamp(horizontal + dx, 6);
      vertical = clamp(vertical + dy, 6);
      camera.resumeAt = performance.now() + 850;
      invalidate();
    }
    function wheel(event) {
      if (suspended || event.ctrlKey) return;
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? layout.height : 1;
      const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      const dy = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
      advance((dx * scale) / layout.dx, (dy * scale) / layout.dy);
    }
    function down(event) {
      if (suspended || !event.isPrimary || event.button !== 0 || drag) return;
      horizontal = vertical = 0;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      skipClick = false;
      clearHover();
      cursorAt(event, null);
    }
    function move(event) {
      if (!event.isPrimary || suspended) return;
      const x = event.clientX,
        y = event.clientY;
      if (drag) {
        if (event.pointerId !== drag.id) return;
        if (event.pointerType === 'mouse' && !(event.buttons & 1)) return up(event);
        const dx = drag.x - x,
          dy = drag.y - y;
        if (!skipClick && Math.hypot(dx, dy) > 5) {
          skipClick = true;
          surface.setPointerCapture(event.pointerId);
        }
        if (skipClick) {
          advance(dx / layout.dx, dy / layout.dy);
          drag.x = x;
          drag.y = y;
        }
        cursorAt(event, null);
        return;
      }
      if (event.pointerType !== 'mouse' || focused) return;
      if (Math.abs(horizontal) + Math.abs(vertical) > 0.04) return;
      const card = event.target.closest('.frame');
      if (card) horizontal = vertical = 0;
      label(card);
      cursorAt(event, card);
      invalidate();
    }
    function up(event) {
      if (seeking) {
        seeking = false;
        camera.resumeAt = performance.now() + 850;
        invalidate();
      }
      if (event.type === 'blur') {
        drag = null;
        leave();
        return;
      }
      if (event.pointerId !== drag?.id) return;
      drag = null;
      clearHover();
      invalidate();
    }
    function leave() {
      if (focused) return;
      clearHover();
      invalidate();
    }
    function blockDragClick(event) {
      if (skipClick && event.detail !== 0) {
        event.stopPropagation();
        skipClick = false;
      }
    }
    function focusIn({ target }) {
      if (suspended || !target.matches('.frame:focus-visible')) return;
      focused = true;
      horizontal = vertical = 0;
      label(target);
    }
    function focusOut() {
      focused = false;
      leave();
    }
    function beginSeek() {
      horizontal = vertical = 0;
      seeking = true;
      clearHover();
    }
    function seek() {
      horizontal = vertical = 0;
      camera.y = slider.valueAsNumber - origin;
      camera.resumeAt = performance.now() + 850;
      draw();
      invalidate();
    }
    function keys(event) {
      if (event.ctrlKey || event.altKey || event.metaKey || suspended || event.target === slider) return;
      if (event.key === ' ' && !event.target.closest('button,a,input')) {
        event.preventDefault();
        setPaused((value) => !value);
        return;
      }
      const by = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        PageUp: [0, -3],
        PageDown: [0, 3],
      }[event.key];
      if (by) {
        event.preventDefault();
        advance(...by);
      }
    }
    const listeners = [
      [
        surface,
        'load',
        (event) => {
          if (measure(event.target)) draw();
        },
        true,
      ],
      [slider, 'pointerdown', beginSeek],
      [slider, 'input', seek],
      [window, 'blur', up],
      [surface, 'wheel', wheel, { passive: false }],
      [surface, 'pointerdown', down],
      [surface, 'pointermove', move],
      [surface, 'pointerleave', leave],
      [window, 'pointerup', up],
      [window, 'pointercancel', up],
      [surface, 'click', blockDragClick, true],
      [surface, 'focusin', focusIn],
      [surface, 'focusout', focusOut],
      [window, 'keydown', keys],
      [window, 'resize', redraw],
      [document, 'visibilitychange', invalidate],
    ];
    function redraw() {
      resize();
      draw();
    }
    redraw();
    if (surface.contains(document.activeElement)) focusIn({ target: document.activeElement });
    listeners.forEach(([target, ...args]) => target.addEventListener(...args));
    return () => {
      cancelAnimationFrame(raf);
      listeners.forEach(([target, ...args]) => target.removeEventListener(...args));
      clearHover();
    };
  }, [sequence, count, stride, size, paused, suspended, setPaused, travel, speed]);

  return (
    <div className="gallery">
      <EdgeFilters />
      <div
        className="stage"
        ref={stage}
        tabIndex={-1}
        role="group"
        aria-label={zh ? '作品画廊' : 'Gallery'}
      >
        {Array.from({ length: size }, (_, i) => {
          const index = i % count;
          const work = sequence[index];
          return (
            <button
              type="button"
              className="frame"
              key={i + '-' + work.id}
              tabIndex={-1}
              aria-label={work.name}
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                onSelect(index, sequence);
              }}
            >
              <Cover work={work} staged />
            </button>
          );
        })}
      </div>
      <div className="lens" aria-hidden="true" />
      <div className="work-label" ref={tip} aria-hidden="true" hidden />
      <div className="ring" ref={cursor} aria-hidden="true" hidden>
        <span data-open={zh ? '打开' : 'OPEN'} data-drag={zh ? '拖动' : 'DRAG'} />
      </div>
      <footer className="gallery-foot">
        <div className="transport">
          <button
            className="playback"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? (zh ? '继续漫游' : 'Play gallery') : zh ? '暂停漫游' : 'Pause gallery'}
          >
            {paused ? <Play weight="fill" /> : <Pause weight="fill" />}
          </button>
          <span>{zh ? '漫游速度' : 'Speed'}</span>
          <div className="speeds" role="group" aria-label={zh ? '自动漫游速度' : 'Auto-play speed'}>
            {speeds.map((rate) => (
              <button key={rate} aria-pressed={speed === rate} onClick={() => onSpeed(rate)}>
                {rate}×
              </button>
            ))}
          </div>
        </div>
        <div className="ruler">
          <input
            ref={position}
            type="range"
            min="0"
            max={count}
            step="any"
            aria-label={zh ? '画廊位置' : 'Gallery position'}
          />
          <datalist aria-hidden="true">
            {Array.from({ length: 46 }, (_, i) => (
              <option key={i} value={(i * count) / 45} />
            ))}
          </datalist>
        </div>
        <div className="tour-hints">
          <span>
            <HandPalm aria-hidden="true" />
            {zh ? '拖动浏览' : 'Drag to browse'}
          </span>
          <span>
            <Cursor aria-hidden="true" />
            {zh ? '点击查看' : 'Click to open'}
          </span>
        </div>
      </footer>
    </div>
  );
}
