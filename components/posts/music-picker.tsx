"use client";

import { ExternalLink, Loader2, Music2, Pause, Play, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { musicPreviewSrc, useMusicSearch, type MusicTrack, type PostMusic, type ReelSeconds } from "@/lib/posts";
import { cn } from "@/lib/utils";

export const trackLength = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function Cover({ music, className }: { music: PostMusic; className?: string }) {
  return music.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- Instagram's CDN
    <img src={music.coverUrl} alt="" className={cn("shrink-0 rounded-md object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-md bg-indigo-50", className)}>
      <Music2 className="size-4 text-indigo-400" aria-hidden />
    </span>
  );
}

/**
 * One audio element: playing a track stops the one before. The sound comes
 * through our API (browsers and blockers often refuse Meta's CDN).
 */
export function usePreviewPlayer(slug: string) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  function toggle(track: MusicTrack) {
    if (!track.previewUrl) return;
    if (playing === track.audioId) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    const element = new Audio(musicPreviewSrc(slug, track.audioId));
    element.onended = () => setPlaying(null);
    element.onerror = () => setPlaying(null);
    audio.current = element;
    void element.play().catch(() => setPlaying(null));
    setPlaying(track.audioId);
  }

  function stop() {
    audio.current?.pause();
    setPlaying(null);
  }

  return { playing, toggle, stop };
}

/** Instagram's music for apps: trending first, then whatever the owner searches. */
export function MusicPicker({
  slug,
  onPick,
  onClose,
}: {
  slug: string;
  onPick: (track: MusicTrack) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  // Search once typing pauses.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(q), 300);
    return () => clearTimeout(timer);
  }, [q]);
  const { data, isPending, isFetching, error } = useMusicSearch(slug, query);
  const player = usePreviewPlayer(slug);
  const tracks = data?.tracks ?? [];

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          autoFocus
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search songs or artists"
          className="pl-9"
          aria-label="Search Instagram music"
        />
        {isFetching ? (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-slate-400" />
        ) : null}
      </div>
      <p className="text-xs text-slate-500">
        {query.trim() ? `Songs for “${query.trim()}”` : "Trending on Instagram"} · from Instagram&apos;s music for apps
      </p>
      {isPending && !data ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Loading songs…
        </p>
      ) : error ? (
        <p className="text-sm text-destructive">{error instanceof Error ? error.message : "Songs didn't load."}</p>
      ) : tracks.length ? (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
          {tracks.map((track) => (
            <li key={track.audioId} className="flex items-center gap-3 px-2.5 py-2">
              <Cover music={track} className="size-10" />
              <button
                type="button"
                onClick={() => onPick(track)}
                className="min-w-0 flex-1 text-left"
                aria-label={`Use ${track.title}`}
              >
                <span className="block truncate text-sm font-medium text-slate-900">{track.title}</span>
                <span className="block truncate text-xs text-slate-500">
                  {[track.artist, trackLength(track.durationMs)].filter(Boolean).join(" · ")}
                </span>
              </button>
              {track.previewUrl ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => player.toggle(track)}
                  aria-label={player.playing === track.audioId ? "Stop the preview" : `Listen to ${track.title}`}
                >
                  {player.playing === track.audioId ? <Pause className="size-4" /> : <Play className="size-4" />}
                </Button>
              ) : track.instagramUrl ? (
                <a
                  href={track.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  aria-label={`Listen to ${track.title} on Instagram`}
                  title="Listen on Instagram"
                >
                  <ExternalLink className="size-4" />
                </a>
              ) : null}
              <Button type="button" size="sm" variant="outline" onClick={() => onPick(track)}>
                Use
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No songs found. Try another word.</p>
      )}
      <Button size="sm" variant="ghost" onClick={onClose}>
        Back
      </Button>
    </div>
  );
}

