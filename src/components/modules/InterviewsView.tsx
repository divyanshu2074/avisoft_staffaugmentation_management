import React, { useState } from 'react';
import { CalendarClock, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../services/excelService';
import { Interview, SUBMISSION_PIPELINE, Submission } from '../../types';
import { MatchScoreBadge, Modal, StatusBadge } from '../common/UIPrimitives';

export const InterviewsView: React.FC = () => {
  const {
    db,
    currentUser,
    generateId,
    upsertItem,
    deleteItem,
    updateSubmissionStatus,
    logActivity,
    notify,
    navigateToEntity,
  } = useApp();

  const [tab, setTab] = useState<'interviews' | 'pipeline'>('interviews');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: '',
    submissionId: db.Submissions[0]?.id || '',
    roundName: 'L1 Technical Round',
    scheduledAt: new Date().toISOString().slice(0, 16),
    mode: 'Video',
    meetingLink: '',
    interviewer: '',
    status: 'Scheduled',
    feedback: '',
    rating: '',
    nextFollowUpDate: '',
  });

  const [statusModalSub, setStatusModalSub] = useState<Submission | null>(null);
  const [statusForm, setStatusForm] = useState({
    newStatus: 'Submitted to Client',
    remarks: '',
    feedback: '',
    rejectionReason: '',
    nextFollowUpDate: '',
  });

  const handleSaveInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = db.Submissions.find((s) => s.id === form.submissionId);
    if (!sub) return;
    const now = new Date().toISOString();
    const isEdit = Boolean(form.id);
    const id = form.id || generateId('INT', db.Interviews);

    const record: Interview = {
      id,
      submissionId: sub.id,
      candidateId: sub.candidateId,
      candidateName: sub.candidateName,
      requirementId: sub.requirementId,
      clientName: sub.clientName,
      roundName: form.roundName,
      scheduledAt: form.scheduledAt,
      mode: form.mode,
      meetingLink: form.meetingLink,
      interviewer: form.interviewer,
      status: form.status,
      feedback: form.feedback,
      rating: form.rating,
      nextFollowUpDate: form.nextFollowUpDate,
      updatedBy: currentUser?.name || 'BDA User',
      createdAt: db.Interviews.find((i) => i.id === id)?.createdAt || now,
      updatedAt: now,
    };

    await upsertItem('Interviews', record);
    if (!isEdit && sub.status !== 'Interview Scheduled') {
      await updateSubmissionStatus({
        submissionId: sub.id,
        newStatus: 'Interview Scheduled',
        remarks: `${form.roundName} scheduled for ${form.scheduledAt.replace('T', ' ')}`,
        nextFollowUpDate: form.nextFollowUpDate,
      });
    } else if (isEdit && form.feedback) {
      await logActivity({
        entityType: 'Interview',
        entityId: id,
        entityLabel: `${sub.candidateName} (${form.roundName})`,
        channel: 'System',
        action: `Interview ${form.status}`,
        details: form.feedback,
      });
    }

    setModalOpen(false);
    notify('success', `Interview ${id} saved.`);
  };

  const handleSavePipelineStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalSub) return;
    await updateSubmissionStatus({
      submissionId: statusModalSub.id,
      newStatus: statusForm.newStatus,
      remarks: statusForm.remarks,
      feedback: statusForm.feedback,
      rejectionReason: statusForm.rejectionReason,
      nextFollowUpDate: statusForm.nextFollowUpDate,
    });
    setStatusModalSub(null);
    notify('success', `${statusModalSub.candidateName} → ${statusForm.newStatus}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Interview & Submission Pipeline Tracker
          </h2>
          <p className="text-xs text-slate-500">
            Schedule multi-round interviews, capture client feedback, and manage the 17-stage ATS pipeline
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                (tab === 'interviews' ? db.Interviews : db.Submissions) as unknown as Record<
                  string,
                  unknown
                >[],
                tab === 'interviews' ? 'Avisoft_Interviews.xlsx' : 'Avisoft_Submissions.xlsx',
                tab === 'interviews' ? 'Interviews' : 'Submissions'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Export Excel
          </button>
          <button
            onClick={() => {
              setForm({
                id: '',
                submissionId: db.Submissions[0]?.id || '',
                roundName: 'L1 Technical Round',
                scheduledAt: new Date().toISOString().slice(0, 16),
                mode: 'Video',
                meetingLink: '',
                interviewer: '',
                status: 'Scheduled',
                feedback: '',
                rating: '',
                nextFollowUpDate: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Schedule Interview
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setTab('interviews')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            tab === 'interviews'
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          Interview Rounds ({db.Interviews.length})
        </button>
        <button
          onClick={() => setTab('pipeline')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold ${
            tab === 'pipeline'
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          All Submissions Pipeline ({db.Submissions.length})
        </button>
      </div>

      {tab === 'interviews' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                <tr>
                  <th className="py-3 px-4 font-semibold">Candidate & Client</th>
                  <th className="py-3 px-4 font-semibold">Round & Mode</th>
                  <th className="py-3 px-4 font-semibold">Date & Time</th>
                  <th className="py-3 px-4 font-semibold">Interviewer</th>
                  <th className="py-3 px-4 font-semibold">Feedback / Rating</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.Interviews.map((intv) => (
                  <tr key={intv.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div
                        onClick={() =>
                          navigateToEntity('candidates', 'Candidate', intv.candidateId)
                        }
                        className="font-semibold text-indigo-600 cursor-pointer hover:underline"
                      >
                        {intv.candidateName}
                      </div>
                      <div className="text-slate-500">
                        {intv.requirementId} · {intv.clientName}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{intv.roundName}</div>
                      <div className="text-slate-400">
                        {intv.mode}{' '}
                        {intv.meetingLink && (
                          <a
                            href={intv.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 hover:underline inline-flex items-center gap-0.5 ml-1"
                          >
                            Join <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-800">
                      {intv.scheduledAt.replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{intv.interviewer || '—'}</td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="text-slate-700 truncate">{intv.feedback || 'Pending'}</div>
                      {intv.rating && (
                        <div className="text-[11px] font-semibold text-emerald-700">
                          Rating: {intv.rating}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={intv.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setForm({
                            id: intv.id,
                            submissionId: intv.submissionId,
                            roundName: intv.roundName,
                            scheduledAt: intv.scheduledAt,
                            mode: intv.mode,
                            meetingLink: intv.meetingLink,
                            interviewer: intv.interviewer,
                            status: intv.status,
                            feedback: intv.feedback,
                            rating: intv.rating,
                            nextFollowUpDate: intv.nextFollowUpDate,
                          });
                          setModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded-md font-medium"
                      >
                        Update / Feedback
                      </button>
                      <button
                        onClick={() => deleteItem('Interviews', intv.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
                {db.Interviews.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <CalendarClock className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      No interviews scheduled yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                <tr>
                  <th className="py-3 px-4 font-semibold">Sub ID</th>
                  <th className="py-3 px-4 font-semibold">Candidate</th>
                  <th className="py-3 px-4 font-semibold">Requirement & Client</th>
                  <th className="py-3 px-4 font-semibold">Source / Vendor</th>
                  <th className="py-3 px-4 font-semibold">AI Match</th>
                  <th className="py-3 px-4 font-semibold">Current Stage</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.Submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-indigo-600">{sub.id}</td>
                    <td
                      onClick={() => navigateToEntity('candidates', 'Candidate', sub.candidateId)}
                      className="py-3 px-4 font-semibold text-slate-900 cursor-pointer hover:text-indigo-600"
                    >
                      {sub.candidateName}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">
                        {sub.requirementId} — {sub.requirementTitle}
                      </div>
                      <div className="text-slate-500">{sub.clientName}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {sub.vendorName || sub.sourceType}
                    </td>
                    <td className="py-3 px-4">
                      <MatchScoreBadge score={sub.aiMatchScore} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          setStatusModalSub(sub);
                          setStatusForm({
                            newStatus: sub.status,
                            remarks: '',
                            feedback: '',
                            rejectionReason: sub.rejectionReason || '',
                            nextFollowUpDate: sub.nextFollowUpDate || '',
                          });
                        }}
                        className="px-3 py-1 bg-slate-900 text-white rounded-md font-medium hover:bg-slate-800"
                      >
                        Update Stage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Schedule / Edit Interview Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Update Interview ${form.id}` : 'Schedule Interview Round'}
      >
        <form onSubmit={handleSaveInterview} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">
              Candidate Submission *
            </label>
            <select
              required
              value={form.submissionId}
              onChange={(e) => setForm({ ...form, submissionId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Select Submission --</option>
              {db.Submissions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.candidateName} → {s.requirementId} ({s.clientName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Interview Round *</label>
            <input
              type="text"
              required
              value={form.roundName}
              onChange={(e) => setForm({ ...form, roundName: e.target.value })}
              placeholder="L1 Technical / Client Round"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Date & Time *</label>
            <input
              type="datetime-local"
              required
              value={form.scheduledAt}
              onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Mode</label>
            <select
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="Video">Video</option>
              <option value="In-Person">In-Person</option>
              <option value="Phone">Phone</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Feedback Pending">Feedback Pending</option>
              <option value="Cleared">Cleared</option>
              <option value="Rejected">Rejected</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Interviewer</label>
            <input
              type="text"
              value={form.interviewer}
              onChange={(e) => setForm({ ...form, interviewer: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Rating</label>
            <input
              type="text"
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
              placeholder="e.g., 4.5 / 5"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Meeting Link</label>
            <input
              type="text"
              value={form.meetingLink}
              onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Interview Feedback</label>
            <textarea
              rows={2}
              value={form.feedback}
              onChange={(e) => setForm({ ...form, feedback: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg"
            >
              Save Interview
            </button>
          </div>
        </form>
      </Modal>

      {/* Pipeline Status Modal */}
      <Modal
        open={Boolean(statusModalSub)}
        onClose={() => setStatusModalSub(null)}
        title={`Update Stage: ${statusModalSub?.candidateName || ''}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSavePipelineStatus} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Stage</label>
            <select
              value={statusForm.newStatus}
              onChange={(e) => setStatusForm({ ...statusForm, newStatus: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {SUBMISSION_PIPELINE.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Remarks *</label>
            <textarea
              required
              rows={2}
              value={statusForm.remarks}
              onChange={(e) => setStatusForm({ ...statusForm, remarks: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Feedback</label>
            <input
              type="text"
              value={statusForm.feedback}
              onChange={(e) => setStatusForm({ ...statusForm, feedback: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Rejection Reason</label>
            <input
              type="text"
              value={statusForm.rejectionReason}
              onChange={(e) =>
                setStatusForm({ ...statusForm, rejectionReason: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Next Follow-Up Date</label>
            <input
              type="date"
              value={statusForm.nextFollowUpDate}
              onChange={(e) =>
                setStatusForm({ ...statusForm, nextFollowUpDate: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStatusModalSub(null)}
              className="px-4 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg"
            >
              Update Pipeline
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
