"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Banner {
  _id: string;
  title?: string;
  imageUrl: string;
  linkUrl?: string;
  isActive?: boolean;
}

interface HeroBannerSliderProps {
  /** First slide (the homepage hero: heading, buttons, mentor photo). */
  leadSlide: ReactNode;
  /** Which active Promotional Banners follow it (Admin > Settings). */
  match: (banner: Banner) => boolean;
  intervalMs?: number;
}

const SWIPE_PX = 60;

// Full-width homepage slider. Slide 1 is the hero; the next slides are the
// matching admin banners, each shown whole on a blurred full-width backdrop.
// All slides share one grid cell, so the slider is as tall as the hero and
// never jumps. Auto-advances, pauses on hover / focus, swipe on phones.
export function HeroBannerSlider({ leadSlide, match, intervalMs = 6000 }: HeroBannerSliderProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const matchRef = useRef(match);

  useEffect(() => {
    let alive = true;
    fetch("/api/v1/public/banners")
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        const list: Banner[] = Array.isArray(d?.data) ? d.data : [];
        setBanners(list.filter((b) => b?.imageUrl && b.isActive !== false && matchRef.current(b)));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const count = banners.length + 1;

  const go = useCallback((step: number) => {
    setIndex((i) => (i + step + count) % count);
  }, [count]);

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => go(1), intervalMs);
    return () => clearInterval(t);
  }, [count, paused, intervalMs, go]);

  const open = (banner: Banner) => {
    const raw = banner.linkUrl?.trim();
    if (!raw) return;
    try {
      const url = new URL(raw, window.location.origin);
      const sameSite = url.hostname.replace(/^www\./, "") === window.location.hostname.replace(/^www\./, "");
      if (sameSite) router.push(`${url.pathname}${url.search}${url.hash}`);
      else window.open(url.toString(), "_blank", "noopener,noreferrer");
    } catch {
      window.open(`https://${raw}`, "_blank", "noopener,noreferrer");
    }
  };

  const slideMotion = (i: number) => {
    const active = i === index;
    const offset = reduceMotion ? 0 : (i < index ? -40 : 40);
    return {
      animate: { opacity: active ? 1 : 0, x: active ? 0 : offset },
      transition: { duration: reduceMotion ? 0.15 : 0.6, ease: [0.22, 1, 0.36, 1] as const },
      style: { gridArea: "1 / 1", zIndex: active ? 1 : 0, pointerEvents: active ? ("auto" as const) : ("none" as const) },
      "aria-hidden": !active,
    };
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      className="relative w-full overflow-hidden bg-white dark:bg-[#070D1F]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <motion.div
        className="grid"
        drag={count > 1 ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => {
          if (info.offset.x < -SWIPE_PX) go(1);
          else if (info.offset.x > SWIPE_PX) go(-1);
        }}
      >
        <motion.div {...slideMotion(0)} initial={false} className="min-w-0">
          {leadSlide}
        </motion.div>

        {banners.map((b, i) => (
          <motion.div
            key={b._id}
            {...slideMotion(i + 1)}
            initial={false}
            className="relative min-w-0 overflow-hidden bg-[#0A1430]"
          >
            {/* full-width ambient backdrop: the banner itself, blurred */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.imageUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover blur-3xl opacity-60" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#0A1430]/30 via-[#0A1430]/50 to-[#0A1430]/85" />
            <button
              type="button"
              tabIndex={i + 1 === index ? 0 : -1}
              onClick={() => open(b)}
              aria-label={b.title || "Shakti Test Series"}
              className={`absolute inset-0 flex items-center justify-center px-3 pt-4 pb-12 sm:px-16 sm:pt-8 sm:pb-14 ${b.linkUrl ? "cursor-pointer" : "cursor-default"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.imageUrl}
                alt={b.title || "Shakti Test Series banner"}
                draggable={false}
                className="max-h-full max-w-full select-none rounded-xl sm:rounded-2xl object-contain shadow-[0_30px_80px_-25px_rgba(0,0,0,0.8)] ring-1 ring-white/15"
              />
            </button>
          </motion.div>
        ))}
      </motion.div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous slide"
            className="absolute left-3 lg:left-6 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-lg ring-1 ring-slate-900/10 transition hover:bg-white md:flex"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next slide"
            className="absolute right-3 lg:right-6 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-lg ring-1 ring-slate-900/10 transition hover:bg-white md:flex"
          >
            <ChevronRight className="h-6 w-6" />
          </button>

          <div className="absolute bottom-3 sm:bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900/35 px-3 py-1.5 backdrop-blur">
            {Array.from({ length: count }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show slide ${i + 1} of ${count}`}
                aria-current={i === index}
                className={`h-2 rounded-full transition-all duration-300 ${i === index ? "w-7 bg-emerald-400" : "w-2 bg-white/60 hover:bg-white"}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default HeroBannerSlider;
