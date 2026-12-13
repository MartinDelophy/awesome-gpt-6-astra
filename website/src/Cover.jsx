import { useEffect, useRef } from 'react';
import { PAGES, preview } from './catalog.js';

// Catalog tiles use native lazy loading. Gallery transforms are animated, so the
// stage assigns src just before each frame enters the visible depth range.
export default function Cover({ work, staged = false, style }) {
  const image = useRef(null);
  const portrait = staged && PAGES && work.galleryUrl;
  const url = portrait || preview(work, true);
  useEffect(() => {
    const img = image.current;
    if (url && img?.hidden) {
      img.hidden = false;
      if (portrait) img.removeAttribute('style');
      img.src = url;
    }
  }, [work, url, portrait]);

  function recover({ currentTarget: img }) {
    const full = preview(work);
    if (full && img.getAttribute('src') !== full) {
      if (portrait) Object.assign(img.style, style);
      img.src = full;
    } else img.hidden = true;
  }

  return (
    <>
      {url && (
        <img
          key={url}
          ref={image}
          data-src={staged ? url : undefined}
          src={staged ? undefined : url}
          loading={staged ? 'eager' : 'lazy'}
          alt=""
          draggable="false"
          referrerPolicy="no-referrer"
          decoding="async"
          style={portrait ? undefined : style}
          onError={recover}
        />
      )}
      <span>{work.name}</span>
    </>
  );
}
