import React, { useState } from 'react';
import { Plus, Share2, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../services/excelService';
import { RequirementShare } from '../../types';
import { Modal, StatusBadge } from '../common/UIPrimitives';

export const RequirementSharingView: React.FC = () => {
  const { db, bulkUpsertItems, upsertItem, deleteItem, logActivity, notify } = useApp();
  const [reqFilter, setReqFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedReqId, setSelectedReqId] = useState(db.Requirements[0]?.id || '');
  const [selectedVendors, setSelectedVendors] = useState<string[]>([]);
  const [expectedDate, setExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  const filtered = db.RequirementShares.filter(
    (s) => reqFilter === 'All' || s.requirementId === reqFilter
  );

  const handleBulkShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqId || selectedVendors.length === 0) return;
    const now = new Date().toISOString();

    let maxNum = db.RequirementShares.reduce((m, s) => {
      const n = parseInt(s.id.split('-')[1] || '0', 10);
      return n > m ? n : m;
    }, 0);

    const rows: RequirementShare[] = [];
    for (const vid of selectedVendors) {
      const v = db.Vendors.find((x) => x.id === vid);
      if (!v) continue;
      maxNum += 1;
      rows.push({
        id: `SHR-${String(maxNum).padStart(3, '0')}`,
        requirementId: selectedReqId,
        vendorId: v.id,
        vendorName: v.companyName,
        dateShared: today,
        expectedResponseDate: expectedDate,
        responded: 'No',
        profilesSharedCount: 0,
        notes: notes || `Shared ${selectedReqId} with ${v.companyName}`,
        status: 'Shared',
        updatedAt: now,
      });
    }

    await bulkUpsertItems('RequirementShares', rows);
    await logActivity({
      entityType: 'Requirement',
      entityId: selectedReqId,
      entityLabel: selectedReqId,
      channel: 'System',
      action: 'Requirement Shared with Vendors',
      details: `Shared with ${rows.map((r) => r.vendorName).join(', ')}`,
    });
    setModalOpen(false);
    setSelectedVendors([]);
    setNotes('');
    notify('success', `Shared ${selectedReqId} with ${rows.length} vendor(s).`);
  };

  const handleStatusChange = async (share: RequirementShare, status: string) => {
    await upsertItem('RequirementShares', {
      ...share,
      status,
      responded: status === 'Profiles Received' || status === 'Acknowledged' ? 'Yes' : share.responded,
      updatedAt: new Date().toISOString(),
    });
    notify('success', `${share.vendorName} updated to ${status}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Requirement Sharing Tracker</h2>
          <p className="text-xs text-slate-500">
            Track which vendors received each requirement, expected response dates, and profiles shared
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filtered as unknown as Record<string, unknown>[],
                'Avisoft_Requirement_Sharing.xlsx',
                'Sharing'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Export Excel
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Share Requirement with Vendors
          </button>
        </div>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center gap-3">
        <label className="text-xs font-medium text-slate-600">Filter by Requirement:</label>
        <select
          value={reqFilter}
          onChange={(e) => setReqFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Requirements</option>
          {db.Requirements.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id} — {r.jobTitle}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">Requirement</th>
                <th className="py-3 px-4 font-semibold">Vendor / Freelancer</th>
                <th className="py-3 px-4 font-semibold">Shared & Due Date</th>
                <th className="py-3 px-4 font-semibold">Responded / Profiles</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((sh) => {
                const req = db.Requirements.find((r) => r.id === sh.requirementId);
                const overdue =
                  sh.responded !== 'Yes' && sh.expectedResponseDate && sh.expectedResponseDate < today;
                return (
                  <tr key={sh.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-indigo-600">{sh.requirementId}</div>
                      <div className="text-slate-600">{req?.jobTitle || '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{sh.vendorName}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div>Shared: {sh.dateShared}</div>
                      <div className={overdue ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
                        Due: {sh.expectedResponseDate} {overdue ? '(OVERDUE)' : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold">{sh.responded}</span> ·{' '}
                      <span>{sh.profilesSharedCount} profiles</span>
                    </td>
                    <td className="py-3 px-4 max-w-xs text-slate-600">{sh.notes}</td>
                    <td className="py-3 px-4">
                      <select
                        value={sh.status}
                        onChange={(e) => handleStatusChange(sh, e.target.value)}
                        className="px-2 py-1 border border-slate-200 rounded-lg bg-white text-xs"
                      >
                        <option value="Shared">Shared</option>
                        <option value="Acknowledged">Acknowledged</option>
                        <option value="Profiles Received">Profiles Received</option>
                        <option value="No Response">No Response</option>
                        <option value="Declined">Declined</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => deleteItem('RequirementShares', sh.id)}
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
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Share2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No requirement sharing records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Share Requirement with Vendors"
      >
        <form onSubmit={handleBulkShare} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Select Requirement *</label>
            <select
              required
              value={selectedReqId}
              onChange={(e) => setSelectedReqId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {db.Requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.jobTitle} ({r.clientName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Select One or Multiple Vendors *
            </label>
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1">
              {db.Vendors.map((v) => {
                const checked = selectedVendors.includes(v.id);
                return (
                  <label
                    key={v.id}
                    className="flex items-center gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedVendors((p) => [...p, v.id]);
                        else setSelectedVendors((p) => p.filter((x) => x !== v.id));
                      }}
                    />
                    <span className="font-semibold text-slate-800">{v.companyName}</span>
                    <span className="text-slate-400">({v.technicalExpertise})</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Expected Response Date
              </label>
              <input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Communication Remarks</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shared over WhatsApp / Email"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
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
              disabled={selectedVendors.length === 0}
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg disabled:opacity-50"
            >
              Share with {selectedVendors.length} Vendor(s)
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
