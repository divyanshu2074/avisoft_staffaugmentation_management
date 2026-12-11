import React, { useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FollowUp } from '../../types';
import { Modal, StatusBadge } from '../common/UIPrimitives';

export const FollowUpsView: React.FC = () => {
  const { db, currentUser, generateId, upsertItem, deleteItem, notify, navigateToEntity } =
    useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    entityType: 'Submission',
    entityId: '',
    entityLabel: '',
    title: '',
    dueDate: new Date().toISOString().slice(0, 10),
    priority: 'High',
    notes: '',
  });

  const today = new Date().toISOString().slice(0, 10);

  // Automated Smart System Alerts (Workflow 11)
  const reqsNoProfiles = db.Requirements.filter(
    (r) =>
      ['Open', 'Active'].includes(r.status) &&
      !db.Submissions.some((s) => s.requirementId === r.id)
  );
  const vendorsNoResponse = db.RequirementShares.filter(
    (s) => s.responded !== 'Yes' && s.expectedResponseDate && s.expectedResponseDate <= today
  );
  const awaitingFeedback = db.Submissions.filter((s) =>
    ['Submitted to Client', 'Feedback Pending', 'Interview Completed'].includes(s.status)
  );
  const interviewsToday = db.Interviews.filter(
    (i) => i.scheduledAt.startsWith(today) && i.status === 'Scheduled'
  );
  const offersPending = db.Submissions.filter((s) => s.status === 'Offer Released');

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const id = generateId('FUP', db.FollowUps);
    const record: FollowUp = {
      id,
      entityType: form.entityType,
      entityId: form.entityId || 'GENERAL',
      entityLabel: form.entityLabel || form.entityType,
      title: form.title.trim(),
      dueDate: form.dueDate,
      priority: form.priority,
      assignedTo: currentUser?.name || 'BDA User',
      status: 'Pending',
      notes: form.notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await upsertItem('FollowUps', record);
    setModalOpen(false);
    setForm({
      entityType: 'Submission',
      entityId: '',
      entityLabel: '',
      title: '',
      dueDate: today,
      priority: 'High',
      notes: '',
    });
    notify('success', 'Follow-up reminder created.');
  };

  const toggleStatus = async (f: FollowUp) => {
    const next = f.status === 'Completed' ? 'Pending' : 'Completed';
    await upsertItem('FollowUps', {
      ...f,
      status: next,
      updatedAt: new Date().toISOString(),
    });
    notify('success', `Marked "${f.title}" as ${next}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Follow-ups & Smart Reminders</h2>
          <p className="text-xs text-slate-500">
            Automated alerts for missing profiles, silent vendors, pending client feedback, today's interviews & manual reminders
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          New Reminder
        </button>
      </div>

      {/* Automated Smart Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-amber-200 space-y-2">
          <h3 className="font-semibold text-amber-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Requirements Awaiting Profiles ({reqsNoProfiles.length})
          </h3>
          {reqsNoProfiles.length === 0 ? (
            <p className="text-slate-400">All open requirements have profiles.</p>
          ) : (
            reqsNoProfiles.map((r) => (
              <div
                key={r.id}
                onClick={() => navigateToEntity('requirements', 'Requirement', r.id)}
                className="p-2 rounded-lg bg-amber-50/70 border border-amber-100 cursor-pointer hover:bg-amber-100/70"
              >
                <span className="font-bold text-indigo-700">{r.id}</span> — {r.jobTitle} (
                {r.clientName})
              </div>
            ))
          )}
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 space-y-2">
          <h3 className="font-semibold text-rose-900 flex items-center gap-1.5">
            <BellRing className="w-4 h-4 text-rose-600" />
            Vendors Pending / Overdue ({vendorsNoResponse.length})
          </h3>
          {vendorsNoResponse.length === 0 ? (
            <p className="text-slate-400">No overdue vendor responses.</p>
          ) : (
            vendorsNoResponse.map((s) => (
              <div
                key={s.id}
                onClick={() => navigateToEntity('sharing')}
                className="p-2 rounded-lg bg-rose-50/70 border border-rose-100 cursor-pointer hover:bg-rose-100/70"
              >
                <span className="font-semibold">{s.vendorName}</span> · {s.requirementId} (Due{' '}
                {s.expectedResponseDate})
              </div>
            ))
          )}
        </div>

        <div className="bg-white p-4 rounded-xl border border-indigo-200 space-y-2">
          <h3 className="font-semibold text-indigo-900">
            Awaiting Client / Interview Feedback ({awaitingFeedback.length})
          </h3>
          {awaitingFeedback.length === 0 ? (
            <p className="text-slate-400">No pending feedback.</p>
          ) : (
            awaitingFeedback.map((s) => (
              <div
                key={s.id}
                onClick={() => navigateToEntity('candidates', 'Candidate', s.candidateId)}
                className="p-2 rounded-lg bg-indigo-50/60 border border-indigo-100 cursor-pointer hover:bg-indigo-100/60"
              >
                <span className="font-semibold">{s.candidateName}</span> → {s.clientName} (
                {s.status})
              </div>
            ))
          )}
        </div>
      </div>

      {(interviewsToday.length > 0 || offersPending.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-900">
              Interviews Scheduled Today ({interviewsToday.length})
            </h3>
            {interviewsToday.map((i) => (
              <div key={i.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                {i.candidateName} · {i.roundName} ({i.scheduledAt.replace('T', ' ')})
              </div>
            ))}
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
            <h3 className="font-semibold text-slate-900">
              Offers Awaiting Confirmation ({offersPending.length})
            </h3>
            {offersPending.map((s) => (
              <div key={s.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                {s.candidateName} → {s.clientName}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Follow-ups List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-semibold text-xs text-slate-700">
          Scheduled Follow-ups & Tasks ({db.FollowUps.length})
        </div>
        <div className="divide-y divide-slate-100">
          {db.FollowUps.map((f) => {
            const overdue = f.status === 'Pending' && f.dueDate && f.dueDate < today;
            return (
              <div
                key={f.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50"
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => toggleStatus(f)}
                    className={`mt-0.5 p-1 rounded-full border ${
                      f.status === 'Completed'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 text-transparent hover:border-indigo-500'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div>
                    <div
                      className={`font-semibold ${
                        f.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {f.title}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {f.entityType}: {f.entityLabel} · Due:{' '}
                      <span className={overdue ? 'text-rose-600 font-bold' : ''}>
                        {f.dueDate} {overdue ? '(OVERDUE)' : ''}
                      </span>{' '}
                      · Owner: {f.assignedTo}
                    </div>
                    {f.notes && <p className="text-slate-600 mt-1">{f.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <StatusBadge status={f.priority} />
                  <StatusBadge status={f.status} />
                  <button
                    onClick={() => deleteItem('FollowUps', f.id)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Follow-up Reminder">
        <form onSubmit={handleAddFollowUp} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Reminder Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Follow up with FinEdge for Arjun L1 feedback"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Entity Type</label>
              <select
                value={form.entityType}
                onChange={(e) => setForm({ ...form, entityType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Requirement">Requirement</option>
                <option value="Candidate">Candidate</option>
                <option value="Submission">Submission</option>
                <option value="Vendor">Vendor</option>
                <option value="Client">Client</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Reference Label</label>
              <input
                type="text"
                value={form.entityLabel}
                onChange={(e) => setForm({ ...form, entityLabel: e.target.value })}
                placeholder="REQ-001 / Arjun"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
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
              Save Reminder
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
