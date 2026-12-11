import React, { useEffect, useState } from 'react';
import { Building2, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../services/excelService';
import { Client } from '../../types';
import { CommunicationLogPanel, Modal, StatusBadge } from '../common/UIPrimitives';

const EMPTY_CLIENT = {
  id: '',
  companyName: '',
  website: '',
  contactPerson: '',
  designation: '',
  email: '',
  phone: '',
  linkedin: '',
  location: '',
  industry: '',
  paymentTerms: 'Net 30 Days',
  commercialAgreements: '',
  remarks: '',
};

export const ClientsView: React.FC = () => {
  const {
    db,
    generateId,
    upsertItem,
    deleteItem,
    logActivity,
    notify,
    focusedEntity,
    clearFocusedEntity,
    navigateToEntity,
  } = useApp();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  useEffect(() => {
    if (focusedEntity?.type === 'Client') {
      const c = db.Clients.find((x) => x.id === focusedEntity.id);
      if (c) setSelectedClient(c);
      clearFocusedEntity();
    }
  }, [focusedEntity, db.Clients, clearFocusedEntity]);

  const filtered = db.Clients.filter((c) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.companyName.toLowerCase().includes(q) ||
      c.contactPerson.toLowerCase().includes(q) ||
      c.industry.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const isEdit = Boolean(form.id);
    const id = form.id || generateId('CLI', db.Clients);
    const record: Client = {
      ...form,
      id,
      createdAt: db.Clients.find((c) => c.id === id)?.createdAt || now,
      updatedAt: now,
    };
    await upsertItem('Clients', record);
    await logActivity({
      entityType: 'Client',
      entityId: id,
      entityLabel: record.companyName,
      channel: 'System',
      action: isEdit ? 'Client Updated' : 'Client Added',
      details: `${record.companyName} (${record.contactPerson})`,
    });
    setModalOpen(false);
    setSelectedClient(record);
    notify('success', `Client ${record.companyName} saved.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Client Management</h2>
          <p className="text-xs text-slate-500">
            Track client contacts, agreements, open requirements, submitted candidates, budgets & meetings
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filtered as unknown as Record<string, unknown>[],
                'Avisoft_Clients.xlsx',
                'Clients'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Export Excel
          </button>
          <button
            onClick={() => {
              setForm(EMPTY_CLIENT);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        </div>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients by company, contact, industry, location..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">Client ID</th>
                <th className="py-3 px-4 font-semibold">Company & Industry</th>
                <th className="py-3 px-4 font-semibold">Contact Person</th>
                <th className="py-3 px-4 font-semibold">Requirements & Pipeline</th>
                <th className="py-3 px-4 font-semibold">Payment Terms</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => {
                const reqs = db.Requirements.filter(
                  (r) => r.clientId === c.id || r.clientName === c.companyName
                );
                const subs = db.Submissions.filter(
                  (s) => s.clientId === c.id || s.clientName === c.companyName
                );
                const selectedCount = subs.filter((s) =>
                  ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
                ).length;

                return (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedClient(c)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-indigo-600">{c.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{c.companyName}</div>
                      <div className="text-slate-500">
                        {c.industry || 'Tech'} · {c.location}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">
                        {c.contactPerson || '—'} ({c.designation || 'Contact'})
                      </div>
                      <div className="text-slate-500">
                        {c.email} · {c.phone}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {reqs.length} Requirements · {subs.length} Submissions
                      </div>
                      <div className="text-emerald-700 text-[11px]">
                        {selectedCount} Selected / Joined
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{c.paymentTerms}</div>
                      <div className="text-slate-400 truncate max-w-[180px]">
                        {c.commercialAgreements}
                      </div>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedClient(c)}
                        className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded-md font-medium"
                      >
                        360° View
                      </button>
                      <button
                        onClick={() => {
                          setForm(c);
                          setModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem('Clients', c.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No clients added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Client 360° Modal */}
      <Modal
        open={Boolean(selectedClient)}
        onClose={() => setSelectedClient(null)}
        title={selectedClient ? `${selectedClient.id} — ${selectedClient.companyName}` : ''}
        subtitle={
          selectedClient
            ? `${selectedClient.industry} · ${selectedClient.location} · Contact: ${selectedClient.contactPerson}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {selectedClient && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Primary Contact</span>
                <p>
                  {selectedClient.contactPerson} ({selectedClient.designation})
                </p>
                <p>{selectedClient.email}</p>
                <p>{selectedClient.phone}</p>
                {selectedClient.website && (
                  <a
                    href={selectedClient.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    Website <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Commercial & Terms</span>
                <p>Payment Terms: {selectedClient.paymentTerms}</p>
                <p>Agreement: {selectedClient.commercialAgreements || '—'}</p>
                <p className="text-slate-600">{selectedClient.remarks}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Hiring Summary</span>
                <p>
                  Requirements:{' '}
                  {
                    db.Requirements.filter(
                      (r) =>
                        r.clientId === selectedClient.id ||
                        r.clientName === selectedClient.companyName
                    ).length
                  }
                </p>
                <p>
                  Pending Feedback:{' '}
                  {
                    db.Submissions.filter(
                      (s) =>
                        (s.clientId === selectedClient.id ||
                          s.clientName === selectedClient.companyName) &&
                        ['Submitted to Client', 'Feedback Pending', 'Interview Completed'].includes(
                          s.status
                        )
                    ).length
                  }
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-900">Client Requirements</h4>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {db.Requirements.filter(
                    (r) =>
                      r.clientId === selectedClient.id ||
                      r.clientName === selectedClient.companyName
                  ).map((r) => (
                    <div
                      key={r.id}
                      onClick={() => navigateToEntity('requirements', 'Requirement', r.id)}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <span className="font-semibold text-indigo-600">{r.id}</span>{' '}
                        <span className="font-medium text-slate-800">{r.jobTitle}</span>
                        <div className="text-[11px] text-slate-500">
                          Budget: {r.clientBudget || 'TBD'}
                        </div>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-900">Submitted Candidates</h4>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {db.Submissions.filter(
                    (s) =>
                      s.clientId === selectedClient.id ||
                      s.clientName === selectedClient.companyName
                  ).map((sub) => (
                    <div
                      key={sub.id}
                      onClick={() => navigateToEntity('candidates', 'Candidate', sub.candidateId)}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{sub.candidateName}</div>
                        <div className="text-[11px] text-slate-500">
                          {sub.requirementId} · Submitted {sub.submittedToClientDate || 'Pending'}
                        </div>
                      </div>
                      <StatusBadge status={sub.status} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h4 className="font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Client Meetings & Communication History
              </h4>
              <CommunicationLogPanel
                entityType="Client"
                entityId={selectedClient.id}
                entityLabel={selectedClient.companyName}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Client ${form.id}` : 'Add Client'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Company Name *</label>
            <input
              type="text"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Industry</label>
            <input
              type="text"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Contact Person *</label>
            <input
              type="text"
              required
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Designation</label>
            <input
              type="text"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Payment Terms</label>
            <input
              type="text"
              value={form.paymentTerms}
              onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Website</label>
            <input
              type="text"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">LinkedIn</label>
            <input
              type="text"
              value={form.linkedin}
              onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Commercial Agreements</label>
            <input
              type="text"
              value={form.commercialAgreements}
              onChange={(e) => setForm({ ...form, commercialAgreements: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Remarks</label>
            <textarea
              rows={2}
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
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
              Save Client
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
