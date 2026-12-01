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

// Full-width homepage banner: the current banner fills the width as a soft,
// blurred backdrop, with the banner itself as a large card in the middle.
// Auto-advances, pauses on hover / focus, swipe on phones.
export function HeroBannerSlider({ match, label, fallback = null, intervalMs = 5000 }: HeroBannerSliderProps) {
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

  // Preload every slide so the next one never shows blank.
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
      <section aria-hidden="true" className="w-full bg-[#0A1430] py-6 sm:py-10">
        <div className="mx-auto w-full max-w-4xl px-4">
          <div className="aspect-[16/9] w-full rounded-2xl sm:rounded-[1.75rem] bg-white/5 animate-pulse" />
        </div>
      </section>
    );
  }
  if (!count) return <>{fallback}</>;

  const current = banners[Math.min(index, count - 1)];
  const variants = {
    enter: (dir: number) => ({ x: reduceMotion ? 0 : dir * 60, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: reduceMotion ? 0 : dir * -60, opacity: 0 }),
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label || "Featured"}
      className="relative w-full overflow-hidden bg-[#0A1430]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* full-width ambient backdrop: the current banner, blurred */}
      <AnimatePresence initial={false}>
        <motion.div
          key={`bg-${current._id}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
          className="absolute inset-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.imageUrl} alt="" className="h-full w-full scale-125 object-cover blur-3xl opacity-70" />
        </motion.div>
      </AnimatePresence>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#0A1430]/40 via-[#0A1430]/55 to-[#0A1430]/90" />
      <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-3 sm:px-6 pt-5 pb-5 sm:pt-9 sm:pb-8">
        {label && (
          <span className="mb-3 sm:mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] sm:text-xs font-bold tracking-wide text-white backdrop-blur">
            <Zap className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-300" fill="currentColor" />
            {label}
          </span>
        )}

        <div className="relative flex w-full items-center justify-center gap-3 lg:gap-6">
          {count > 1 && (
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous banner"
              className="hidden md:flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/25"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <div className="relative w-full max-w-[min(56rem,calc((100svh-13rem)*16/9))] overflow-hidden rounded-2xl sm:rounded-[1.75rem] bg-[#0B1634] shadow-[0_30px_80px_-25px_rgba(0,0,0,0.75)] ring-1 ring-white/15">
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
                  transition={{ duration: reduceMotion ? 0.15 : 0.5, ease: [0.22, 1, 0.36, 1] }}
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
          </div>

          {count > 1 && (
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next banner"
              className="hidden md:flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/25"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>

        {count > 1 && (
          <div className="mt-4 sm:mt-5 flex items-center justify-center gap-2">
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
                className={`h-2 rounded-full transition-all duration-300 ${i === index ? "w-8 bg-emerald-400" : "w-2 bg-white/40 hover:bg-white/70"}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default HeroBannerSlider;
