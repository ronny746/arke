"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BarChart3, CalendarClock, Clock, FileCheck, Play, RotateCcw } from 'lucide-react';
import { studentAPI } from '@/api/index.js';

// Student Home: the "Next test" card (with the open attempt to continue) and
// the list of free tests. Each block fetches on its own and hides itself
// quietly on error or when there is nothing to show.

const DONE = ['SUBMITTED', 'AUTO_SUBMITTED'];

type TestItem = {
  _id: string;
  title: string;
  courseName?: string | null;
  accessMode?: string;
  totalMarks?: number;
  totalQuestions?: number;
  submissionStatus?: string;
  score?: number | null;
  settings?: { startTime?: string; endTime?: string; durationMinutes?: number };
};
type NextTest = { exam: TestItem; startsAt: string | null; endsAt: string | null; canStart: boolean; isInProgress: boolean };
type OpenAttempt = { examId: string; title: string; secondsLeft: number; startedAt: string };

const istTime = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} IST`;
};

const countdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (days > 0) return `${days}d ${hours}h ${pad(minutes)}m`;
  if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(minutes)}:${pad(seconds)}`;
};

const useNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
};

type Action = { label: string; kind: 'start' | 'continue' | 'result' | 'wait' | 'closed'; href?: string; countdownMs?: number };

// What the student can do with a test right now.
const actionFor = (exam: TestItem, now: number): Action => {
  const id = exam?._id;
  const status = exam?.submissionStatus;
  if (DONE.includes(status)) return { label: 'View result', kind: 'result', href: `/student/exams/${id}/analysis` };
  if (status === 'REJECTED' || status === 'EXPIRED') return { label: 'Closed', kind: 'closed' };
  const start = exam?.settings?.startTime ? new Date(exam.settings.startTime).getTime() : NaN;
  const end = exam?.settings?.endTime ? new Date(exam.settings.endTime).getTime() : NaN;
  if (Number.isFinite(end) && end <= now) return { label: 'Closed', kind: 'closed' };
  if (status === 'IN_PROGRESS') return { label: 'Continue', kind: 'continue', href: `/student/exams/${id}/play` };
  if (Number.isFinite(start) && start > now) return { label: 'Starts in', kind: 'wait', countdownMs: start - now };
  return { label: 'Start test', kind: 'start', href: `/student/exams/${id}/play` };
};

function ActionButton({ action, onGo, dark = false }: { action: Action; onGo: (href: string) => void; dark?: boolean }) {
  const base = 'shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition-transform w-full sm:w-auto';
  if (action.kind === 'wait') {
    return (
      <span className={`${base} ${dark ? 'bg-white/15 text-white' : 'bg-gray-100 text-gray-700'} tabular-nums`}>
        <Clock size={14} /> Starts in {countdown(action.countdownMs || 0)}
      </span>
    );
  }
  if (action.kind === 'closed') {
    return <span className={`${base} ${dark ? 'bg-white/10 text-white/60' : 'bg-gray-100 text-gray-400'}`}>Closed</span>;
  }
  const Icon = action.kind === 'result' ? BarChart3 : action.kind === 'continue' ? RotateCcw : Play;
  const tone = action.kind === 'result'
    ? (dark ? 'bg-white text-[#0B132B]' : 'bg-white text-[#0B132B] border border-gray-200 hover:border-[#0B132B]')
    : dark ? 'bg-[#C99A2E] text-[#0B132B] shadow-md' : 'bg-[#0B132B] text-[#C99A2E] shadow-sm hover:bg-[#1C2541]';
  return (
    <button type="button" onClick={() => action.href && onGo(action.href)} className={`${base} ${tone} hover:scale-[1.02] active:scale-[0.98]`}>
      <Icon size={14} /> {action.label} <ArrowRight size={14} />
    </button>
  );
}

