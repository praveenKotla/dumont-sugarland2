'use client';

import React, { useState } from 'react';
import { Play, Film } from 'lucide-react';

export default function StoreVideoPlayer({
  src = '/videos/sugarland-store.mp4',
  poster = '/images/store/store-video-poster.jpg',
}: {
  src?: string;
  poster?: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className="relative w-full max-w-xs sm:max-w-sm mx-auto aspect-[9/16] rounded-3xl overflow-hidden border border-white/15 flex flex-col items-center justify-center text-center p-6 sm:p-8 text-white shadow-lg"
        style={{ backgroundColor: '#194C48' }}
      >
        <div className="w-16 h-16 rounded-full bg-white/10 text-white flex items-center justify-center mb-4">
          <Play className="w-7 h-7 ml-0.5" />
        </div>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/75 mb-1.5">
          Sugar Land Store Video
        </p>
        <h3 className="font-serif text-2xl text-white">
          Inside Dumont Creamery &amp; Café
        </h3>
        <p className="text-sm text-white/75 max-w-xs mt-2 leading-relaxed">
          Place your video file at{' '}
          <code className="font-mono text-xs bg-white/10 px-2 py-0.5 rounded">
            public/videos/sugarland-store.mp4
          </code>{' '}
          and it will play right here automatically.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-white/65">
          <Film className="w-3.5 h-3.5" />
          9:16 Vertical HD Video Ready
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative w-full max-w-xs sm:max-w-sm mx-auto aspect-[9/16] rounded-3xl overflow-hidden border border-espresso/15 shadow-xl"
      style={{ backgroundColor: '#154040' }}
    >
      <video
        controls
        playsInline
        preload="metadata"
        poster={poster}
        onError={() => setHasError(true)}
        className="w-full h-full object-cover"
      >
        <source src={src} type="video/mp4" />
        Your browser does not support HTML5 video.
      </video>
    </div>
  );
}
