import React, { useState, useEffect, useRef } from 'react';
import { getCategoryLabel } from '../utils/format.js';

export function NewsImage({
  src,
  alt,
  sourceShort = 'NBZ',
  sourceColor = '#1b365d',
  category = 'gundem',
  aspectRatio = '16 / 9',
  className = '',
  eager = false,
}) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    setFailed(false);
    // If browser already failed loading this exact cached image
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0 && src) {
      setFailed(true);
    }
  }, [src]);

  const showFallback = !src || failed;

  return (
    <div
      className={`news-img-wrap ${className}`}
      style={{ aspectRatio }}
    >
      {showFallback ? (
        <div
          className="news-img-fallback"
          style={{
            borderTop: `3px solid ${sourceColor}`,
          }}
        >
          <span className="fallback-monogram" style={{ color: sourceColor }}>
            {sourceShort}
          </span>
          <span className="fallback-cat">{getCategoryLabel(category)}</span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={alt || ''}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          className="news-img"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