/** The chosen song, with its length buttons. */
export function MusicChoice({
  music,
  playing,
  onToggle,
  seconds,
  onSeconds,
  onChange,
  onRemove,
  options,
}: {
  music: MusicTrack;
  /** True while the song's preview plays. */
  playing: boolean;
  onToggle: () => void;
  seconds: ReelSeconds;
  onSeconds: (seconds: ReelSeconds) => void;
  onChange: () => void;
  onRemove: () => void;
  options: readonly ReelSeconds[];
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Cover music={music} className="size-11" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-slate-900">{music.title}</span>
          <span className="block truncate text-xs text-slate-500">
            {[music.artist, trackLength(music.durationMs)].filter(Boolean).join(" · ")}
          </span>
        </span>
        {music.previewUrl ? (
          <Button
            type="button"
            size="icon"
            variant={playing ? "default" : "outline"}
            onClick={onToggle}
            aria-label={playing ? "Pause the song" : `Play ${music.title}`}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          </Button>
        ) : music.instagramUrl ? (
          <a
            href={music.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            title="Instagram gives no preview of this song here"
          >
            <ExternalLink className="size-3.5" /> Listen on Instagram
          </a>
        ) : null}
        <Button size="sm" variant="outline" onClick={onChange}>
          Change
        </Button>
        <Button size="sm" variant="ghost" onClick={onRemove} aria-label="Remove the music">
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-600">Length</span>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Reel length">
          {options.map((option) => {
            const tooLong = music.durationMs > 0 && music.durationMs < option * 1000;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={seconds === option}
                disabled={tooLong}
                onClick={() => onSeconds(option)}
                className={cn(
                  "rounded-lg border px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
                  seconds === option
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 text-slate-600 hover:border-slate-300",
                )}
              >
                {option}s
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Posted as a Reel: your photo with a slow zoom. Instagram picks which part of the song plays.
      </p>
    </div>
  );
}

/**
 * What the Reel will look like: the cropped photo in a 9:16 frame over a
 * blurred copy, zooming slowly, with the song's preview when Instagram gives one.
 * Instagram itself has no preview before posting.
 */
type PreviewState = "loading" | "playing" | "paused" | "ended" | "error";

/**
 * Our own Reel preview (Meta has none): the cropped photo with the same slow
 * zoom as the real video, played in step with the song's preview. A real
 * player (play/pause, progress, time) so the owner can see it running.
 */
export function ReelPreview({
  photoUrl,
  seconds,
  previewUrl,
  onClose,
}: {
  photoUrl: string;
  seconds: number;
  /** Our API's preview route for the song; null when Instagram gives none. */
  previewUrl: string | null;
  onClose: () => void;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<PreviewState>(previewUrl ? "loading" : "playing");
  const [elapsed, setElapsed] = useState(0);
  // Bumped to restart the zoom from the start.
  const [run, setRun] = useState(0);

  // Without a song the zoom alone plays; a timer stands in for the audio clock.
  useEffect(() => {
    if (previewUrl || state !== "playing") return;
    const started = performance.now() - elapsed * 1000;
    const timer = setInterval(() => {
      const now = (performance.now() - started) / 1000;
      if (now >= seconds) {
        setElapsed(seconds);
        setState("ended");
      } else setElapsed(now);
    }, 100);
    return () => clearInterval(timer);
    // elapsed is read once when play starts; including it would restart the timer every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl, state, seconds, run]);

  // Try to start on open (the owner just clicked "Preview the Reel").
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    void element.play().catch(() => setState((now) => (now === "error" ? now : "paused")));
    return () => element.pause();
  }, []);

  function play() {
    const element = audio.current;
    const restart = state === "ended";
    if (restart) {
      setElapsed(0);
      setRun((value) => value + 1);
    }
    if (!element) {
      setState("playing");
      return;
    }
    if (state === "error") element.load();
    else if (restart) element.currentTime = 0;
    setState("loading");
    void element.play().catch(() => setState("error"));
  }

  function pause() {
    audio.current?.pause();
    setState("paused");
  }

  const running = state === "playing";
  const progress = Math.min(1, elapsed / seconds);
  const clock = (value: number) => `0:${String(Math.floor(value)).padStart(2, "0")}`;

  return (
    <div className="space-y-2">
      <style>{`@keyframes reel-zoom { from { transform: scale(1); } to { transform: scale(1.12); } }`}</style>
      {previewUrl ? (
        <audio
          ref={audio}
          src={previewUrl}
          preload="auto"
          onPlaying={() => setState("playing")}
          onWaiting={() => setState((now) => (now === "playing" ? "loading" : now))}
          onTimeUpdate={(event) => {
            const now = event.currentTarget.currentTime;
            if (now >= seconds) {
              event.currentTarget.pause();
              setElapsed(seconds);
              setState("ended");
            } else setElapsed(now);
          }}
          onEnded={() => setState("ended")}
          onError={() => setState("error")}
        />
      ) : null}
      <div className="relative mx-auto aspect-[9/16] w-52 overflow-hidden rounded-xl bg-black shadow-lg">
        <div
          key={run}
          className="absolute inset-0"
          style={{
            animation: `reel-zoom ${seconds}s linear forwards`,
            animationPlayState: running ? "running" : "paused",
            transformOrigin: "center",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
          <img src={photoUrl} alt="" className="absolute inset-0 size-full scale-110 object-cover blur-xl" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
          <img src={photoUrl} alt="Reel preview" className="absolute inset-0 size-full object-contain" />
        </div>
        <span className="absolute left-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white">
          Reel · {seconds}s
        </span>
        <button
          type="button"
          onClick={running || state === "loading" ? pause : play}
          aria-label={running ? "Pause the preview" : state === "loading" ? "Loading the song" : "Play the preview"}
          className={cn(
            "absolute inset-0 flex items-center justify-center transition-opacity",
            running ? "opacity-0 hover:opacity-100" : "opacity-100",
          )}
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
            {state === "loading" ? (
              <Loader2 className="size-6 animate-spin" />
            ) : running ? (
              <Pause className="size-6" />
            ) : (
              <Play className="ml-1 size-6" />
            )}
          </span>
        </button>
        <div className="absolute inset-x-2 bottom-2 space-y-1">
          <div className="h-1 overflow-hidden rounded-full bg-white/30">
            <div className="h-full rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="flex justify-between text-[10px] font-medium text-white drop-shadow">
            <span>{clock(elapsed)}</span>
            <span>{clock(seconds)}</span>
          </div>
        </div>
      </div>
      <p className="text-center text-xs text-slate-500" role="status">
        {state === "error"
          ? "The song's preview didn't load. Press play to try again."
          : state === "loading"
            ? "Loading the song…"
            : previewUrl
              ? "With the song's preview. Instagram may use a different part of the song."
              : "Instagram gave no preview of this song; it plays once posted."}
      </p>
      <div className="flex justify-center gap-2">
        <Button size="sm" variant="outline" onClick={running || state === "loading" ? pause : play}>
          {running || state === "loading" ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running || state === "loading" ? "Pause" : state === "ended" ? "Play again" : "Play"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close preview
        </Button>
      </div>
    </div>
  );
}
