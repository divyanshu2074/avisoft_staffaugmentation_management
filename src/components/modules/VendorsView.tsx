import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Search, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../services/excelService';
import { Vendor } from '../../types';
import { CommunicationLogPanel, Modal, StatusBadge } from '../common/UIPrimitives';

const EMPTY_VENDOR = {
  id: '',
  vendorType: 'Vendor',
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  whatsapp: '',
  website: '',
  linkedin: '',
  location: '',
  technicalExpertise: '',
  skillCategories: '',
  workModesSupported: 'Remote, Hybrid, Onsite',
  paymentTerms: 'Net 30 Days',
  agreementStatus: 'Signed',
  remarks: '',
};

export const VendorsView: React.FC = () => {
  const {
    db,
    generateId,
    upsertItem,
    deleteItem,
    logActivity,
    notify,
    focusedEntity,
    clearFocusedEntity,
  } = useApp();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_VENDOR);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);

  useEffect(() => {
    if (focusedEntity?.type === 'Vendor') {
      const v = db.Vendors.find((x) => x.id === focusedEntity.id);
      if (v) setSelectedVendor(v);
      clearFocusedEntity();
    }
  }, [focusedEntity, db.Vendors, clearFocusedEntity]);

  const filtered = db.Vendors.filter((v) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      v.id.toLowerCase().includes(q) ||
      v.companyName.toLowerCase().includes(q) ||
      v.contactPerson.toLowerCase().includes(q) ||
      v.technicalExpertise.toLowerCase().includes(q) ||
      v.skillCategories.toLowerCase().includes(q) ||
      v.location.toLowerCase().includes(q)
    );
  });

  const getVendorMetrics = (vendorId: string) => {
    const shared = db.RequirementShares.filter((s) => s.vendorId === vendorId).length;
    const subs = db.Submissions.filter((s) => s.vendorId === vendorId);
    const shortlisted = subs.filter((s) =>
      ['Client Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;
    const selected = subs.filter((s) =>
      ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;
    const shortlistPct = subs.length > 0 ? Math.round((shortlisted / subs.length) * 100) : 0;
    return { shared, profiles: subs.length, shortlisted, selected, shortlistPct };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const isEdit = Boolean(form.id);
    const id = form.id || generateId('VND', db.Vendors);
    const record: Vendor = {
      ...form,
      id,
      createdAt: db.Vendors.find((v) => v.id === id)?.createdAt || now,
      updatedAt: now,
    };
    await upsertItem('Vendors', record);
    await logActivity({
      entityType: 'Vendor',
      entityId: id,
      entityLabel: `${record.companyName} (${id})`,
      channel: 'System',
      action: isEdit ? 'Vendor Updated' : 'Vendor Added',
      details: `${record.vendorType} · ${record.technicalExpertise}`,
    });
    setModalOpen(false);
    setSelectedVendor(record);
    notify('success', `Vendor ${record.companyName} saved.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Vendor & Freelancer Management</h2>
          <p className="text-xs text-slate-500">
            Centralized vendor database with skills, agreements, commercials, and shortlist/selection performance ratios
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filtered as unknown as Record<string, unknown>[],
                'Avisoft_Vendors.xlsx',
                'Vendors'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Export Excel
          </button>
          <button
            onClick={() => {
              setForm(EMPTY_VENDOR);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add Vendor / Freelancer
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
            placeholder="Search vendors by company, contact, skills, location..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">Vendor ID</th>
                <th className="py-3 px-4 font-semibold">Company & Contact</th>
                <th className="py-3 px-4 font-semibold">Technical Expertise</th>
                <th className="py-3 px-4 font-semibold">Performance</th>
                <th className="py-3 px-4 font-semibold">Agreement & Terms</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((v) => {
                const m = getVendorMetrics(v.id);
                return (
                  <tr
                    key={v.id}
                    onClick={() => setSelectedVendor(v)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-indigo-600 whitespace-nowrap">
                      {v.id}
                      <div className="text-[10px] font-normal text-slate-400">{v.vendorType}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.companyName}</div>
                      <div className="text-slate-500">
                        {v.contactPerson} · {v.phone}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-800">{v.skillCategories}</div>
                      <div className="text-slate-500 truncate">{v.technicalExpertise}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {m.profiles} Profiles · {m.shortlisted} Shortlisted · {m.selected} Selected
                      </div>
                      <div className="text-emerald-700 text-[11px]">
                        Shortlist Ratio: {m.shortlistPct}% · Shared: {m.shared}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={v.agreementStatus} />
                      <div className="text-slate-400 mt-0.5">{v.paymentTerms}</div>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedVendor(v)}
                        className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded-md font-medium"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => {
                          setForm(v);
                          setModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem('Vendors', v.id)}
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
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No vendors found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vendor Detail Modal */}
      <Modal
        open={Boolean(selectedVendor)}
        onClose={() => setSelectedVendor(null)}
        title={selectedVendor ? `${selectedVendor.id} — ${selectedVendor.companyName}` : ''}
        subtitle={
          selectedVendor
            ? `${selectedVendor.vendorType} · ${selectedVendor.contactPerson} · ${selectedVendor.location}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {selectedVendor && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Contact Channels</span>
                <p>Email: {selectedVendor.email}</p>
                <p>Phone: {selectedVendor.phone}</p>
                <p>WhatsApp: {selectedVendor.whatsapp}</p>
                {selectedVendor.linkedin && (
                  <a
                    href={selectedVendor.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    LinkedIn <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Expertise & Modes</span>
                <p>Categories: {selectedVendor.skillCategories}</p>
                <p>Tech Stack: {selectedVendor.technicalExpertise}</p>
                <p>Work Modes: {selectedVendor.workModesSupported}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Commercial & Agreement</span>
                <p>Agreement: {selectedVendor.agreementStatus}</p>
                <p>Payment Terms: {selectedVendor.paymentTerms}</p>
                <p className="text-slate-600">{selectedVendor.remarks}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-900">
                  Requirements Shared (
                  {db.RequirementShares.filter((s) => s.vendorId === selectedVendor.id).length})
                </h4>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {db.RequirementShares.filter((s) => s.vendorId === selectedVendor.id).map((sh) => (
                    <div
                      key={sh.id}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <span className="font-semibold text-indigo-600">{sh.requirementId}</span>
                        <span className="text-slate-500 ml-2">
                          Shared {sh.dateShared} · {sh.profilesSharedCount} profiles
                        </span>
                      </div>
                      <StatusBadge status={sh.status} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-900">
                  Candidates Submitted (
                  {db.Submissions.filter((s) => s.vendorId === selectedVendor.id).length})
                </h4>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {db.Submissions.filter((s) => s.vendorId === selectedVendor.id).map((sub) => (
                    <div
                      key={sub.id}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{sub.candidateName}</div>
                        <div className="text-[11px] text-slate-500">
                          {sub.requirementId} · Quote: {sub.vendorQuote || 'N/A'}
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
                Vendor Communication & Engagement Log
              </h4>
              <CommunicationLogPanel
                entityType="Vendor"
                entityId={selectedVendor.id}
                entityLabel={selectedVendor.companyName}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Vendor Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Vendor ${form.id}` : 'Add Vendor / Freelancer'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Type</label>
            <select
              value={form.vendorType}
              onChange={(e) => setForm({ ...form, vendorType: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="Vendor">Vendor / Consulting Partner</option>
              <option value="Freelancer">Freelancer / Independent Sourcer</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Company / Vendor Name *
            </label>
            <input
              type="text"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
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
            <label className="block font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Phone *</label>
            <input
              type="text"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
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
            <label className="block font-medium text-slate-700 mb-1">Skill Categories</label>
            <input
              type="text"
              value={form.skillCategories}
              onChange={(e) => setForm({ ...form, skillCategories: e.target.value })}
              placeholder="Backend, Data Engineering, QA"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">
              Technical Expertise (Technologies) *
            </label>
            <input
              type="text"
              required
              value={form.technicalExpertise}
              onChange={(e) => setForm({ ...form, technicalExpertise: e.target.value })}
              placeholder="Java, Spring Boot, React, Python, AWS"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Work Modes Supported</label>
            <input
              type="text"
              value={form.workModesSupported}
              onChange={(e) => setForm({ ...form, workModesSupported: e.target.value })}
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
            <label className="block font-medium text-slate-700 mb-1">Agreement Status</label>
            <select
              value={form.agreementStatus}
              onChange={(e) => setForm({ ...form, agreementStatus: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="MSA Active">MSA Active</option>
              <option value="Signed">Signed</option>
              <option value="In Progress">In Progress</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Website / LinkedIn</label>
            <input
              type="text"
              value={form.linkedin || form.website}
              onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Internal Remarks</label>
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
              Save Vendor
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
