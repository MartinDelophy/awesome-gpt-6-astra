import { useEffect, useRef } from 'react';
import { PAGES, preview } from './catalog.js';

// Catalog tiles use native lazy loading. Gallery transforms are animated, so the
// stage assigns src just before each frame enters the visible depth range.
export default function Cover({ work, staged = false }) {
  const image = useRef(null);
  const url = (staged && PAGES && work.galleryUrl) || preview(work, true);
  useEffect(() => {
    const img = image.current;
    if (url && img?.hidden) {
      img.hidden = false;
      img.src = url;
    }
  }, [work, url]);

  function recover({ currentTarget: img }) {
    const full = preview(work);
    if (full && img.getAttribute('src') !== full) {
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
          onLoad={({ currentTarget: img }) => {
            if (!staged && !work.aspectRatio && img.naturalHeight)
              img.parentElement.style.setProperty('--ratio', img.naturalWidth / img.naturalHeight);
          }}
          onError={recover}
        />
      )}
      <span>{work.name}</span>
    </>
  );
}
