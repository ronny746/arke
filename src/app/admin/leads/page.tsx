"use client";

import { useCallback, useEffect, useState } from 'react';
import { Clock3, GraduationCap, Mail, Phone, RefreshCw, UserRoundSearch } from 'lucide-react';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/layout/index.jsx';
import { Button } from '@/components/ui/Button';
import { adminAPI } from '@/api/admin';

type BehaviourLead = {
  _id: string;
  displayName: string;
  email?: string;
  phone?: string;
  lastLoginAt?: string;
  createdAt?: string;
  metadata?: { targetExam?: string; class?: string };
};

const formatDate = (date?: string) => date ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date)) : 'Not available';

type TrialLead = {
  _id: string;
  studentName: string;
  mobileNumber: string;
  email?: string;
  inquiryFor?: string;
  status: string;
  createdAt?: string;
};

// Values of the lead status saved in the database, with the words staff see.
const TRIAL_STATUS: Record<string, string> = { New: 'New', 'In-Progress': 'Contacted', Converted: 'Joined', Dead: 'Not interested' };

function FreeTrialLeads({ onCount }: { onCount: (count: number) => void }) {
  const [leads, setLeads] = useState<TrialLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminAPI.getFreeTrialLeads();
      setLeads(response.data?.data || []);
    } catch {
      toast.error('Could not load free trial requests. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { onCount(leads.filter(lead => lead.status === 'New').length); }, [leads, onCount]);

  const changeStatus = async (id: string, status: string) => {
    setSavingId(id);
    try {
      await adminAPI.updateLeadStatus(id, { status });
      setLeads(current => current.map(lead => lead._id === id ? { ...lead, status } : lead));
      toast.success('Status saved');
    } catch {
      toast.error('Could not save the status. Please try again.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between gap-4 p-5">
        <div><h2 className="font-display text-lg font-semibold text-[#0B132B]">Free trial requests</h2><p className="mt-1 text-sm text-surface-500">Sent from the Free Trial form on the website, newest first.</p></div>
        <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={() => void load()}>Refresh</Button>
      </div>
      <div className="table-wrapper border-x-0 border-b-0 rounded-none">
        <table className="data-table">
          <thead><tr><th>Student</th><th>Goal</th><th>Contact</th><th>Requested on</th><th>Status</th></tr></thead>
          <tbody>
            {leads.map(lead => <tr key={lead._id}>
              <td className="font-semibold text-[#0B132B]">{lead.studentName}</td>
              <td>{lead.inquiryFor || '—'}</td>
              <td><div className="space-y-1 text-sm"><a className="flex items-center gap-1.5 hover:underline" href={`tel:${lead.mobileNumber.length > 10 ? '+' : ''}${lead.mobileNumber}`}><Phone size={13} />{lead.mobileNumber.length > 10 ? '+' : ''}{lead.mobileNumber}</a>{lead.email && <a className="flex items-center gap-1.5 hover:underline" href={`mailto:${lead.email}`}><Mail size={13} />{lead.email}</a>}</div></td>
              <td><div className="flex items-center gap-1.5 text-sm"><Clock3 size={14} />{formatDate(lead.createdAt)}</div></td>
              <td><select aria-label={`Status of ${lead.studentName}`} className="min-w-36 rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-[#0B132B] focus:outline-none focus:ring-2 focus:ring-[#C99A2E] disabled:opacity-60" value={lead.status} disabled={savingId === lead._id} onChange={event => void changeStatus(lead._id, event.target.value)}>
                {Object.entries(TRIAL_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></td>
            </tr>)}
            {!loading && !leads.length && <tr><td colSpan={5} className="py-14 text-center"><p className="font-medium text-[#0B132B]">No free trial requests yet</p><p className="mt-1 text-sm text-surface-500">New requests from the website will appear here.</p></td></tr>}
            {loading && <tr><td colSpan={5} className="py-14 text-center text-sm text-surface-500">Loading requests…</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function LeadsPage() {
  const [tab, setTab] = useState<'trial' | 'no-course'>('trial');
  const [newTrials, setNewTrials] = useState(0);
  const [leads, setLeads] = useState<BehaviourLead[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await adminAPI.getLoggedInWithoutCourseLeads();
      setLeads(response.data?.data || []);
    } catch {
      toast.error('Could not load behavioural leads. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Leads" subtitle="Free trial requests, and students who signed in but have no course yet." />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lead type">
        {([['trial', `Free trial requests${newTrials ? ` (${newTrials} new)` : ''}`], ['no-course', `Logged in, no course${loading ? '' : ` (${leads.length})`}`]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${tab === key ? 'bg-[#0B132B] text-white' : 'bg-surface-100 text-surface-600 hover:bg-surface-200'}`}>{label}</button>
        ))}
      </div>
      {tab === 'trial' ? <FreeTrialLeads onCount={setNewTrials} /> : <>
      <section className="grid gap-4 md:grid-cols-[1fr_auto] card p-5">
        <div className="flex gap-3">
          <div className="mt-0.5 rounded-xl bg-amber-50 p-3 text-[#C99A2E]"><UserRoundSearch size={22} /></div>
          <div>
            <p className="text-sm font-semibold text-[#0B132B]">Intent-based follow-up queue</p>
            <p className="mt-1 max-w-2xl text-sm text-surface-500">Only active student accounts with a successful sign-in are shown. The lead disappears automatically after the student is assigned to a course batch.</p>
          </div>
        </div>
        <div className="self-center rounded-lg bg-[#0B132B] px-4 py-3 text-center text-white">
          <p className="text-2xl font-bold">{loading ? '—' : leads.length}</p><p className="text-xs text-white/70">Awaiting enrollment</p>
        </div>
      </section>
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-4 p-5">
          <div><h2 className="font-display text-lg font-semibold text-[#0B132B]">Logged in, no course</h2><p className="mt-1 text-sm text-surface-500">Use the contact details to help the student select and enroll in the right course.</p></div>
          <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={() => void load()}>Refresh</Button>
        </div>
        <div className="table-wrapper border-x-0 border-b-0 rounded-none">
          <table className="data-table">
            <thead><tr><th>Student</th><th>Goal / class</th><th>Contact</th><th>Last sign-in</th><th>State</th></tr></thead>
            <tbody>
              {leads.map(lead => <tr key={lead._id}>
                <td><div className="font-semibold text-[#0B132B]">{lead.displayName}</div><div className="text-xs text-surface-500">Account created {formatDate(lead.createdAt)}</div></td>
                <td><div>{lead.metadata?.targetExam || 'Goal not set'}</div><div className="text-xs text-surface-500">{lead.metadata?.class ? `Class ${lead.metadata.class}` : 'Class not set'}</div></td>
                <td><div className="space-y-1 text-sm">{lead.phone && <div className="flex items-center gap-1.5"><Phone size={13} />{lead.phone}</div>}{lead.email && <div className="flex items-center gap-1.5"><Mail size={13} />{lead.email}</div>}</div></td>
                <td><div className="flex items-center gap-1.5 text-sm"><Clock3 size={14} />{formatDate(lead.lastLoginAt)}</div></td>
                <td><span className="badge badge-warning">Needs course</span></td>
              </tr>)}
              {!loading && !leads.length && <tr><td colSpan={5} className="py-14 text-center"><GraduationCap className="mx-auto mb-3 text-surface-300" size={28} /><p className="font-medium text-[#0B132B]">No behavioural leads right now</p><p className="mt-1 text-sm text-surface-500">Students will appear here after signing in without an enrollment.</p></td></tr>}
              {loading && <tr><td colSpan={5} className="py-14 text-center text-sm text-surface-500">Loading leads…</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      </>}
    </div>
  );
}
