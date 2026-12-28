"use client";

import { useState } from 'react';
import { Check, Flag } from 'lucide-react';
import { Button } from '@/components/ui/Button.jsx';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/modals/index.jsx';
import { studentAPI } from '@/api/index.js';
import { REPORT_REASONS } from '@/utils/question-reports';
import toast from 'react-hot-toast';

// "Report this question" under each question of a result.
export function ReportQuestion({ examId, questionId, label, reported, onReported }: {
  examId: string; questionId: string; label: string; reported: boolean; onReported: (questionId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const ready = Boolean(reason) && (reason !== 'OTHER' || Boolean(note.trim()));

  const send = async () => {
    if (!ready || sending) return;
    try {
      setSending(true);
      await studentAPI.reportQuestion(examId, questionId, { reason, note: note.trim() });
      toast.success('Report sent. Thank you, our team will check this question.');
      onReported(questionId);
      setOpen(false);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Report not sent. Check your internet and try again.');
    } finally {
      setSending(false);
    }
  };

  if (reported) {
    return <p className="flex items-center gap-1.5 py-2 text-sm text-gray-600"><Check className="h-4 w-4 text-success-600" aria-hidden="true" /> You reported this question</p>;
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 py-2 text-sm font-medium text-gray-600 underline-offset-2 hover:text-gray-900 hover:underline">
        <Flag className="h-4 w-4" aria-hidden="true" /> Report this question
      </button>
      {open && (
        <Modal isOpen onClose={() => !sending && setOpen(false)}>
          <ModalHeader title={`Report ${label}`} subtitle="Our team will check it. Your score does not change by itself." onClose={() => !sending && setOpen(false)} />
          <ModalBody>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-gray-900">What is wrong?</legend>
              {Object.entries(REPORT_REASONS).map(([key, text]) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-gray-800 hover:bg-gray-50">
                  <input type="radio" name="report-reason" value={key} checked={reason === key} onChange={() => setReason(key)} className="h-4 w-4 accent-primary-600" />
                  {text}
                </label>
              ))}
            </fieldset>
            <label className="mt-3 block text-sm font-semibold text-gray-900">
              {reason === 'OTHER' ? 'Write what is wrong' : 'Anything to add? (optional)'}
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="For example: the correct answer should be B"
                className="mt-1.5 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm font-normal text-gray-800 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </label>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={sending}>Cancel</Button>
            <Button variant="primary" onClick={send} disabled={!ready || sending}>{sending ? 'Sending...' : 'Send report'}</Button>
          </ModalFooter>
        </Modal>
      )}
    </>
  );
}
