export function extractYouTubeVideoId(url: string): string | null {
  try {
    const trimmed = url.trim();
    if (!trimmed) return null;
    let m = trimmed.match(/^https?:\/\/youtu\.be\/([\w-]{6,})/i);
    if (m) return m[1];
    m = trimmed.match(/[?&]v=([\w-]{6,})/i);
    if (m) return m[1];
    m = trimmed.match(/youtube\.com\/shorts\/([\w-]{6,})/i);
    if (m) return m[1];
    m = trimmed.match(/youtube\.com\/embed\/([\w-]{6,})/i);
    if (m) return m[1];
    return null;
  } catch {
    return null;
  }
}

export function toYouTubeEmbedUrl(videoId: string, options?: { autoplay?: boolean }): string {
  const base = `https://www.youtube.com/embed/${videoId}`;
  return options?.autoplay ? `${base}?autoplay=1&rel=0` : base;
}

export function toYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
