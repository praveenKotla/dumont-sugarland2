'use client';

import React, { useState } from 'react';
import { Play, Film } from 'lucide-react';

export default function StoreVideoPlayer({
  src = '/videos/sugarland-store.mp4',
  poster = '/images/store/store-1.jpg',
}: {
  src?: string;
  poster?: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="relative w-full aspect-video rounded-3xl overflow-hidden border border-espresso/15 bg-[#F7F5F0] flex flex-col items-center justify-center text-center p-6 sm:p-10">
        <div className="w-16 h-16 rounded-full bg-olive/10 text-olive flex items-center justify-center mb-4">
          <Play className="w-7 h-7 ml-0.5" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive mb-1.5">
          Sugar Land Store Video
        </p>
        <h3 className="font-serif text-2xl text-espresso">
          Inside Dumont Creamery &amp; Café
        </h3>
        <p className="text-sm text-espresso/70 max-w-md mt-2 leading-relaxed">
          Store tour video coming soon. Add your video file at{' '}
          <code className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-espresso/10">
            public/videos/sugarland-store.mp4
          </code>{' '}
          and it will play right here automatically.
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-espresso/60">
          <Film className="w-3.5 h-3.5 text-olive" />
          16:9 HD Video Ready
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video rounded-3xl overflow-hidden border border-espresso/15 bg-black shadow-lg">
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
