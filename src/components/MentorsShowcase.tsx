"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { MENTORS, type Mentor } from "@/data/mentors";
import { AllMentors } from "@/components/AllMentors";

export interface FeaturedMentor {
  name: string;
  tag: string; // "AIR 5", "IIT-K • IIM-A"
  sub?: string; // "IIT Bombay"
  image?: string; // used when the mentor is not in the folder list
}

// Institute tiles; small institutes are grouped so the block stays short.
const GROUPS: { title: string; institutes: string[] }[] = [
  { title: "IIT Kanpur", institutes: ["IIT Kanpur"] },
  { title: "IIT Delhi", institutes: ["IIT Delhi"] },
  { title: "IIT Bombay", institutes: ["IIT Bombay"] },
  { title: "IIT Kharagpur", institutes: ["IIT Kharagpur"] },
  { title: "More IITs", institutes: ["IIT Guwahati", "IIT Madras", "IIT Roorkee", "IIT BHU", "IIT Gandhinagar"] },
  { title: "BITS · IISc · MIT", institutes: ["BITS Pilani", "IISc Bengaluru", "MIT"] },
];

const byName = new Map(MENTORS.map((m) => [m.name.toLowerCase(), m]));

// Mentors block: ranker cards you can swipe through, then one tile per
// institute with faces, then the full filterable list in a sheet.
export function MentorsShowcase({ featured }: { featured: FeaturedMentor[] }) {
  const [sheet, setSheet] = useState<{ open: boolean; institute: string }>({ open: false, institute: "All" });
  const rail = useRef<HTMLUListElement>(null);

  const groups = useMemo(
    () => GROUPS.map((g) => ({ ...g, people: MENTORS.filter((m) => g.institutes.includes(m.institute)) })),
    [],
  );
  const instituteCount = new Set(MENTORS.map((m) => m.institute)).size;

  useEffect(() => {
    if (!sheet.open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet((s) => ({ ...s, open: false }));
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [sheet.open]);

  const scrollRail = (dir: number) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="w-full">
      {/* quick facts */}
      <div className="mb-5 sm:mb-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] sm:text-sm font-bold text-white/90">
        <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">{MENTORS.length} mentors</span>
        <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">{instituteCount} institutes</span>
        <span className="rounded-full bg-amber-400/15 px-3 py-1 text-amber-300 ring-1 ring-amber-300/30">Top rank AIR 4</span>
      </div>

      {/* rankers */}
      <div className="relative">
        <ul
          ref={rail}
          className="-mx-3 sm:mx-0 flex snap-x snap-mandatory gap-3 sm:gap-4 overflow-x-auto px-3 sm:px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {featured.map((f) => {
            const m = byName.get(f.name.toLowerCase());
            const src = m?.image || f.image || "";
            return (
              <li key={f.name} className="snap-start shrink-0">
                <figure className="group relative w-32 sm:w-44 overflow-hidden rounded-2xl bg-[#14224A] ring-1 ring-white/10 shadow-lg shadow-black/30">
                  <div className="relative aspect-[4/5] w-full">
                    {src && (
                      <Image
                        src={src}
                        alt={f.name}
                        fill
                        sizes="(max-width: 640px) 128px, 176px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1634] via-[#0B1634]/30 to-transparent" />
                    <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] sm:text-xs font-black text-[#0B1634] shadow">
                      {f.tag}
                    </span>
                  </div>
                  <figcaption className="absolute inset-x-0 bottom-0 p-2 sm:p-3 text-left">
                    <p className="truncate text-xs sm:text-sm font-extrabold text-white">{f.name}</p>
                    {f.sub && <p className="truncate text-[10px] sm:text-xs font-semibold text-emerald-300">{f.sub}</p>}
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => scrollRail(-1)}
          aria-label="Scroll rankers left"
          className="absolute -left-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-slate-800 shadow-lg hover:bg-slate-100 md:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollRail(1)}
          aria-label="Scroll rankers right"
          className="absolute -right-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-slate-800 shadow-lg hover:bg-slate-100 md:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* institutes */}
      <ul className="mt-5 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
        {groups.map((g) => (
          <li key={g.title}>
            <button
              type="button"
              onClick={() => setSheet({ open: true, institute: g.institutes.length === 1 ? g.institutes[0] : "All" })}
              className="flex w-full flex-col items-start gap-2 rounded-2xl bg-white/[0.06] p-3 text-left ring-1 ring-white/10 transition hover:bg-white/[0.12] hover:ring-emerald-300/40"
            >
              <div className="flex w-full items-baseline justify-between gap-2">
                <span className="truncate text-xs sm:text-sm font-extrabold text-white">{g.title}</span>
                <span className="shrink-0 text-[10px] sm:text-xs font-bold text-emerald-300">{g.people.length}</span>
              </div>
              <FaceStack people={g.people} />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-5 sm:mt-8 flex justify-center">
        <button
          type="button"
          onClick={() => setSheet({ open: true, institute: "All" })}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-amber-400 px-5 sm:px-6 py-2.5 text-xs sm:text-sm font-black text-[#0B1634] shadow-lg shadow-amber-500/20 transition hover:brightness-105"
        >
          Meet all {MENTORS.length} mentors
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {sheet.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All mentors"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-6 backdrop-blur-sm"
          onClick={() => setSheet((s) => ({ ...s, open: false }))}
        >
          <div
            className="relative max-h-[88vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-50 p-3 pt-12 sm:p-6 sm:pt-12 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSheet((s) => ({ ...s, open: false }))}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 shadow ring-1 ring-slate-200 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <AllMentors startExpanded initialInstitute={sheet.institute} />
          </div>
        </div>
      )}
    </div>
  );
}

function FaceStack({ people, max = 5 }: { people: Mentor[]; max?: number }) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-2">
      {shown.map((m) => (
        <span key={m.name} className="relative h-7 w-7 sm:h-8 sm:w-8 overflow-hidden rounded-full ring-2 ring-[#122046]">
          <Image src={m.face} alt={m.name} fill sizes="32px" className="object-cover" />
        </span>
      ))}
      {more > 0 && (
        <span className="relative flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-white ring-2 ring-[#122046]">
          +{more}
        </span>
      )}
    </div>
  );
}

export default MentorsShowcase;
