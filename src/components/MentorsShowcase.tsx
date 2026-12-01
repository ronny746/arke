"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, X } from "lucide-react";
import { MENTORS, type Mentor } from "@/data/mentors";
import { AllMentors } from "@/components/AllMentors";

export interface FeaturedMentor {
  name: string;
  tag: string; // "MIT - USA | AIR 4", "IIT-K • IIM-A", "AIR 5 (IIT-B)"
  image: string;
}

const SHORT: Record<string, string> = {
  "IIT Bombay": "IIT Bombay",
  "IIT Kharagpur": "IIT KGP",
  "IIT Gandhinagar": "IIT GN",
  "IISc Bengaluru": "IISc",
};

// Compact mentors block: one row of featured rankers, two slowly sliding rows
// of every other mentor, and "See all" for the full list with filters.
export function MentorsShowcase({ featured }: { featured: FeaturedMentor[] }) {
  const [open, setOpen] = useState(false);

  const others = useMemo(() => {
    const skip = new Set(featured.map((f) => f.name.toLowerCase()));
    return MENTORS.filter((m) => !skip.has(m.name.toLowerCase()));
  }, [featured]);
  const half = Math.ceil(others.length / 2);
  const rows = [others.slice(0, half), others.slice(half)];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <div className="w-full">
      <style>{`
        @keyframes arke-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .arke-marquee { animation: arke-marquee var(--dur, 60s) linear infinite; }
        .arke-marquee-wrap:hover .arke-marquee { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .arke-marquee { animation: none; } }
      `}</style>

      {/* Featured rankers: one row, scrolls sideways on phones */}
      <div className="-mx-3 sm:mx-0 overflow-x-auto pb-1">
        <ul className="flex sm:flex-wrap sm:justify-center gap-2 sm:gap-3 px-3 sm:px-0 w-max sm:w-auto">
          {featured.map((m) => (
            <li
              key={m.name}
              className="flex w-[10.5rem] sm:w-[11.75rem] shrink-0 items-center gap-2 rounded-xl border-2 border-amber-400/70 bg-white p-1.5 sm:p-2 shadow-sm"
            >
              <div className="relative h-11 w-11 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-lg border border-amber-300/60">
                <Image src={m.image} alt={m.name} fill sizes="48px" className="object-cover" />
              </div>
              <div className="min-w-0 text-left">
                <p className="truncate text-[11px] sm:text-xs font-bold leading-tight text-gray-900">{m.name}</p>
                <p className="mt-0.5 truncate text-[9px] sm:text-[10px] font-extrabold leading-tight text-emerald-700">{m.tag}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Every other mentor: two sliding rows (opposite directions) */}
      <div className="arke-marquee-wrap relative mt-4 sm:mt-6 space-y-2 sm:space-y-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        {rows.map((row, r) => (
          <div key={r} className="overflow-hidden">
            <ul
              className="arke-marquee flex w-max gap-2 sm:gap-3"
              style={{ ["--dur" as string]: `${Math.max(40, row.length * 2.4)}s`, animationDirection: r ? "reverse" : "normal" }}
            >
              {[...row, ...row].map((m: Mentor, i) => (
                <li
                  key={`${m.name}-${i}`}
                  aria-hidden={i >= row.length}
                  className="flex w-[10.5rem] sm:w-[12.5rem] shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 shadow-sm"
                >
                  <div className="relative h-9 w-9 sm:h-10 sm:w-10 shrink-0 overflow-hidden rounded-full bg-slate-100">
                    <Image src={m.image} alt={i < row.length ? m.name : ""} fill sizes="40px" className="object-cover" />
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="truncate text-[11px] sm:text-xs font-bold leading-tight text-gray-900">{m.name}</p>
                    <p className="truncate text-[9px] sm:text-[10px] font-semibold leading-tight text-emerald-700">{SHORT[m.institute] || m.institute}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-4 sm:mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2952] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-md transition hover:bg-[#23346B]"
        >
          See all {MENTORS.length} mentors
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All mentors"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-6 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative max-h-[88vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-50 p-3 pt-12 sm:p-6 sm:pt-12 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 shadow ring-1 ring-slate-200 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <AllMentors startExpanded />
          </div>
        </div>
      )}
    </div>
  );
}

export default MentorsShowcase;