export function NextTestCard() {
  const router = useRouter();
  const now = useNow();
  const [loading, setLoading] = useState(true);
  const [next, setNext] = useState<NextTest | null>(null);
  const [inProgress, setInProgress] = useState<OpenAttempt | null>(null);
  const [loadedAt, setLoadedAt] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    Promise.allSettled([studentAPI.getNextTest(), studentAPI.getInProgressAttempt()])
      .then(([nextRes, progRes]) => {
        if (!alive) return;
        setNext(nextRes.status === 'fulfilled' ? nextRes.value?.data?.data || null : null);
        setInProgress(progRes.status === 'fulfilled' ? progRes.value?.data?.data || null : null);
        setLoadedAt(Date.now());
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  if (loading) {
    return <div className="h-28 rounded-3xl bg-white border border-gray-100 animate-pulse" aria-hidden="true" />;
  }

  const exam = next?.exam;
  const sameAsOpen = inProgress && exam && String(inProgress.examId) === String(exam._id);
  if (!exam && !inProgress) return null;

  const secondsLeft = inProgress ? Math.max(0, (inProgress.secondsLeft || 0) - Math.floor((now - loadedAt) / 1000)) : 0;
  const action = exam ? actionFor(exam, now) : null;
  const showOpen = Boolean(inProgress) && secondsLeft > 0;
  const showNext = Boolean(exam && action && !sameAsOpen);
  if (!showOpen && !showNext) return null;

  return (
    <section className="rounded-3xl overflow-hidden border border-[#0B132B]/10 bg-gradient-to-br from-[#0B132B] via-[#121C3B] to-[#1C2541] shadow-lg">
      {showOpen && (
        <div className="px-5 sm:px-6 py-3.5 bg-amber-400/15 border-b border-amber-300/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-300">Continue your test</p>
            <p className="text-sm font-bold text-white truncate">{inProgress.title}</p>
            <p className="text-xs text-amber-100/80 tabular-nums">{countdown(secondsLeft * 1000)} left on the timer</p>
          </div>
          <ActionButton dark onGo={(h) => router.push(h)} action={{ label: 'Continue', kind: 'continue', href: `/student/exams/${inProgress.examId}/play` }} />
        </div>
      )}

      {showNext && action && (
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-2xl bg-[#C99A2E] text-[#0B132B] flex items-center justify-center shadow-sm">
              <CalendarClock size={21} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black tracking-[0.14em] uppercase text-[#C99A2E]">Next test</span>
                {exam.accessMode === 'FREE' && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">Free</span>
                )}
                {exam.courseName && <span className="text-[10px] font-bold text-white/60 truncate">{exam.courseName}</span>}
              </div>
              <h2 className="mt-1 text-base sm:text-lg font-black text-white leading-snug">{exam.title}</h2>
              <p className="mt-1 text-xs text-gray-300 flex flex-wrap gap-x-3 gap-y-0.5">
                {next?.startsAt && <span>{istTime(next?.startsAt)}</span>}
                {exam.settings?.durationMinutes ? <span>{exam.settings.durationMinutes} min</span> : null}
                {exam.totalQuestions ? <span>{exam.totalQuestions} questions</span> : null}
              </p>
            </div>
          </div>
          <ActionButton dark action={action} onGo={(h) => router.push(h)} />
        </div>
      )}
    </section>
  );
}

export function FreeTestsSection() {
  const router = useRouter();
  const now = useNow();
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<TestItem[]>([]);

  useEffect(() => {
    let alive = true;
    studentAPI.getFreeTests()
      .then((res) => { if (alive) setTests(Array.isArray(res?.data?.data) ? res.data.data : []); })
      .catch(() => { if (alive) setTests([]); })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  if (!loading && tests.length === 0) return null;

  return (
    <section>
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl sm:text-2xl font-black text-[#0B132B]">Free tests</h2>
        {!loading && (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">{tests.length}</span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-hidden="true">
          {[1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-white border border-gray-100 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tests.map((exam) => {
            const action = actionFor(exam, now);
            const done = DONE.includes(exam.submissionStatus);
            return (
              <div key={exam._id} className="p-4 sm:p-5 rounded-2xl bg-white border border-gray-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white">Free</span>
                    {exam.courseName && <span className="text-[11px] font-bold text-gray-500 truncate">{exam.courseName}</span>}
                  </div>
                  <h3 className="font-black text-gray-900 text-sm sm:text-base leading-snug flex items-start gap-1.5">
                    <FileCheck size={16} className="text-[#C99A2E] shrink-0 mt-0.5" />
                    <span>{exam.title}</span>
                  </h3>
                  <p className="text-xs text-gray-500 font-medium flex flex-wrap gap-x-3 gap-y-0.5">
                    {exam.settings?.startTime && <span>{istTime(exam.settings.startTime)}</span>}
                    {exam.settings?.durationMinutes ? <span>{exam.settings.durationMinutes} min</span> : null}
                    {exam.totalQuestions ? <span>{exam.totalQuestions} Qs</span> : null}
                    {done && exam.score !== null && exam.score !== undefined && (
                      <span className="font-bold text-emerald-700">Score {exam.score}{exam.totalMarks ? ` / ${exam.totalMarks}` : ''}</span>
                    )}
                  </p>
                </div>
                <ActionButton action={action} onGo={(h) => router.push(h)} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
