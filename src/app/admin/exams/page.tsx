"use client";

import { useState, useEffect } from 'react';
import { FileCheck, Plus, FileText, Calendar, Edit, Link, Archive, ArchiveRestore, Trash2, Send, Flag } from 'lucide-react';
import { PageHeader } from '@/components/layout/index.jsx';
import { Card, StatCard } from '@/components/ui/index.jsx';
import { DataTable } from '@/components/tables/DataTable.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { adminAPI } from '@/api/index.js';
import toast from 'react-hot-toast';
import { ExamWarnings } from '@/components/exams/ExamWarnings';
import { ConfirmModal } from '@/components/modals/index.jsx';

import { useRouter } from 'next/navigation';


import { RowActions } from '@/components/tables/DataTable.jsx';

export default function ExamsAndResults() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);
  // Archived exams are hidden from the default list but can still be viewed.
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [reportedCount, setReportedCount] = useState(0);
  const [confirm, setConfirm] = useState<{ type: 'archive' | 'unarchive' | 'delete'; row: any } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const fetchExams = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getExams();
      setData(res.data?.data || []);
    } catch (error) {
      toast.error('Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExams();
    adminAPI.getQuestionReports()
      .then((res: any) => setReportedCount((res.data?.data || []).length))
      .catch(() => {});
  }, []);

  const archivedCount = data.filter((e: any) => e.status === 'ARCHIVED').length;
  const visibleData = data.filter((e: any) => (view === 'archived' ? e.status === 'ARCHIVED' : e.status !== 'ARCHIVED'));

  const runConfirm = async () => {
    if (!confirm) return;
    const { type, row } = confirm;
    try {
      setConfirmLoading(true);
      if (type === 'delete') {
        await adminAPI.deleteExam(row._id);
        toast.success('Exam deleted');
      } else {
        await adminAPI.archiveExam(row._id, type === 'archive');
        toast.success(type === 'archive' ? 'Exam archived' : 'Exam unarchived (now a draft)');
      }
      setConfirm(null);
      fetchExams();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Action failed');
    } finally {
      setConfirmLoading(false);
    }
  };

  const publishExam = async (row: any) => {
    try {
      await adminAPI.updateExam(row._id, { status: 'PUBLISHED' });
      toast.success('Exam published');
      fetchExams();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Could not publish exam');
    }
  };

  const confirmCopy = {
    archive: {
      title: 'Archive exam',
      message: 'Students will no longer see this exam. Attempts and results are kept, and you can unarchive it later.',
      confirmText: 'Archive',
      confirmVariant: 'primary',
    },
    unarchive: {
      title: 'Unarchive exam',
      message: 'The exam comes back as a Draft. Use Publish in its menu to show it to students again.',
      confirmText: 'Unarchive',
      confirmVariant: 'primary',
    },
    delete: {
      title: 'Delete exam',
      message: 'This permanently deletes the exam and its questions. Only exams nobody has attempted can be deleted; archive the others instead.',
      confirmText: 'Delete',
      confirmVariant: 'danger',
    },
  };

  const listed = data.filter((e: any) => !['ARCHIVED', 'DRAFT'].includes(e.status));
  const upcomingCount = listed.filter((e: any) => e.scheduleStatus === 'Upcoming').length;
  // Students see results of a finished test unless the exam hides them.
  const resultsCount = listed.filter((e: any) => e.scheduleStatus === 'Ended' && e.settings?.showResultsAfterSubmit !== false).length;

  const columns = [
    { header: 'Exam Name', accessorKey: 'title' },
    {
      header: 'Schedule Status',
      accessorKey: 'scheduleStatus',
      cell: (row) => (row.status === 'ARCHIVED' ? 'Archived' : row.scheduleStatus),
    },
    { header: 'Total Questions', accessorKey: 'totalQuestions' },
    { header: 'Total Marks', accessorKey: 'totalMarks' },
    {
      header: '',
      cell: (row) => {
        const actions: any[] = [
          {
            icon: Edit,
            label: 'Edit Exam',
            onClick: () => router.push(`/admin/exams/${row._id}/edit`)
          },
          {
            icon: FileCheck,
            label: 'Live Monitor',
            onClick: () => router.push(`/admin/exams/${row._id}/monitor`)
          },
          {
            icon: FileText,
            label: 'View Results',
            onClick: () => router.push(`/admin/exams/${row._id}/results`)
          }
        ];

        if (row.status === 'DRAFT') {
          actions.push({ icon: Send, label: 'Publish', onClick: () => publishExam(row) });
        }
        actions.push(row.status === 'ARCHIVED'
          ? { icon: ArchiveRestore, label: 'Unarchive', onClick: () => setConfirm({ type: 'unarchive', row }) }
          : { icon: Archive, label: 'Archive', onClick: () => setConfirm({ type: 'archive', row }) });
        actions.push({ icon: Trash2, label: 'Delete', danger: true, onClick: () => setConfirm({ type: 'delete', row }) });

        if (row.examType === 'PUBLIC') {
          actions.push({
            icon: Link,
            label: 'Copy Public Link',
            onClick: () => {
              const url = `${window.location.origin}/e/${row._id}`;
              navigator.clipboard.writeText(url);
              toast.success('Public link copied to clipboard!');
            }
          });
        }

        return <RowActions actions={actions} />;
      }
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Exams & Results"
        subtitle="Manage examinations and publish results"
        breadcrumbs={['Home', 'Exams']}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={Flag} onClick={() => router.push('/admin/exams/reports')}>Reported questions{reportedCount ? ` (${reportedCount})` : ''}</Button>
            <Button variant="gradient" icon={Plus} onClick={() => router.push('/admin/exams/create')}>Create Exam</Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Upcoming Exams" value={String(upcomingCount)} icon={FileCheck} color="primary" />
        <StatCard title="Results Published" value={String(resultsCount)} icon={FileText} color="success" />
      </div>

      <ExamWarnings reloadKey={data} />

      <Card className="p-5">
        <div className="flex gap-2 mb-4" role="tablist" aria-label="Exam list">
          <button
            role="tab"
            aria-selected={view === 'active'}
            className={view === 'active' ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
            onClick={() => setView('active')}
          >
            Exams
          </button>
          <button
            role="tab"
            aria-selected={view === 'archived'}
            className={view === 'archived' ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
            onClick={() => setView('archived')}
          >
            Archived ({archivedCount})
          </button>
        </div>
        <DataTable
          data={visibleData}
          columns={columns}
          searchable
          emptyTitle={view === 'archived' ? 'No archived exams' : 'No exams found'}
          emptyDescription={view === 'archived' ? 'Archived exams show here.' : 'Create your first exam schedule.'}
          emptyIcon={FileCheck}
        />
      </Card>

      <ConfirmModal
        isOpen={Boolean(confirm)}
        onClose={() => !confirmLoading && setConfirm(null)}
        onConfirm={runConfirm}
        loading={confirmLoading}
        title={confirm ? confirmCopy[confirm.type].title : ''}
        message={confirm ? `"${confirm.row?.title}": ${confirmCopy[confirm.type].message}` : ''}
        confirmText={confirm ? confirmCopy[confirm.type].confirmText : 'Confirm'}
        confirmVariant={confirm ? confirmCopy[confirm.type].confirmVariant : 'primary'}
      />
    </div>
  );
}
