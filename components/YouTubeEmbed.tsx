"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";
import { toYouTubeEmbedUrl, toYouTubeThumbnailUrl } from "@/lib/youtube";

interface YouTubeEmbedProps {
  videoId: string;
  title: string;
}

export default function YouTubeEmbed({ videoId, title }: YouTubeEmbedProps) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="w-full rounded-lg overflow-hidden border" style={{ aspectRatio: "16 / 9" }}>
        <iframe
          src={toYouTubeEmbedUrl(videoId, { autoplay: true })}
          title={title}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play video: ${title}`}
      className="group relative block w-full overflow-hidden rounded-lg border bg-black text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ aspectRatio: "16 / 9" }}
    >
      <Image
        src={toYouTubeThumbnailUrl(videoId)}
        alt={title}
        fill
        sizes="(max-width: 768px) 100vw, 768px"
        className="!m-0 object-cover transition-transform duration-200 group-hover:scale-[1.02]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-black/30 transition-colors group-hover:bg-black/25"
      />
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 flex h-12 w-[68px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-[#ff0033] shadow-lg transition-transform duration-150 group-hover:scale-105"
      >
        <Play className="h-6 w-6 fill-white text-white" />
      </span>
    </button>
  );
}
