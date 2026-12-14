import React, { useEffect, useRef } from "react";
import { getMediaUrl } from "../utils/api";
import { isVideoMedia } from "../utils/media";

/**
 * Renders project media — a cover, dock tile, case study hero, or showcase block —
 * picking <video> or <img> from the file itself, with full mobile autoplay lifecycle
 * (iOS Safari muted/playsInline enforcement, IntersectionObserver decoder budgeting,
 * and bfcache / visibility / first-touch recovery).
 *
 * `mediaType` is the optional stored hint (e.g. heroMediaType); detection falls back
 * to the URL's extension when it is absent or wrong.
 */
const ProjectMedia = ({
  url,
  mediaType,
  alt = "",
  className,
  style,
  controls = false,
  poster,
  preload = "auto",
  onError,
  ...rest
}) => {
  const resolved = getMediaUrl(url);
  const isVideo = Boolean(resolved) && isVideoMedia(url, mediaType);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!isVideo) return;
    const video = videoRef.current;
    if (!video) return;

    let isNearViewport = true;
    let disposed = false;

    const enforceInlineMuted = (v) => {
      v.defaultMuted = true;
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "true");
      v.setAttribute("x5-playsinline", "true");
    };

    const tryPlay = () => {
      if (disposed || !isNearViewport) return;
      const v = videoRef.current;
      if (!v) return;
      enforceInlineMuted(v);
      if (v.paused) {
        const p = v.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {});
        }
      }
    };

    enforceInlineMuted(video);
    tryPlay();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") tryPlay();
    };
    const handleTouch = () => {
      if (videoRef.current && videoRef.current.paused) tryPlay();
    };

    video.addEventListener("loadeddata", tryPlay);
    video.addEventListener("canplay", tryPlay);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pageshow", tryPlay);
    window.addEventListener("focus", tryPlay);
    window.addEventListener("touchstart", handleTouch, { passive: true, once: true });

    let observer = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isNearViewport = entry.isIntersecting;
          if (entry.isIntersecting) {
            tryPlay();
          } else if (!controls && videoRef.current && !videoRef.current.paused) {
            // Pause offscreen videos so mobile devices don't exhaust hardware decoder slots
            videoRef.current.pause();
          }
        },
        { rootMargin: "250px 0px", threshold: 0.01 }
      );
      observer.observe(video);
    }

    return () => {
      disposed = true;
      video.removeEventListener("loadeddata", tryPlay);
      video.removeEventListener("canplay", tryPlay);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pageshow", tryPlay);
      window.removeEventListener("focus", tryPlay);
      window.removeEventListener("touchstart", handleTouch);
      if (observer) observer.disconnect();
    };
  }, [resolved, isVideo, controls]);

  if (!resolved) return null;

  if (isVideo) {
    // loading/decoding are <img>-only hints; drop them rather than emit them on <video>.
    const { loading, decoding, ...videoProps } = rest;
    const mergedStyle = {
      ...(controls ? {} : { pointerEvents: "none", userSelect: "none" }),
      transform: "translateZ(0)",
      WebkitTransform: "translateZ(0)",
      backfaceVisibility: "hidden",
      WebkitBackfaceVisibility: "hidden",
      ...style,
    };

    return (
      <video
        key={resolved}
        ref={videoRef}
        src={resolved}
        poster={poster}
        className={className}
        style={mergedStyle}
        controls={controls}
        autoPlay
        muted
        loop
        playsInline
        webkit-playsinline="true"
        x5-playsinline="true"
        disablePictureInPicture
        disableRemotePlayback
        preload={preload}
        onError={onError}
        {...videoProps}
      />
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      style={style}
      onError={onError}
      {...rest}
    />
  );
};

export default ProjectMedia;
