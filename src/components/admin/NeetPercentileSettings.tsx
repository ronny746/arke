"use client";

import { useEffect, useState } from 'react';
import { Plus, Trash2, Save, RefreshCw, TrendingUp } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Card } from '@/components/ui/index.jsx';
import { adminAPI } from '@/api/admin';

interface Row {
  marks: string;
  percentile: string;
}

const LEVELS = [1, 2, 3, 4, 5] as const;
const LEVEL_LABELS: Record<number, string> = {
  1: 'Much easier than NEET',
  2: 'Easier',
  3: 'Same as NEET',
  4: 'Tougher',
  5: 'Much tougher',
};

const errorText = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;

/**
 * System Settings: the NEET marks-vs-percentile table, the g value of each
 * paper level and the number of candidates, used for the expected NEET
 * percentile and rank, plus a button to work out NEET attempts again.
 * The server checks the table again before saving (neet-percentile.js).
 */
export default function NeetPercentileSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [gValues, setGValues] = useState<Record<number, string>>({});
  const [candidates, setCandidates] = useState('');

  useEffect(() => {
    adminAPI
      .getSystemConfig()
      .then((res) => {
        const eff = res.data?.data?.neetPercentileEffective || {};
        const table: [number, number][] = eff.table || [];
        setRows(
          [...table]
            .sort((a, b) => b[0] - a[0])
            .map(([marks, percentile]) => ({ marks: String(marks), percentile: String(percentile) })),
        );
        const g = eff.gValues || {};
        setGValues(Object.fromEntries(LEVELS.map((l) => [l, g[l] != null ? String(g[l]) : ''])));
        setCandidates(String(eff.candidates ?? ''));
      })
      .catch(() => toast.error('Could not load the NEET percentile table'))
      .finally(() => setLoading(false));
  }, []);

  const updateRow = (index: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const validate = () => {
    const table = rows.map((r) => ({ marks: Number(r.marks), percentile: Number(r.percentile) }));
    if (rows.some((r) => r.marks.trim() === '' || r.percentile.trim() === '')) return { error: 'Every row needs marks and a percentile.' };
    if (table.length < 2) return { error: 'Add at least two rows.' };
    for (const r of table) {
      if (!Number.isFinite(r.marks) || r.marks < -720 || r.marks > 720) {
        return { error: 'Marks must be numbers between -720 and 720.' };
      }
      if (!Number.isFinite(r.percentile) || r.percentile < 0 || r.percentile > 100) {
        return { error: 'Percentile must be between 0 and 100.' };
      }
    }
    if (new Set(table.map((r) => r.marks)).size !== table.length) {
      return { error: 'Each marks value can appear only once.' };
    }
    table.sort((a, b) => b.marks - a.marks);
    if (table.some((r, i) => i > 0 && r.percentile > table[i - 1].percentile)) {
      return { error: 'A higher mark cannot have a lower percentile.' };
    }
    if (table[0].marks !== 720 || table[0].percentile !== 100) {
      return { error: 'The highest row must be 720 marks = 100 percentile.' };
    }
    const g: Record<number, number> = {};
    for (const l of LEVELS) {
      const v = Number(gValues[l]);
      if (!Number.isFinite(v) || v <= 0 || v > 5) return { error: `Level ${l} number must be above 0 and at most 5.` };
      g[l] = v;
    }
    const count = Number(candidates);
    if (!Number.isInteger(count) || count < 1 || count > 100000000) return { error: 'Candidates must be a whole number above 0.' };
    return { table: table.map((r) => [r.marks, r.percentile]), gValues: g, candidates: count };
  };

  const handleSave = async () => {
    const result = validate();
    if ('error' in result) {
      toast.error(result.error as string);
      return;
    }
    setSaving(true);
    try {
      await adminAPI.updateSystemConfig({ neetPercentileConfig: { table: result.table, gValues: result.gValues, candidates: result.candidates } });
      toast.success('NEET percentile settings saved. Press "Re-run NEET tests" to update old results.');
    } catch (err) {
      toast.error(errorText(err, 'Could not save the table'));
    } finally {
      setSaving(false);
    }
  };

  const handleRerunAll = async () => {
    if (!window.confirm('Work out the expected percentile and rank again for every submitted attempt of every NEET test? JEE tests are not changed.')) return;
    setRerunning(true);
    try {
      const res = await adminAPI.recalculateAllNeetPercentiles();
      const d = res.data?.data || {};
      toast.success(`Updated ${d.updated ?? 0} attempts across ${d.exams ?? 0} NEET tests`);
    } catch (err) {
      toast.error(errorText(err, 'Re-run failed'));
    } finally {
      setRerunning(false);
    }
  };

  return (
    <Card className="p-6 border border-gray-100 shadow-md">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
        <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shadow-sm">
          <TrendingUp size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">Expected NEET percentile</h2>
          <p className="text-sm text-gray-500">
            NEET marks (out of 720) vs percentile, the number for each paper level, and how many students took NEET.
            The starting values are from the NEET UG 2026 result. Update them every year after the NEET result.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(260px,320px)] gap-8">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-gray-800">NEET table ({rows.length} rows)</h3>
              <button
                type="button"
                onClick={() => setRows((list) => [...list, { marks: '', percentile: '' }])}
                className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 flex items-center gap-1.5"
              >
                <Plus size={15} /> Add row
              </button>
            </div>
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-[1fr_1fr_44px] bg-gray-50 text-xs font-semibold text-gray-600 px-3 py-2">
                <span>Marks / 720</span>
                <span>Percentile</span>
                <span />
              </div>
              <div className="max-h-[420px] overflow-y-auto divide-y divide-gray-100">
                {rows.map((row, index) => (
                  <div key={index} className="grid grid-cols-[1fr_1fr_44px] gap-2 px-3 py-1.5 items-center">
                    <input
                      type="number"
                      inputMode="decimal"
                      aria-label={`NEET marks, row ${index + 1}`}
                      value={row.marks}
                      onChange={(e) => updateRow(index, { marks: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.0001"
                      aria-label={`NEET percentile, row ${index + 1}`}
                      value={row.percentile}
                      onChange={(e) => updateRow(index, { percentile: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Remove NEET row ${index + 1}`}
                      onClick={() => setRows((list) => list.filter((_, i) => i !== index))}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg justify-self-center"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-gray-800 mb-3">Level numbers (g)</h3>
            <p className="text-xs text-gray-500 mb-3">
              Each test&apos;s &quot;Level vs NEET&quot; picks one of these. A higher number means the paper is
              easier, so the same score gives a lower percentile.
            </p>
            <div className="space-y-2.5">
              {LEVELS.map((l) => (
                <label key={l} className="flex items-center gap-3">
                  <span className="w-8 h-8 shrink-0 rounded-lg bg-gray-100 text-gray-700 text-sm font-bold flex items-center justify-center">
                    {l}
                  </span>
                  <span className="flex-1 text-sm text-gray-700">{LEVEL_LABELS[l]}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    aria-label={`NEET level ${l} number`}
                    value={gValues[l] ?? ''}
                    onChange={(e) => setGValues((g) => ({ ...g, [l]: e.target.value }))}
                    className="w-20 px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </label>
              ))}
            </div>
            <label className="mt-6 block text-sm font-bold text-gray-800">
              Number of candidates
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={candidates}
                onChange={(e) => setCandidates(e.target.value)}
                className="mt-1.5 w-full px-2.5 py-1.5 border border-gray-300 rounded-lg text-sm font-normal focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <span className="mt-1 block text-xs font-normal text-gray-500">Students who took NEET. Used for the expected rank.</span>
            </label>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <button
          type="button"
          onClick={handleRerunAll}
          disabled={loading || rerunning}
          className="px-5 py-2.5 border border-gray-300 text-gray-800 font-semibold rounded-lg hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <RefreshCw size={17} className={rerunning ? 'animate-spin' : ''} />
          Re-run NEET tests
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || saving}
          className="px-6 py-2.5 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saving ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> : <Save size={18} />}
          Save NEET settings
        </button>
      </div>
    </Card>
  );
}
