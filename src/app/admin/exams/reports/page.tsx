"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Pencil, RotateCcw } from 'lucide-react';
import { PageHeader } from '@/components/layout/index.jsx';
import { Card } from '@/components/ui/index.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { adminAPI } from '@/api/index.js';
import { REPORT_REASONS } from '@/utils/question-reports';
import toast from 'react-hot-toast';

const showDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function QuestionReports() {
  const [status, setStatus] = useState<'OPEN' | 'CLOSED'>('OPEN');
  const [list, setList] = useState<any[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [busy, setBusy] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setState('loading');
    adminAPI.getQuestionReports(status)
      .then((res: any) => { if (active) { setList(res.data?.data || []); setState('ready'); } })
      .catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, [status, reload]);

  const change = async (questionId: string, next: 'OPEN' | 'CLOSED') => {
    try {
      setBusy(questionId);
      await adminAPI.setQuestionReportStatus(questionId, next);
      setList((rows) => rows.filter((r) => r.questionId !== questionId));
      toast.success(next === 'CLOSED' ? 'Marked as checked' : 'Moved back to open');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not save. Try again.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Reported questions" subtitle="Questions students say are wrong or not clear" breadcrumbs={['Home', 'Exams', 'Reported questions']} />

      <div className="flex gap-2" role="group" aria-label="Show reports">
        {([['OPEN', 'To check'], ['CLOSED', 'Checked']] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={status === key} className={status === key ? 'btn-primary btn-sm' : 'btn-outline btn-sm'} onClick={() => setStatus(key)}>{label}</button>
        ))}
      </div>

      {state === 'loading' && <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" role="status" aria-label="Loading" /></div>}
      {state === 'failed' && (
        <Card className="p-8 text-center">
          <p className="mb-4 text-gray-700">Could not load the reports.</p>
          <Button variant="outline" onClick={() => setReload(reload + 1)}>Try again</Button>
        </Card>
      )}
      {state === 'ready' && list.length === 0 && (
        <Card className="p-8 text-center text-gray-600">
          {status === 'OPEN' ? 'Nothing to check. Reports from students show here.' : 'No checked reports yet.'}
        </Card>
      )}

      {state === 'ready' && list.map((q) => (
        <Card key={q.questionId} className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-semibold text-gray-900">{q.examTitle}{q.number ? `, question ${q.number}` : ''}</h2>
              <p className="text-sm text-gray-600">
                {q.reports.length} report{q.reports.length === 1 ? '' : 's'}, last on {showDate(q.lastReportedAt)}
                {!q.number && '. This question was replaced or removed since.'}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {q.number && (
                <Link href={`/admin/exams/${q.examId}/edit?tab=questions&question=${q.questionId}`} className="btn-outline btn-sm inline-flex items-center gap-1.5">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit question
                </Link>
              )}
              <Button size="sm" variant={status === 'OPEN' ? 'primary' : 'outline'} icon={status === 'OPEN' ? Check : RotateCcw} disabled={busy === q.questionId} onClick={() => change(q.questionId, status === 'OPEN' ? 'CLOSED' : 'OPEN')}>
                {status === 'OPEN' ? 'Mark as checked' : 'Open again'}
              </Button>
            </div>
          </div>

          <ul className="mt-4 space-y-2 rounded-xl bg-amber-50 p-3 text-sm">
            {q.reports.map((r: any, i: number) => (
              <li key={i}>
                <span className="font-semibold text-gray-900">{REPORT_REASONS[r.reason] || r.reason}</span>
                {r.note && <span className="break-words text-gray-800">: {r.note}</span>}
                <span className="text-gray-600"> ({r.studentName}, {showDate(r.at)})</span>
              </li>
            ))}
          </ul>

          <details className="mt-3">
            <summary className="cursor-pointer py-1 text-sm font-medium text-gray-700">Show question and answer</summary>
            <div className="mt-2 overflow-x-auto text-sm text-gray-800">
              <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: q.questionText }} />
              {q.options.length > 0 ? (
                <ol className="mt-3 space-y-1.5">
                  {q.options.map((o: any, i: number) => (
                    <li key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2 ${o.isCorrect ? 'bg-success-50 font-semibold text-success-800' : 'bg-gray-50'}`}>
                      <span>{String.fromCharCode(65 + i)}.</span>
                      <span className="min-w-0" dangerouslySetInnerHTML={{ __html: o.text || '' }} />
                      {o.imageUrl && !String(o.text || '').includes(o.imageUrl) && <img src={o.imageUrl} alt={`Option ${String.fromCharCode(65 + i)}`} className="max-h-32" />}
                      {o.isCorrect && <span className="ml-auto shrink-0 text-xs">Marked correct</span>}
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-3">Marked answer: <strong>{q.correctAnswerText || 'none'}</strong></p>}
            </div>
          </details>
        </Card>
      ))}
    </div>
  );
}
