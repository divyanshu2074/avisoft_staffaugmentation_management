import React, { useState } from 'react';
import { Database, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { matchBenchResourcesForRequirement } from '../../services/aiEngine';
import { exportRowsToExcel } from '../../services/excelService';
import { BenchResource } from '../../types';
import { MatchScoreBadge, Modal, StatusBadge } from '../common/UIPrimitives';

export const BenchView: React.FC = () => {
  const { db, generateId, upsertItem, deleteItem, notify } = useApp();
  const [search, setSearch] = useState('');
  const [matchReqId, setMatchReqId] = useState(db.Requirements[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: '',
    candidateName: '',
    email: '',
    phone: '',
    vendorId: db.Vendors[0]?.id || '',
    skills: '',
    totalExperience: '',
    location: '',
    workMode: 'Hybrid / Remote',
    availabilityDate: new Date().toISOString().slice(0, 10),
    expectedRate: '',
    status: 'Available',
    remarks: '',
  });

  const selectedReq = db.Requirements.find((r) => r.id === matchReqId);
  const matchedList = selectedReq
    ? matchBenchResourcesForRequirement(selectedReq, db.BenchResources)
    : [];

  const filtered = db.BenchResources.filter((b) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      b.candidateName.toLowerCase().includes(q) ||
      b.skills.toLowerCase().includes(q) ||
      b.vendorName.toLowerCase().includes(q) ||
      b.location.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const vendor = db.Vendors.find((v) => v.id === form.vendorId);
    const id = form.id || generateId('BNC', db.BenchResources);
    const record: BenchResource = {
      id,
      candidateName: form.candidateName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      vendorId: vendor?.id || '',
      vendorName: vendor?.companyName || 'Internal Bench',
      skills: form.skills.trim(),
      totalExperience: form.totalExperience.trim(),
      location: form.location.trim(),
      workMode: form.workMode.trim(),
      availabilityDate: form.availabilityDate,
      expectedRate: form.expectedRate.trim(),
      status: form.status,
      remarks: form.remarks.trim(),
      createdAt: db.BenchResources.find((b) => b.id === id)?.createdAt || now,
      updatedAt: now,
    };
    await upsertItem('BenchResources', record);
    setModalOpen(false);
    notify('success', `Bench resource ${record.candidateName} saved.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Candidate Database & Bench Resources
          </h2>
          <p className="text-xs text-slate-500">
            Searchable vendor bench talent pool with instant matching against open requirements
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filtered as unknown as Record<string, unknown>[],
                'Avisoft_Bench_Resources.xlsx',
                'Bench'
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
                candidateName: '',
                email: '',
                phone: '',
                vendorId: db.Vendors[0]?.id || '',
                skills: '',
                totalExperience: '',
                location: '',
                workMode: 'Hybrid / Remote',
                availabilityDate: new Date().toISOString().slice(0, 10),
                expectedRate: '',
                status: 'Available',
                remarks: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add Bench Profile
          </button>
        </div>
      </div>

      {/* Bench-to-JD Matcher */}
      <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-950">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            AI Bench Matcher — Find Immediate Profiles for Open Requirements
          </div>
          <select
            value={matchReqId}
            onChange={(e) => setMatchReqId(e.target.value)}
            className="px-3 py-1.5 text-xs border border-indigo-200 rounded-lg bg-white"
          >
            <option value="">-- Select Requirement to Match --</option>
            {db.Requirements.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} — {r.jobTitle} ({r.clientName})
              </option>
            ))}
          </select>
        </div>
        {selectedReq && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {matchedList.slice(0, 3).map(({ resource, score, matchedSkills }) => (
              <div
                key={resource.id}
                className="p-3 rounded-lg bg-white border border-indigo-100 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{resource.candidateName}</span>
                  <MatchScoreBadge score={score} />
                </div>
                <p className="text-slate-500">
                  {resource.vendorName} · {resource.totalExperience} · {resource.expectedRate}
                </p>
                <p className="text-[11px] text-emerald-700">
                  Matched: {matchedSkills.join(', ') || 'General'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter bench by skills, candidate name, vendor, location..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">ID</th>
                <th className="py-3 px-4 font-semibold">Resource</th>
                <th className="py-3 px-4 font-semibold">Vendor</th>
                <th className="py-3 px-4 font-semibold">Skills & Exp</th>
                <th className="py-3 px-4 font-semibold">Availability & Rate</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-indigo-600">{b.id}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{b.candidateName}</div>
                    <div className="text-slate-500">
                      {b.phone} · {b.location}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{b.vendorName}</td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="font-medium text-slate-800">{b.totalExperience}</div>
                    <div className="text-slate-500 truncate">{b.skills}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-800">{b.expectedRate || 'TBD'}</div>
                    <div className="text-slate-400">From: {b.availabilityDate}</div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={() => {
                        setForm(b);
                        setModalOpen(true);
                      }}
                      className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded-md font-medium"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteItem('BenchResources', b.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Database className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No bench resources recorded yet.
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
        title={form.id ? `Edit Bench Resource ${form.id}` : 'Add Bench Resource'}
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Candidate Name *</label>
            <input
              type="text"
              required
              value={form.candidateName}
              onChange={(e) => setForm({ ...form, candidateName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Vendor</label>
            <select
              value={form.vendorId}
              onChange={(e) => setForm({ ...form, vendorId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Internal Bench</option>
              {db.Vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.companyName}
                </option>
              ))}
            </select>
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
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Skills *</label>
            <input
              type="text"
              required
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Experience</label>
            <input
              type="text"
              value={form.totalExperience}
              onChange={(e) => setForm({ ...form, totalExperience: e.target.value })}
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
            <label className="block font-medium text-slate-700 mb-1">Expected Rate</label>
            <input
              type="text"
              value={form.expectedRate}
              onChange={(e) => setForm({ ...form, expectedRate: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="Available">Available</option>
              <option value="Partially Booked">Partially Booked</option>
              <option value="Deployed">Deployed</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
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
              Save Resource
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
