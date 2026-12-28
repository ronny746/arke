"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { adminAPI } from '@/api/index.js';

type Warning = { _id: string; title: string; startTime: string; when: 'OPEN' | 'SOON' | 'LATER'; problems: string[] };

const showDate = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function Rows({ list }: { list: Warning[] }) {
  return (
    <ul className="divide-y divide-amber-200">
      {list.map((w) => (
        <li key={w._id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <Link href={`/admin/exams/${w._id}/edit`} className="font-semibold text-gray-900 underline decoration-amber-400 underline-offset-2 hover:text-primary-700">{w.title}</Link>
            <p className="text-sm text-amber-900">{w.problems.join('; ')}</p>
          </div>
          <span className="shrink-0 text-sm text-gray-700">{w.when === 'OPEN' ? 'Open now' : `Opens ${showDate(w.startTime)}`}</span>
        </li>
      ))}
    </ul>
  );
}

// Published exams that students would find empty, broken or not at all.
// `reloadKey` changes when the exam list was changed (archived, published...).
export function ExamWarnings({ reloadKey }: { reloadKey: unknown }) {
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    adminAPI.getExamWarnings()
      .then((res: any) => { if (active) { setWarnings(res.data?.data || []); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [reloadKey]);

  if (failed) return <p className="text-sm text-gray-600">Could not check the exams for problems. Reload the page to try again.</p>;
  if (!warnings.length) return null;

  const now = warnings.filter((w) => w.when !== 'LATER');
  const later = warnings.filter((w) => w.when === 'LATER');

  return (
    <section aria-label="Exams that need attention" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
      <h2 className="flex items-center gap-2 font-semibold text-gray-900">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        {now.length
          ? `${now.length} exam${now.length === 1 ? '' : 's'} open now or opening within 48 hours ${now.length === 1 ? 'needs' : 'need'} attention`
          : `${later.length} later exam${later.length === 1 ? ' is' : 's are'} not ready yet`}
      </h2>
      {now.length > 0 && <div className="mt-1"><Rows list={now} /></div>}
      {later.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer py-1 text-sm font-medium text-amber-900">
            {now.length ? `${later.length} later exam${later.length === 1 ? ' is' : 's are'} not ready yet. ` : 'Show the list. '}
            The first opens {showDate(later[0].startTime)}
          </summary>
          <div className="max-h-80 overflow-y-auto pr-2"><Rows list={later} /></div>
        </details>
      )}
    </section>
  );
}
