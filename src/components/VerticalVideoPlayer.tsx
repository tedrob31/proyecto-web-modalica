"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Volume2, VolumeX } from "lucide-react";

interface VerticalVideoPlayerProps {
  src: string | null;
  title: string;
}

export function VerticalVideoPlayer({ src, title }: VerticalVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const muteToggleRef = useRef<HTMLButtonElement | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [needsPlayTap, setNeedsPlayTap] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    let cancelled = false;

    async function startPlayback() {
      if (!video) return;
      try {
        video.muted = false;
        await video.play();
        if (!cancelled) {
          setIsMuted(false);
          setNeedsPlayTap(false);
        }
      } catch {
        // Browsers block unmuted autoplay before user interaction; fall back to muted loop
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) {
            setIsMuted(true);
            setNeedsPlayTap(false);
          }
        } catch {
          if (!cancelled) {
            setIsMuted(true);
            setNeedsPlayTap(true);
          }
        }
      }
    }

    startPlayback();

    return () => {
      cancelled = true;
    };
  }, [src]);

  // Unmute on the visitor's very first interaction anywhere on the page
  useEffect(() => {
    if (!src || (!isMuted && !needsPlayTap)) return;

    function handleFirstInteraction(event: Event) {
      const video = videoRef.current;
      if (!video) return;

      const target = event.target as Node | null;
      if (target && muteToggleRef.current?.contains(target)) {
        return;
      }

      video.muted = false;
      setIsMuted(false);
      if (video.paused) {
        video.play().catch(() => undefined);
      }
      setNeedsPlayTap(false);
    }

    window.addEventListener("pointerdown", handleFirstInteraction, { once: true });
    window.addEventListener("keydown", handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };
  }, [src, isMuted, needsPlayTap]);

  async function handleSurfaceClick() {
    const video = videoRef.current;
    if (!video) return;

    if (needsPlayTap) {
      video.muted = false;
      try {
        await video.play();
        setIsMuted(false);
        setNeedsPlayTap(false);
      } catch {
        video.muted = true;
        await video.play().catch(() => undefined);
        setIsMuted(true);
        setNeedsPlayTap(false);
      }
      return;
    }

    if (video.muted) {
      video.muted = false;
      setIsMuted(false);
      if (video.paused) {
        await video.play().catch(() => undefined);
      }
      return;
    }

    if (video.paused) {
      await video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }

  function handleMuteToggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (video.paused) {
      video.play().catch(() => undefined);
      setNeedsPlayTap(false);
    }
  }

  const frameClass =
    "relative mx-auto aspect-[9/16] w-full max-w-[360px] sm:w-auto sm:h-[62dvh] sm:max-h-[640px] sm:min-h-[340px] overflow-hidden rounded-[26px]";

  if (!src) {
    return (
      <div
        className={`${frameClass} border border-neutral-200 bg-neutral-50 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.12)] flex items-center justify-center p-8 text-center`}
      >
        <div className="space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-200/70 text-neutral-500">
            <Play className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-neutral-600">
            Video en preparación
          </p>
          <p className="text-xs text-neutral-400">
            Sube y activa un video vertical desde el panel administrador.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={handleSurfaceClick}
      role="button"
      tabIndex={0}
      aria-label={`Reproducir o activar sonido de ${title}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleSurfaceClick();
        }
      }}
      className={`${frameClass} group cursor-pointer select-none bg-neutral-950 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.22)] ring-1 ring-neutral-900/10`}
    >
      <video
        ref={videoRef}
        key={src}
        src={src}
        autoPlay
        loop
        playsInline
        preload="auto"
        className="h-full w-full object-cover"
      />

      {needsPlayTap && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[1px]">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-5 py-2.5 text-sm font-semibold text-neutral-900 shadow-lg">
            <Play className="h-4 w-4 fill-neutral-900" />
            Reproducir video
          </span>
        </div>
      )}

      {!needsPlayTap && (
        <button
          ref={muteToggleRef}
          type="button"
          onClick={handleMuteToggle}
          aria-label={isMuted ? "Activar sonido" : "Silenciar sonido"}
          className={`absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full backdrop-blur-md transition ${
            isMuted
              ? "animate-pulse bg-neutral-950/85 px-3.5 py-2 text-xs font-semibold text-white shadow-md ring-1 ring-white/25 hover:bg-neutral-950"
              : "bg-black/45 p-2 text-white hover:bg-black/70"
          }`}
        >
          {isMuted ? (
            <>
              <VolumeX className="h-4 w-4" />
              <span>Toca para activar sonido</span>
            </>
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
      )}
    </div>
  );
}
