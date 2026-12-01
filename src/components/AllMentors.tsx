"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { MENTORS, type Mentor } from "@/data/mentors";

const FIRST_ROWS = 12;

// Short institute names for the filter chips and card tags.
const SHORT: Record<string, string> = {
  "IIT Bombay": "IIT-B",
  "IIT Delhi": "IIT-D",
  "IIT Kanpur": "IIT-K",
  "IIT Kharagpur": "IIT-KGP",
  "IIT Madras": "IIT-M",
  "IIT Roorkee": "IIT-R",
  "IIT Guwahati": "IIT-G",
  "IIT Gandhinagar": "IIT-GN",
  "IIT BHU": "IIT-BHU",
};

// Every mentor, filterable by institute. `exclude` (names) leaves some out.
export function AllMentors({ exclude = [], startExpanded = false, initialInstitute = "All" }: { exclude?: string[]; startExpanded?: boolean; initialInstitute?: string }) {
  const [institute, setInstitute] = useState<string>(initialInstitute);
  const [showAll, setShowAll] = useState(startExpanded);

  const list = useMemo(() => {
    const skip = new Set(exclude.map((n) => n.trim().toLowerCase()));
    return MENTORS.filter((m) => !skip.has(m.name.toLowerCase()));
  }, [exclude]);

  const institutes = useMemo(() => {
    const counts = new Map<string, number>();
    list.forEach((m) => counts.set(m.institute, (counts.get(m.institute) || 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [list]);

  const filtered = institute === "All" ? list : list.filter((m) => m.institute === institute);
  const visible = showAll ? filtered : filtered.slice(0, FIRST_ROWS);

  return (
    <div className="flex flex-col items-center">
      <div className="bg-[#1B2952] text-white px-4 sm:px-7 py-0.5 sm:py-1.5 rounded-full text-[9px] sm:text-xs font-black tracking-widest uppercase mb-2 sm:mb-3 shadow-md">
        Mentors
      </div>
      <p className="text-[11px] sm:text-sm text-gray-600 font-medium mb-3 sm:mb-5 text-center">
        {MENTORS.length} mentors from IITs, BITS Pilani, IISc and MIT
      </p>

      {/* institute filter */}
      <div className="-mx-3 sm:mx-0 mb-4 sm:mb-6 w-[calc(100%+1.5rem)] sm:w-full overflow-x-auto">
        <div className="flex sm:flex-wrap sm:justify-center gap-1.5 sm:gap-2 px-3 sm:px-0 w-max sm:w-auto">
          {[["All", list.length] as [string, number], ...institutes].map(([name, count]) => {
            const active = institute === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setInstitute(name);
                  setShowAll(startExpanded);
                }}
                aria-pressed={active}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] sm:text-xs font-bold transition-colors ${
                  active
                    ? "border-[#0C8044] bg-[#0C8044] text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                }`}
              >
                {name} <span className={active ? "text-white/80" : "text-slate-400"}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <ul className="grid w-full grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 sm:gap-4">
        {visible.map((m: Mentor) => (
          <li
            key={`${m.name}-${m.institute}`}
            className="group flex min-w-0 flex-col items-center rounded-xl border border-slate-200 bg-white p-1.5 sm:p-2.5 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
          >
            <div className="relative mb-1.5 sm:mb-2 aspect-[5/6] w-full overflow-hidden rounded-lg bg-slate-100">
              <Image
                src={m.image}
                alt={`${m.name}, ${m.institute}`}
                fill
                sizes="(max-width: 640px) 30vw, (max-width: 768px) 22vw, 160px"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <h4 className="w-full truncate text-[11px] sm:text-sm font-bold leading-snug text-gray-900">{m.name}</h4>
            <p className="mt-0.5 sm:mt-1 max-w-full truncate rounded-full border border-emerald-200/60 bg-emerald-50 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[11px] font-semibold leading-tight text-emerald-700">
              <span className="sm:hidden">{SHORT[m.institute] || m.institute}</span>
              <span className="hidden sm:inline">{m.institute}</span>
            </p>
          </li>
        ))}
      </ul>

      {filtered.length > FIRST_ROWS && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-5 sm:mt-7 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 py-2 text-xs sm:text-sm font-bold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800"
        >
          {showAll ? "Show fewer" : `Show all ${filtered.length} mentors`}
          <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}

export default AllMentors;
