"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { Play, CheckCircle, Clock, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/index.jsx';
import { Card } from '@/components/ui/index.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { studentAPI } from '@/api/index.js';
import { choices, isDone, matchesFilters, NO_FILTERS, sortForTab, tabOf, type ExamFilters, type ExamTab } from '@/utils/my-exams';
import toast from 'react-hot-toast';

const TABS: { key: ExamTab; label: string; empty: string }[] = [
  { key: 'todo', label: 'To do', empty: 'No test is open right now.' },
  { key: 'upcoming', label: 'Upcoming', empty: 'No upcoming tests.' },
  { key: 'done', label: 'Done', empty: 'You have not finished a test yet.' },
  { key: 'missed', label: 'Missed', empty: 'You have not missed any test.' },
];
const KINDS: Record<string, string> = { CHAPTER: 'Chapter test', PART: 'Part test', FULL: 'Full test', TEST: 'Other' };
const PAGE_SIZE = 24;
const MEMORY_KEY = 'arke_my_exams_view';

const showDate = (d: any) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function ExamCard({ exam, tab, onOpen }: { exam: any; tab: ExamTab; onOpen: (path: string) => void }) {
  const running = tab === 'todo' && exam.submissionStatus === 'IN_PROGRESS';
  return (
    <Card className="p-5 hover:shadow-md transition-shadow flex flex-col h-full">
      {/* The tab already says the rest; only a started test needs a label. */}
      {running && (
        <span className="mb-2 flex w-fit items-center rounded-full bg-warning-100 px-3 py-1 text-xs font-semibold text-warning-800">
          <Clock className="w-3 h-3 mr-1" /> In Progress
        </span>
      )}
      <h3 className="mb-3 font-bold text-lg text-gray-900 leading-tight">{exam.title}</h3>

      <div className="space-y-2 text-sm text-gray-600 flex-grow">
        <p className="font-medium text-gray-800">
          {exam.totalQuestions} questions, {exam.totalMarks} marks, {exam.settings.durationMinutes} min
        </p>
        <p className="text-gray-500">
          {tab === 'upcoming' ? `Opens ${showDate(exam.settings.startTime)}`
            : tab === 'missed' ? `Closed ${showDate(exam.settings.endTime)}`
            : tab === 'done' ? (exam.submittedAt ? `Submitted ${showDate(exam.submittedAt)}` : 'Submitted')
            : `Open till ${showDate(exam.settings.endTime)}`}
        </p>
        {isDone(exam) && exam.score !== null && exam.score !== undefined && (
          <div className="p-3 bg-primary-50 rounded-lg flex justify-between items-center border border-primary-100">
            <span className="font-medium text-primary-800">Your Score:</span>
            <span className="text-xl font-bold text-primary-700">{exam.score} / {exam.totalMarks}</span>
          </div>
        )}
      </div>

      {tab === 'todo' && (
        <div className="mt-5">
          {exam.totalQuestions > 0 || running ? (
            <Button variant="gradient" className="w-full" icon={Play} onClick={() => onOpen(`/student/exams/${exam._id}/play`)}>
              {running ? 'Resume Exam' : 'Start Exam'}
            </Button>
          ) : (
            <Button variant="outline" className="w-full" disabled>Questions coming soon</Button>
          )}
        </div>
      )}
      {tab === 'done' && (
        <div className="mt-5">
          <Button variant="primary" className="w-full" icon={CheckCircle} onClick={() => onOpen(`/student/exams/${exam._id}/analysis`)}>
            View Analysis
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function StudentExams() {
  const router = useRouter();
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ExamTab>('todo');
  const [filters, setFilters] = useState<ExamFilters>(NO_FILTERS);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    studentAPI.getExams()
      .then((res: any) => {
        const list = res.data.data || [];
        setExams(list);
        // Back from a test or a result: show the same tab and filters again.
        let saved: any = null;
        try { saved = JSON.parse(sessionStorage.getItem(MEMORY_KEY) || 'null'); } catch {}
        if (saved && TABS.some((t) => t.key === saved.tab)) {
          setTab(saved.tab);
          setFilters({ ...NO_FILTERS, ...saved.filters });
        } else {
          setTab(TABS.find((t) => list.some((e: any) => tabOf(e) === t.key))?.key || 'todo');
        }
      })
      .catch(() => toast.error('Failed to load exams'))
      .finally(() => setLoading(false));
  }, []);

  const show = (nextTab: ExamTab, nextFilters: ExamFilters) => {
    setTab(nextTab);
    setFilters(nextFilters);
    setVisible(PAGE_SIZE);
    try { sessionStorage.setItem(MEMORY_KEY, JSON.stringify({ tab: nextTab, filters: nextFilters })); } catch {}
  };

  const options = useMemo(() => ({
    series: choices(exams.flatMap((e) => e.series || [])),
    hasFree: exams.some((e) => e.accessMode === 'FREE'),
    subjects: choices(exams.flatMap((e) => (e.subjects?.length === 1 ? e.subjects : []))),
    kinds: Object.keys(KINDS).filter((k) => exams.some((e) => e.kind === k)),
  }), [exams]);

  const byTab = useMemo(() => {
    const groups: Record<ExamTab, any[]> = { todo: [], upcoming: [], done: [], missed: [] };
    exams.filter((e) => matchesFilters(e, filters)).forEach((e) => groups[tabOf(e)].push(e));
    return groups;
  }, [exams, filters]);
  const list = useMemo(() => sortForTab(byTab[tab], tab), [byTab, tab]);

  const filtered = Object.values(filters).some(Boolean);
  const seriesCount = options.series.length + (options.hasFree ? 1 : 0);
  const selectClass = 'min-w-0 max-w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-3 pr-8 text-sm text-gray-800 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20';

  return (
    <div className="space-y-5 animate-fade-in p-4 sm:p-6">
      <PageHeader
        title="My Exams"
        subtitle="View and attempt your assigned online tests"
        breadcrumbs={['Home', 'Exams']}
      />

      {loading ? (
        <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div></div>
      ) : exams.length === 0 ? (
        <Card className="p-10 text-center">
          <h3 className="text-xl font-bold text-gray-900">No Exams Scheduled</h3>
          <p className="text-gray-500 mt-2">You don&apos;t have any upcoming or active exams right now.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1 sm:flex sm:w-fit" role="group" aria-label="Show tests">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={tab === t.key}
                onClick={() => show(t.key, filters)}
                className={`rounded-lg px-1 py-2 text-sm sm:py-2.5 font-semibold transition-colors sm:px-5 ${tab === t.key ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
              >
                {t.label} <span className="block sm:inline">({byTab[t.key].length})</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-wrap">
            <label className="relative col-span-2 lg:w-72">
              <span className="sr-only">Search tests</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="search"
                value={filters.search}
                onChange={(e) => show(tab, { ...filters, search: e.target.value })}
                placeholder="Search by test name"
                className={`${selectClass} w-full pl-9`}
              />
            </label>
            {seriesCount > 1 && (
              <select aria-label="Series" className={selectClass} value={filters.series} onChange={(e) => show(tab, { ...filters, series: e.target.value })}>
                <option value="">All series</option>
                {options.hasFree && <option value="FREE">Free tests</option>}
                {options.series.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
            {options.subjects.length > 1 && (
              <select aria-label="Subject" className={selectClass} value={filters.subject} onChange={(e) => show(tab, { ...filters, subject: e.target.value })}>
                <option value="">All subjects</option>
                {options.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
            {options.kinds.length > 1 && (
              <select aria-label="Type of test" className={selectClass} value={filters.kind} onChange={(e) => show(tab, { ...filters, kind: e.target.value })}>
                <option value="">All types</option>
                {options.kinds.map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}
              </select>
            )}
            {filtered && (
              <button type="button" onClick={() => show(tab, NO_FILTERS)} className="px-2 py-2.5 text-left text-sm font-semibold text-primary-700 underline">
                Clear filters
              </button>
            )}
          </div>

          {list.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="text-gray-600">{filtered ? 'No test here matches your search or filters.' : TABS.find((t) => t.key === tab)?.empty}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {list.slice(0, visible).map((exam) => <ExamCard key={exam._id} exam={exam} tab={tab} onOpen={(path) => router.push(path)} />)}
            </div>
          )}
          {list.length > visible && (
            <div className="text-center">
              <Button variant="outline" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more ({list.length - visible} left)</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
