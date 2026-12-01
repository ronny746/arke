"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Zap } from "lucide-react";

interface Banner {
  _id: string;
  title?: string;
  imageUrl: string;
  linkUrl?: string;
  isActive?: boolean;
}

interface HeroBannerSliderProps {
  /** Which active Promotional Banners to show (Admin > Settings). */
  match: (banner: Banner) => boolean;
  /** Small label above the card, e.g. "Shakti Test Series · JEE Main 2027". */
  label?: string;
  /** Shown while there is no banner to show (none active, or offline). */
  fallback?: ReactNode;
  intervalMs?: number;
}

const SWIPE_PX = 60;

// Homepage hero slider: one framed 16:9 banner at a time, auto-advancing,
// pauses on hover / focus, swipe on phones, dots under the card.
export function HeroBannerSlider({ match, label, fallback = null, intervalMs = 4500 }: HeroBannerSliderProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [banners, setBanners] = useState<Banner[] | null>(null);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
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
      .catch(() => alive && setBanners([]));
    return () => {
      alive = false;
    };
  }, []);

  const count = banners?.length || 0;

  const go = useCallback(
    (step: number) => {
      if (count < 2) return;
      setDirection(step >= 0 ? 1 : -1);
      setIndex((i) => (i + step + count) % count);
    },
    [count],
  );

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = setInterval(() => go(1), intervalMs);
    return () => clearInterval(t);
  }, [count, paused, intervalMs, go]);

  // Preload the other slides so the next one never shows blank.
  useEffect(() => {
    banners?.forEach((b) => {
      const img = new window.Image();
      img.src = b.imageUrl;
    });
  }, [banners]);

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

  if (banners === null) {
    return (
      <div className="w-full max-w-[36rem]" aria-hidden="true">
        <div className="aspect-[16/9] w-full rounded-[1.75rem] bg-slate-100 animate-pulse" />
      </div>
    );
  }
  if (!count) return <>{fallback}</>;

  const current = banners[Math.min(index, count - 1)];
  const variants = {
    enter: (dir: number) => ({ x: reduceMotion ? 0 : dir * 48, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: reduceMotion ? 0 : dir * -48, opacity: 0 }),
  };

  return (
    <div
      className="relative w-full max-w-[36rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* soft brand glow behind the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 sm:-inset-10 -z-0 rounded-[3rem] bg-gradient-to-br from-[#2563EB]/25 via-[#23346B]/10 to-[#0C8044]/25 blur-3xl"
      />

      {label && (
        <div className="relative mb-3 flex justify-center md:justify-start">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23346B] px-3 py-1 text-[10px] sm:text-xs font-bold tracking-wide text-white shadow-md">
            <Zap className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-300" fill="currentColor" />
            {label}
          </span>
        </div>
      )}

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={label || "Featured"}
        className="group relative overflow-hidden rounded-[1.75rem] bg-[#0B1634] shadow-[0_24px_60px_-20px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/10"
      >
        <div className="relative aspect-[16/9] w-full">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.button
              key={current._id}
              type="button"
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0.15 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              drag={count > 1 ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(_, info) => {
                if (info.offset.x < -SWIPE_PX) go(1);
                else if (info.offset.x > SWIPE_PX) go(-1);
              }}
              onClick={() => open(current)}
              className={`absolute inset-0 block h-full w-full ${current.linkUrl ? "cursor-pointer" : "cursor-default"}`}
              aria-label={current.title || "Open banner"}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.imageUrl}
                alt={current.title || "ARKE Scholars banner"}
                draggable={false}
                className="h-full w-full select-none object-cover"
              />
            </motion.button>
          </AnimatePresence>
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-lg opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-lg opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="relative mt-3 flex items-center justify-center gap-2">
          {banners.map((b, i) => (
            <button
              key={b._id}
              type="button"
              onClick={() => {
                setDirection(i > index ? 1 : -1);
                setIndex(i);
              }}
              aria-label={`Show banner ${i + 1} of ${count}`}
              aria-current={i === index}
              className={`h-2 rounded-full transition-all duration-300 ${i === index ? "w-7 bg-[#0C8044]" : "w-2 bg-slate-300 hover:bg-slate-400"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default HeroBannerSlider;
