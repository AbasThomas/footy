"use client";

import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import type { StreamingSource } from "@/lib/types";

/**
 * HLS/DASH-capable video player built on hls.js with native HLS fallback
 * (Safari). DASH sources are opened via the provider's embed/external page
 * since dash.js is not bundled by default.
 */
export function VideoPlayer({ source }: { source: StreamingSource }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [quality, setQuality] = useState<number>(-1);
  const [levels, setLevels] = useState<{ height: number; bitrate: number }[]>([]);

  const isHls = source.type === "HLS" || /\.m3u8($|\?)/i.test(source.url);
  const isDash = source.type === "DASH" || /\.mpd($|\?)/i.test(source.url);
  const isEmbed = source.type === "EMBED";

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isHls) return;

    setLoading(true);
    setError(null);

    let destroyed = false;

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = source.url;
      video.addEventListener("loadedmetadata", () => setLoading(false));
      video.addEventListener("error", () => setError("Stream failed to load"));
      return () => {
        video.removeAttribute("src");
      };
    }

    let hls: Hls;
    import("hls.js").then(({ default: HlsCtor }) => {
      if (destroyed || !videoRef.current) return;
      if (!HlsCtor.isSupported()) {
        setError("HLS is not supported in this browser");
        setLoading(false);
        return;
      }
      hls = new HlsCtor({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
      });
      hlsRef.current = hls;
      hls.loadSource(source.url);
      hls.attachMedia(video);

      hls.on(HlsCtor.Events.MANIFEST_PARSED, (_e, data) => {
        if (destroyed) return;
        setLevels(
          data.levels.map((l) => ({ height: l.height, bitrate: l.bitrate })),
        );
        setLoading(false);
      });
      hls.on(HlsCtor.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          switch (data.type) {
            case HlsCtor.ErrorTypes.NETWORK_ERROR:
              setError("Network error — retrying…");
              hls.startLoad();
              break;
            case HlsCtor.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setError("Playback error");
              hls.destroy();
          }
        }
      });
    });

    return () => {
      destroyed = true;
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [source.url, isHls]);

  // Embed / external sources can't play inline.
  if (isEmbed || isDash || source.type === "EXTERNAL") {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-xl border border-edge bg-black p-6 text-center">
        <p className="text-sm text-zinc-400">
          This source opens on the provider&apos;s official page.
        </p>
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md bg-pitch px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-lime-300"
        >
          Watch on {source.label}
        </a>
        {source.attribution && (
          <p className="text-xs text-zinc-600">Stream provided by {source.attribution}</p>
        )}
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-edge bg-black">
      <video
        ref={videoRef}
        controls
        playsInline
        className="h-full w-full"
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
      />

      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-zinc-600 border-t-pitch" />
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center">
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={() => {
              setError(null);
              videoRef.current?.load();
            }}
            className="rounded-md border border-edge px-4 py-1.5 text-xs text-zinc-300 hover:border-zinc-500"
          >
            Retry
          </button>
        </div>
      )}

      {levels.length > 1 && (
        <div className="absolute bottom-14 right-3">
          <select
            value={quality}
            onChange={(e) => {
              const v = Number(e.target.value);
              setQuality(v);
              if (hlsRef.current) hlsRef.current.currentLevel = v;
            }}
            className="rounded-md border border-edge bg-zinc-900/90 px-2 py-1 text-xs text-zinc-200"
            aria-label="Quality"
          >
            <option value={-1}>Auto</option>
            {levels.map((l, i) => (
              <option key={i} value={i}>
                {l.height}p
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
