import React, { useState } from 'react';
import { DollarSign, History, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../services/excelService';
import { Commercial, NegotiationEntry } from '../../types';
import { Modal, StatCard, StatusBadge } from '../common/UIPrimitives';

export const CommercialsView: React.FC = () => {
  const { db, currentUser, generateId, upsertItem, deleteItem, logActivity, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Commercial | null>(null);
  const [negEntry, setNegEntry] = useState({
    side: 'Vendor' as 'Client' | 'Vendor',
    previousRate: '',
    revisedRate: '',
    remarks: '',
  });

  const [form, setForm] = useState({
    id: '',
    submissionId: db.Submissions[0]?.id || '',
    currency: 'INR',
    rateUnit: 'Monthly',
    initialClientBudget: 0,
    clientBillingRate: 0,
    negotiatedClientRate: 0,
    finalClientRate: 0,
    clientBillingFrequency: 'Monthly',
    clientPaymentTerms: 'Net 30 Days',
    contractDuration: '12 Months',
    initialVendorQuote: 0,
    negotiatedVendorRate: 0,
    finalVendorRate: 0,
    vendorPaymentTerms: 'Net 30 Days',
    gstApplicable: 'Yes',
    vendorBillingFrequency: 'Monthly',
    status: 'Negotiating',
    remarks: '',
  });

  const calcSpread = (clientRate: number, vendorRate: number) => {
    const spread = clientRate - vendorRate;
    const pct = clientRate > 0 ? Number(((spread / clientRate) * 100).toFixed(2)) : 0;
    return { spread, pct };
  };

  const totalSpread = db.Commercials.reduce((s, c) => s + (Number(c.grossSpread) || 0), 0);
  const finalizedSpread = db.Commercials.filter((c) => c.status === 'Finalized').reduce(
    (s, c) => s + (Number(c.grossSpread) || 0),
    0
  );
  const pendingCount = db.Commercials.filter((c) => c.status !== 'Finalized').length;

  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const sub = db.Submissions.find((s) => s.id === form.submissionId);
    if (!sub) {
      notify('error', 'Select a candidate submission.');
      return;
    }
    const effectiveClient =
      Number(form.finalClientRate) ||
      Number(form.negotiatedClientRate) ||
      Number(form.clientBillingRate) ||
      Number(form.initialClientBudget);
    const effectiveVendor =
      Number(form.finalVendorRate) ||
      Number(form.negotiatedVendorRate) ||
      Number(form.initialVendorQuote);
    const { spread, pct } = calcSpread(effectiveClient, effectiveVendor);

    const existing = db.Commercials.find((c) => c.id === form.id);
    const id = form.id || generateId('COM', db.Commercials);
    const record: Commercial = {
      id,
      requirementId: sub.requirementId,
      submissionId: sub.id,
      candidateId: sub.candidateId,
      clientId: sub.clientId,
      vendorId: sub.vendorId,
      currency: form.currency,
      rateUnit: form.rateUnit,
      initialClientBudget: Number(form.initialClientBudget) || 0,
      clientBillingRate: Number(form.clientBillingRate) || 0,
      negotiatedClientRate: Number(form.negotiatedClientRate) || 0,
      finalClientRate: Number(form.finalClientRate) || 0,
      clientBillingFrequency: form.clientBillingFrequency,
      clientPaymentTerms: form.clientPaymentTerms,
      contractDuration: form.contractDuration,
      initialVendorQuote: Number(form.initialVendorQuote) || 0,
      negotiatedVendorRate: Number(form.negotiatedVendorRate) || 0,
      finalVendorRate: Number(form.finalVendorRate) || 0,
      vendorPaymentTerms: form.vendorPaymentTerms,
      gstApplicable: form.gstApplicable,
      vendorBillingFrequency: form.vendorBillingFrequency,
      grossSpread: spread,
      grossSpreadPct: pct,
      status: form.status,
      negotiationHistoryJson: existing?.negotiationHistoryJson || '[]',
      remarks: form.remarks,
      updatedAt: new Date().toISOString(),
    };

    await upsertItem('Commercials', record);
    await logActivity({
      entityType: 'Commercial',
      entityId: id,
      entityLabel: `${sub.candidateName} (${sub.requirementId})`,
      channel: 'System',
      action: 'Commercial Updated',
      details: `Client: ${effectiveClient} | Vendor: ${effectiveVendor} | Spread: ${spread} (${pct}%)`,
    });
    setModalOpen(false);
    notify('success', `Commercial ${id} saved (Spread: ${pct}%).`);
  };

  const handleAddNegotiation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeal) return;
    let history: NegotiationEntry[] = [];
    try {
      history = JSON.parse(selectedDeal.negotiationHistoryJson || '[]');
    } catch {
      history = [];
    }
    const entry: NegotiationEntry = {
      date: new Date().toISOString().slice(0, 10),
      side: negEntry.side,
      previousRate: negEntry.previousRate,
      revisedRate: negEntry.revisedRate,
      remarks: negEntry.remarks,
      updatedBy: currentUser?.name || 'BDA',
    };

    const revisedNum = Number(negEntry.revisedRate) || 0;
    const nextClient =
      negEntry.side === 'Client' && revisedNum > 0
        ? revisedNum
        : selectedDeal.finalClientRate ||
          selectedDeal.negotiatedClientRate ||
          selectedDeal.clientBillingRate;
    const nextVendor =
      negEntry.side === 'Vendor' && revisedNum > 0
        ? revisedNum
        : selectedDeal.finalVendorRate ||
          selectedDeal.negotiatedVendorRate ||
          selectedDeal.initialVendorQuote;
    const { spread, pct } = calcSpread(nextClient, nextVendor);

    const updated: Commercial = {
      ...selectedDeal,
      negotiatedClientRate:
        negEntry.side === 'Client' && revisedNum > 0
          ? revisedNum
          : selectedDeal.negotiatedClientRate,
      negotiatedVendorRate:
        negEntry.side === 'Vendor' && revisedNum > 0
          ? revisedNum
          : selectedDeal.negotiatedVendorRate,
      grossSpread: spread,
      grossSpreadPct: pct,
      negotiationHistoryJson: JSON.stringify([...history, entry]),
      updatedAt: new Date().toISOString(),
    };

    await upsertItem('Commercials', updated);
    setSelectedDeal(updated);
    setNegEntry({ side: 'Vendor', previousRate: '', revisedRate: '', remarks: '' });
    notify('success', 'Negotiation entry recorded & gross spread recalculated.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Commercial, Budget & Margin Management
          </h2>
          <p className="text-xs text-slate-500">
            Track client billing rates, vendor quotes, negotiation history, and automatic Gross Spread %
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                db.Commercials as unknown as Record<string, unknown>[],
                'Avisoft_Commercials.xlsx',
                'Commercials'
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
                currency: 'INR',
                rateUnit: 'Monthly',
                initialClientBudget: 200000,
                clientBillingRate: 200000,
                negotiatedClientRate: 200000,
                finalClientRate: 0,
                clientBillingFrequency: 'Monthly',
                clientPaymentTerms: 'Net 30 Days',
                contractDuration: '12 Months',
                initialVendorQuote: 150000,
                negotiatedVendorRate: 145000,
                finalVendorRate: 0,
                vendorPaymentTerms: 'Net 30 Days',
                gstApplicable: 'Yes',
                vendorBillingFrequency: 'Monthly',
                status: 'Negotiating',
                remarks: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Add Commercial Deal
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Pipeline Spread"
          value={`₹${totalSpread.toLocaleString('en-IN')}`}
          subtext="Monthly gross margin across tracked deals"
          icon={<DollarSign className="w-5 h-5" />}
          accent="indigo"
        />
        <StatCard
          label="Finalized Margin"
          value={`₹${finalizedSpread.toLocaleString('en-IN')}`}
          subtext="Confirmed PO / SOW monthly spread"
          icon={<DollarSign className="w-5 h-5" />}
          accent="emerald"
        />
        <StatCard
          label="Pending Confirmations"
          value={pendingCount}
          subtext="Deals still in Draft or Negotiating"
          icon={<History className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
              <tr>
                <th className="py-3 px-4 font-semibold">Deal ID</th>
                <th className="py-3 px-4 font-semibold">Candidate & Requirement</th>
                <th className="py-3 px-4 font-semibold">Client Rate (Initial → Final)</th>
                <th className="py-3 px-4 font-semibold">Vendor Cost (Quote → Final)</th>
                <th className="py-3 px-4 font-semibold">Gross Spread</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.Commercials.map((c) => {
                const sub = db.Submissions.find((s) => s.id === c.submissionId);
                return (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedDeal(c)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-indigo-600">{c.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {sub?.candidateName || c.candidateId}
                      </div>
                      <div className="text-slate-500">
                        {c.requirementId} · {sub?.clientName || c.clientId}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {c.currency} {Number(c.initialClientBudget).toLocaleString()} →{' '}
                        {Number(
                          c.finalClientRate || c.negotiatedClientRate || c.clientBillingRate
                        ).toLocaleString()}
                      </div>
                      <div className="text-slate-400">
                        {c.clientPaymentTerms} · {c.rateUnit}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {c.currency} {Number(c.initialVendorQuote).toLocaleString()} →{' '}
                        {Number(c.finalVendorRate || c.negotiatedVendorRate).toLocaleString()}
                      </div>
                      <div className="text-slate-400">
                        {c.vendorPaymentTerms} · GST: {c.gstApplicable}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-emerald-700">
                        {c.currency} {Number(c.grossSpread).toLocaleString()}
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-600">
                        {c.grossSpreadPct}% Margin
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedDeal(c)}
                        className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded-md font-medium"
                      >
                        Negotiation Log
                      </button>
                      <button
                        onClick={() => {
                          setForm({
                            id: c.id,
                            submissionId: c.submissionId,
                            currency: c.currency,
                            rateUnit: c.rateUnit,
                            initialClientBudget: c.initialClientBudget,
                            clientBillingRate: c.clientBillingRate,
                            negotiatedClientRate: c.negotiatedClientRate,
                            finalClientRate: c.finalClientRate,
                            clientBillingFrequency: c.clientBillingFrequency,
                            clientPaymentTerms: c.clientPaymentTerms,
                            contractDuration: c.contractDuration,
                            initialVendorQuote: c.initialVendorQuote,
                            negotiatedVendorRate: c.negotiatedVendorRate,
                            finalVendorRate: c.finalVendorRate,
                            vendorPaymentTerms: c.vendorPaymentTerms,
                            gstApplicable: c.gstApplicable,
                            vendorBillingFrequency: c.vendorBillingFrequency,
                            status: c.status,
                            remarks: c.remarks,
                          });
                          setModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-md font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem('Commercials', c.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Negotiation History Modal */}
      <Modal
        open={Boolean(selectedDeal)}
        onClose={() => setSelectedDeal(null)}
        title={selectedDeal ? `${selectedDeal.id} — Commercial & Negotiation History` : ''}
        maxWidth="max-w-3xl"
      >
        {selectedDeal && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div>
                <span className="text-slate-600">Effective Client Rate</span>
                <p className="text-base font-bold text-slate-900">
                  {selectedDeal.currency}{' '}
                  {Number(
                    selectedDeal.finalClientRate ||
                      selectedDeal.negotiatedClientRate ||
                      selectedDeal.clientBillingRate
                  ).toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-slate-600">Effective Vendor Rate</span>
                <p className="text-base font-bold text-slate-900">
                  {selectedDeal.currency}{' '}
                  {Number(
                    selectedDeal.finalVendorRate ||
                      selectedDeal.negotiatedVendorRate ||
                      selectedDeal.initialVendorQuote
                  ).toLocaleString()}
                </p>
              </div>
              <div>
                <span className="text-emerald-700 font-medium">Gross Spread</span>
                <p className="text-base font-bold text-emerald-700">
                  {selectedDeal.currency} {Number(selectedDeal.grossSpread).toLocaleString()} (
                  {selectedDeal.grossSpreadPct}%)
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddNegotiation}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5"
            >
              <p className="font-semibold text-slate-800">Record Rate Revision / Negotiation</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={negEntry.side}
                  onChange={(e) =>
                    setNegEntry({ ...negEntry, side: e.target.value as 'Client' | 'Vendor' })
                  }
                  className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Vendor">Vendor Side</option>
                  <option value="Client">Client Side</option>
                </select>
                <input
                  type="text"
                  required
                  value={negEntry.previousRate}
                  onChange={(e) => setNegEntry({ ...negEntry, previousRate: e.target.value })}
                  placeholder="Previous Rate"
                  className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  required
                  value={negEntry.revisedRate}
                  onChange={(e) => setNegEntry({ ...negEntry, revisedRate: e.target.value })}
                  placeholder="Revised Rate"
                  className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={negEntry.remarks}
                  onChange={(e) => setNegEntry({ ...negEntry, remarks: e.target.value })}
                  placeholder="Negotiation remarks..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg"
                >
                  Add Revision
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <h4 className="font-semibold text-slate-700">Negotiation Timeline</h4>
              {(() => {
                let hist: NegotiationEntry[] = [];
                try {
                  hist = JSON.parse(selectedDeal.negotiationHistoryJson || '[]');
                } catch {
                  hist = [];
                }
                if (hist.length === 0) {
                  return <p className="text-slate-400 italic">No revisions logged yet.</p>;
                }
                return hist.map((h, i) => (
                  <div key={i} className="p-2.5 rounded-lg border border-slate-200 bg-white">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>
                        {h.side} Rate: {h.previousRate} → {h.revisedRate}
                      </span>
                      <span className="text-slate-400">
                        {h.date} · {h.updatedBy}
                      </span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{h.remarks}</p>
                  </div>
                ));
              })()}
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Commercial Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit Commercial ${form.id}` : 'Add Commercial Deal'}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveDeal} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Linked Candidate Submission *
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
              <label className="block font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Draft">Draft</option>
                <option value="Negotiating">Negotiating</option>
                <option value="Approved">Approved</option>
                <option value="Finalized">Finalized</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Client Side */}
            <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-2.5">
              <h4 className="font-semibold text-indigo-950">Client-Side Billing</h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">Initial Budget</label>
                  <input
                    type="number"
                    value={form.initialClientBudget}
                    onChange={(e) =>
                      setForm({ ...form, initialClientBudget: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Billing Rate</label>
                  <input
                    type="number"
                    value={form.clientBillingRate}
                    onChange={(e) =>
                      setForm({ ...form, clientBillingRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Negotiated Rate</label>
                  <input
                    type="number"
                    value={form.negotiatedClientRate}
                    onChange={(e) =>
                      setForm({ ...form, negotiatedClientRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Final Agreed Rate</label>
                  <input
                    type="number"
                    value={form.finalClientRate}
                    onChange={(e) =>
                      setForm({ ...form, finalClientRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={form.clientPaymentTerms}
                    onChange={(e) =>
                      setForm({ ...form, clientPaymentTerms: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Contract Duration</label>
                  <input
                    type="text"
                    value={form.contractDuration}
                    onChange={(e) => setForm({ ...form, contractDuration: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Vendor Side */}
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-2.5">
              <h4 className="font-semibold text-emerald-950">Vendor / Freelancer Cost</h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">Initial Vendor Quote</label>
                  <input
                    type="number"
                    value={form.initialVendorQuote}
                    onChange={(e) =>
                      setForm({ ...form, initialVendorQuote: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Negotiated Vendor Rate</label>
                  <input
                    type="number"
                    value={form.negotiatedVendorRate}
                    onChange={(e) =>
                      setForm({ ...form, negotiatedVendorRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Final Agreed Rate</label>
                  <input
                    type="number"
                    value={form.finalVendorRate}
                    onChange={(e) =>
                      setForm({ ...form, finalVendorRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">GST Applicable</label>
                  <select
                    value={form.gstApplicable}
                    onChange={(e) => setForm({ ...form, gstApplicable: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Yes">Yes (Extra)</option>
                    <option value="Inclusive">Inclusive</option>
                    <option value="No">No (Freelancer / Exempt)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Vendor Payment Terms</label>
                  <input
                    type="text"
                    value={form.vendorPaymentTerms}
                    onChange={(e) =>
                      setForm({ ...form, vendorPaymentTerms: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Billing Frequency</label>
                  <input
                    type="text"
                    value={form.vendorBillingFrequency}
                    onChange={(e) =>
                      setForm({ ...form, vendorBillingFrequency: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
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
              Save Commercial & Calculate Spread
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
