import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from '@phosphor-icons/react';
import { buildFlight, canFocus, mod, project, visibleDepth } from './flight.js';
import Cover from './Cover.jsx';

const pad = (n) => String(n).padStart(3, '0');
const clamp = (v, max) => Math.max(-max, Math.min(max, v));
const cruise = 0.55;

export default function Gallery({ works, zh, onSelect, suspended, travel, paused, setPaused, locale }) {
  const frames = useMemo(() => buildFlight(works), [works]);
  const stage = useRef(null),
    tip = useRef(null),
    meter = useRef(null);
  const pan = useRef({ x: 0, y: 0 });
  const [used, setUsed] = useState(false);
  const still = paused || suspended;

  useEffect(() => {
    const surface = stage.current;
    const cards = [...surface.children];
    const count = frames.length;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let width,
      height,
      raf,
      last = 0,
      nextReading = 0;
    const camera = pan.current;
    let driftX = camera.x,
      driftY = camera.y;
    let remaining = 0,
      hover = null,
      drag = null,
      ignoreClick = false;
    let focused = false;
    const smallSet = count < 10;

    function resize() {
      width = surface.clientWidth;
      height = surface.clientHeight;
      for (let i = 0; i < count; i++) {
        cards[i].style.height = 300 / frames[i].ratio + 'px';
      }
      invalidate();
    }
    function clearHover() {
      hover = null;
      tip.current.hidden = true;
    }
    function label(card, x, y) {
      if (!card || card.hidden || drag || suspended) return clearHover();
      const item = frames[Number(card.dataset.index)].work;
      if (hover !== card) {
        hover = card;
        tip.current.textContent = pad(item.sourceOrder + 1) + ' · ' + item.name;
        tip.current.hidden = false;
      }
      const tt = tip.current;
      const left = Math.max(8, Math.min(x + 16, width - tt.offsetWidth - 12));
      tt.style.transform = `translate3d(${left}px,${Math.min(y + 17, innerHeight - tt.offsetHeight - 10)}px,0)`;
    }
    function paint(now) {
      raf = 0;
      const dt = Math.min(0.06, (now - (last || now)) / 1000);
      last = now;
      const ease = 1 - Math.exp(-dt * 8);
      const step = reduced.matches ? remaining : remaining * ease;
      remaining -= step;
      if (Math.abs(remaining) < 0.001) remaining = 0;
      const auto = !still && !smallSet && !drag && !focused && !hover && !document.hidden;
      travel.current += step + (auto ? cruise * dt : 0);
      camera.x += (driftX - camera.x) * ease;
      camera.y += (driftY - camera.y) * ease;
      const pos = travel.current;
      // Reserve a few entering/leaving slots and wrap them out of view.
      for (let i = 0; i < count; i++) {
        const card = cards[i];
        const depth = smallSet ? 7 + i : mod(i - pos + 5, count);
        if (depth < 1.6 || depth >= visibleDepth) {
          if (!card.hidden) card.hidden = true;
          continue;
        }
        const frame = frames[i];
        const p = project(frame, depth, width, height, camera.x, camera.y);
        if (p.x + p.w < -20 || p.y + p.h < -20 || p.x > width + 20 || p.y > height + 20) {
          if (!card.hidden) card.hidden = true;
          continue;
        }
        if (card.hidden) card.hidden = false;
        const image = card.firstElementChild;
        if (!image.hasAttribute('src') && image.dataset.src) image.src = image.dataset.src;
        card.style.transform = `translate3d(${p.x}px,${p.y}px,0) scale(${p.w / 300})`;
        card.style.opacity = p.opacity;
        const layer = String(visibleDepth - Math.floor(depth));
        if (card.style.zIndex !== layer) card.style.zIndex = layer;
        const tab = canFocus(p, depth, width, height) ? 0 : -1;
        if (card.tabIndex !== tab) card.tabIndex = tab;
      }
      if (
        surface.contains(document.activeElement) &&
        document.activeElement !== surface &&
        document.activeElement.tabIndex < 0
      ) {
        surface.focus({ preventScroll: true });
      }
      if (now > nextReading || !auto) {
        const speed = Math.abs((remaining * 8) / cruise + (auto ? 1 : 0));
        meter.current.textContent = `frames passed ${pad(Math.floor(Math.abs(pos)))} · ${speed.toFixed(1)}×`;
        nextReading = now + 90;
      }
      if (auto || remaining || Math.abs(driftX - camera.x) + Math.abs(driftY - camera.y) > 0.001)
        invalidate();
    }
    function invalidate() {
      if (!raf) raf = requestAnimationFrame(paint);
    }
    function advance(value) {
      if (suspended || smallSet) return;
      clearHover();
      if (surface.contains(document.activeElement)) surface.focus({ preventScroll: true });
      remaining = clamp(remaining + value, 45);
      setUsed(true);
      invalidate();
    }
    function wheel(event) {
      if (suspended || event.ctrlKey) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
      advance(clamp(delta * scale * 0.024, 9));
    }
    function down(event) {
      if (suspended || !event.isPrimary || event.button !== 0 || drag) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
      };
      ignoreClick = false;
      clearHover();
      invalidate();
    }
    function move(event) {
      if (!event.isPrimary || suspended) return;
      const x = event.clientX,
        y = event.clientY;
      if (drag) {
        if (event.pointerId !== drag.id) return;
        if (!ignoreClick && Math.hypot(x - drag.startX, y - drag.startY) > 6) {
          ignoreClick = true;
          surface.setPointerCapture(event.pointerId);
        }
        if (ignoreClick) {
          const dx = drag.lastX - x,
            dy = drag.lastY - y;
          advance((Math.abs(dx) > Math.abs(dy) ? dx : dy) * 0.043);
        }
        drag.lastX = x;
        drag.lastY = y;
        return;
      }
      if (event.pointerType !== 'mouse') return;
      if (Math.abs(remaining) > 0.01 || focused) return;
      const card = event.target.closest('.frame');
      if (card) {
        driftX = camera.x;
        driftY = camera.y;
      } else if (!reduced.matches && !paused) {
        driftX = (0.5 - x / width) * 0.52;
        driftY = (0.5 - y / height) * 0.57;
      }
      label(card, x, y);
      invalidate();
    }
    function up(event) {
      if (event.pointerId !== drag?.id) return;
      drag = null;
      invalidate();
    }
    function leave() {
      if (focused) return;
      if (!paused) driftX = driftY = 0;
      clearHover();
      invalidate();
    }
    function blockDragClick(e) {
      if (ignoreClick && e.detail !== 0) {
        e.stopPropagation();
        ignoreClick = false;
      }
    }
    function focusIn({ target }) {
      if (suspended || !target.matches('.frame:focus-visible')) return;
      focused = true;
      remaining = 0;
      driftX = camera.x;
      driftY = camera.y;
      const rect = target.getBoundingClientRect();
      label(target, rect.left + rect.width / 2, rect.bottom);
      invalidate();
    }
    function focusOut() {
      focused = false;
      clearHover();
      invalidate();
    }
    function keys(event) {
      if (event.ctrlKey || event.altKey || event.metaKey || suspended) return;
      if (event.key === ' ' && !event.target.closest('button,a,input')) {
        event.preventDefault();
        setPaused((value) => !value);
        return;
      }
      const by = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -3, ArrowRight: 3, PageUp: -12, PageDown: 12 }[
        event.key
      ];
      if (by) {
        event.preventDefault();
        advance(by);
      }
    }
    const listeners = [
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
      [window, 'resize', resize],
      [document, 'visibilitychange', invalidate],
    ];
    listeners.forEach(([target, ...args]) => target.addEventListener(...args));
    resize();
    if (surface.contains(document.activeElement)) focusIn({ target: document.activeElement });
    return () => {
      cancelAnimationFrame(raf);
      listeners.forEach(([target, ...args]) => target.removeEventListener(...args));
      if (tip.current) tip.current.hidden = true;
    };
  }, [frames, still, paused, suspended, setPaused, travel]);

  return (
    <div className="flight">
      <div
        className="stage"
        ref={stage}
        tabIndex={-1}
        role="group"
        aria-label={zh ? '作品漫游' : 'Gallery flight'}
      >
        {frames.map(({ work, crop, zoom }, i) => (
          <button
            type="button"
            className="frame"
            key={work.id}
            data-index={i}
            tabIndex={-1}
            aria-label={work.name}
            onClick={() => onSelect(work)}
          >
            <Cover
              work={work}
              staged
              style={{ objectPosition: crop + '% 50%', transform: `scale(${zoom})` }}
            />
          </button>
        ))}
      </div>
      <div ref={tip} className="frame-tip" aria-hidden="true" hidden />
      <div className="flight-tools">
        <button
          className="transport"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? (zh ? '继续漫游' : 'Play gallery') : zh ? '暂停漫游' : 'Pause gallery'}
        >
          {paused ? <Play weight="fill" /> : <Pause weight="fill" />}
        </button>
        {locale}
        {!used && <span className="hint">{zh ? '滚动穿梭' : 'scroll to travel'}</span>}
      </div>
      <div className="readout" aria-hidden="true">
        <div>gpt-6 astra — {works.length} games &amp; experiments</div>
        <div ref={meter}>frames passed 000 · 1.0×</div>
      </div>
    </div>
  );
}
