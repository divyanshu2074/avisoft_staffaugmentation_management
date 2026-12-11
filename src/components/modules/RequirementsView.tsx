import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  ExternalLink,
  FileText,
  FileUp,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  matchBenchResourcesForRequirement,
  parseJDWithAI,
  recommendVendorsForRequirement,
} from '../../services/aiEngine';
import { parseDocumentFile } from '../../services/fileParser';
import { exportRowsToExcel } from '../../services/excelService';
import { REQUIREMENT_STATUSES, Requirement, RequirementShare } from '../../types';
import {
  CommunicationLogPanel,
  MatchScoreBadge,
  Modal,
  StatusBadge,
} from '../common/UIPrimitives';

const EMPTY_REQ_FORM = {
  clientId: '',
  clientName: '',
  jobTitle: '',
  requiredExperience: '',
  mandatorySkills: '',
  preferredSkills: '',
  location: '',
  workMode: 'Hybrid',
  openings: 1,
  clientBudget: '',
  billingRate: '',
  contractDuration: '',
  noticePeriod: '',
  responsibilities: '',
  otherConditions: '',
  status: 'Open',
  owner: '',
  dateReceived: new Date().toISOString().slice(0, 10),
  jdFileName: '',
  jdFileUrl: '',
  jdRawText: '',
};

export const RequirementsView: React.FC = () => {
  const {
    db,
    config,
    currentUser,
    generateId,
    upsertItem,
    bulkUpsertItems,
    deleteItem,
    logActivity,
    uploadDocument,
    notify,
    focusedEntity,
    clearFocusedEntity,
    navigateToEntity,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_REQ_FORM, owner: currentUser?.name || '' });
  const [parsing, setParsing] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);

  const [selectedReq, setSelectedReq] = useState<Requirement | null>(null);
  const [shareVendorIds, setShareVendorIds] = useState<string[]>([]);
  const [shareExpectedDate, setShareExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [shareNotes, setShareNotes] = useState('');

  useEffect(() => {
    if (focusedEntity?.type === 'Requirement') {
      const found = db.Requirements.find((r) => r.id === focusedEntity.id);
      if (found) setSelectedReq(found);
      clearFocusedEntity();
    }
  }, [focusedEntity, db.Requirements, clearFocusedEntity]);

  // Keep selectedReq synced with db updates
  useEffect(() => {
    if (selectedReq) {
      const fresh = db.Requirements.find((r) => r.id === selectedReq.id);
      if (fresh) setSelectedReq(fresh);
    }
  }, [db.Requirements, selectedReq]);

  const filtered = db.Requirements.filter((r) => {
    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.jobTitle.toLowerCase().includes(q) ||
      r.clientName.toLowerCase().includes(q) ||
      r.mandatorySkills.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const handleOpenNew = () => {
    setEditingId(null);
    setPendingFile(null);
    setForm({
      ...EMPTY_REQ_FORM,
      owner: currentUser?.name || 'Divyanshu (BDA Lead)',
      dateReceived: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (req: Requirement) => {
    setEditingId(req.id);
    setPendingFile(null);
    setForm({
      clientId: req.clientId,
      clientName: req.clientName,
      jobTitle: req.jobTitle,
      requiredExperience: req.requiredExperience,
      mandatorySkills: req.mandatorySkills,
      preferredSkills: req.preferredSkills,
      location: req.location,
      workMode: req.workMode,
      openings: req.openings,
      clientBudget: req.clientBudget,
      billingRate: req.billingRate,
      contractDuration: req.contractDuration,
      noticePeriod: req.noticePeriod,
      responsibilities: req.responsibilities,
      otherConditions: req.otherConditions,
      status: req.status,
      owner: req.owner,
      dateReceived: req.dateReceived,
      jdFileName: req.jdFileName,
      jdFileUrl: req.jdFileUrl,
      jdRawText: req.jdRawText,
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const parsedFile = await parseDocumentFile(file);
      if (parsedFile.warning) {
        notify('info', parsedFile.warning);
      }
      setPendingFile({
        fileName: parsedFile.fileName,
        mimeType: parsedFile.mimeType,
        base64Data: parsedFile.base64Data,
      });

      const ai = await parseJDWithAI(
        parsedFile.text,
        config.geminiApiKey,
        config.geminiModel
      );

      // Auto-match existing client if found
      const matchedClient = db.Clients.find(
        (c) =>
          ai.clientName &&
          c.companyName.toLowerCase().includes(ai.clientName.toLowerCase())
      );

      setForm((prev) => ({
        ...prev,
        clientId: matchedClient?.id || prev.clientId,
        clientName: matchedClient?.companyName || ai.clientName || prev.clientName,
        jobTitle: ai.jobTitle || prev.jobTitle,
        requiredExperience: ai.requiredExperience || prev.requiredExperience,
        mandatorySkills: ai.mandatorySkills || prev.mandatorySkills,
        preferredSkills: ai.preferredSkills || prev.preferredSkills,
        location: ai.location || prev.location,
        workMode: ai.workMode || prev.workMode,
        openings: ai.openings || prev.openings,
        clientBudget: ai.clientBudget || prev.clientBudget,
        billingRate: ai.billingRate || prev.billingRate,
        contractDuration: ai.contractDuration || prev.contractDuration,
        noticePeriod: ai.noticePeriod || prev.noticePeriod,
        responsibilities: ai.responsibilities || prev.responsibilities,
        otherConditions: ai.otherConditions || prev.otherConditions,
        jdFileName: parsedFile.fileName,
        jdRawText: parsedFile.text,
      }));

      notify(
        'success',
        `JD extracted (${ai.usedGemini ? 'Gemini AI' : 'Smart Parser'}). Review & click Save.`
      );
    } catch (err) {
      notify('error', `Failed to parse JD: ${(err as Error).message}`);
    } finally {
      setParsing(false);
    }
  };

  const handleParseTextNow = async () => {
    if (!form.jdRawText.trim()) {
      notify('error', 'Paste JD text first to run AI extraction.');
      return;
    }
    setParsing(true);
    try {
      const ai = await parseJDWithAI(
        form.jdRawText,
        config.geminiApiKey,
        config.geminiModel
      );
      setForm((prev) => ({
        ...prev,
        clientName: ai.clientName || prev.clientName,
        jobTitle: ai.jobTitle || prev.jobTitle,
        requiredExperience: ai.requiredExperience || prev.requiredExperience,
        mandatorySkills: ai.mandatorySkills || prev.mandatorySkills,
        preferredSkills: ai.preferredSkills || prev.preferredSkills,
        location: ai.location || prev.location,
        workMode: ai.workMode || prev.workMode,
        openings: ai.openings || prev.openings,
        clientBudget: ai.clientBudget || prev.clientBudget,
        billingRate: ai.billingRate || prev.billingRate,
        contractDuration: ai.contractDuration || prev.contractDuration,
        noticePeriod: ai.noticePeriod || prev.noticePeriod,
        responsibilities: ai.responsibilities || prev.responsibilities,
        otherConditions: ai.otherConditions || prev.otherConditions,
      }));
      notify('success', `Extracted JD fields via ${ai.usedGemini ? 'Gemini AI' : 'Smart Parser'}.`);
    } finally {
      setParsing(false);
    }
  };

  const handleSaveRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const id = editingId || generateId('REQ', db.Requirements);
    let jdFileUrl = form.jdFileUrl;

    if (pendingFile) {
      jdFileUrl = await uploadDocument({
        entityType: 'Requirement',
        entityId: id,
        docType: 'JD',
        fileName: pendingFile.fileName,
        mimeType: pendingFile.mimeType,
        base64Data: pendingFile.base64Data,
        subfolder: 'JDs',
      });
    }

    // If user typed a new client name not in Clients, auto-create or link
    let clientId = form.clientId;
    if (!clientId && form.clientName.trim()) {
      const existing = db.Clients.find(
        (c) => c.companyName.toLowerCase() === form.clientName.trim().toLowerCase()
      );
      if (existing) {
        clientId = existing.id;
      } else {
        clientId = generateId('CLI', db.Clients);
        await upsertItem('Clients', {
          id: clientId,
          companyName: form.clientName.trim(),
          website: '',
          contactPerson: '',
          designation: '',
          email: '',
          phone: '',
          linkedin: '',
          location: form.location,
          industry: '',
          paymentTerms: 'Net 30 Days',
          commercialAgreements: '',
          remarks: `Auto-created from Requirement ${id}`,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const record: Requirement = {
      id,
      clientId,
      clientName: form.clientName.trim(),
      jobTitle: form.jobTitle.trim(),
      requiredExperience: form.requiredExperience.trim(),
      mandatorySkills: form.mandatorySkills.trim(),
      preferredSkills: form.preferredSkills.trim(),
      location: form.location.trim(),
      workMode: form.workMode,
      openings: Number(form.openings) || 1,
      clientBudget: form.clientBudget.trim(),
      billingRate: form.billingRate.trim(),
      contractDuration: form.contractDuration.trim(),
      noticePeriod: form.noticePeriod.trim(),
      responsibilities: form.responsibilities.trim(),
      otherConditions: form.otherConditions.trim(),
      status: form.status,
      owner: form.owner.trim() || currentUser?.name || 'BDA',
      dateReceived: form.dateReceived || now.slice(0, 10),
      jdFileName: form.jdFileName,
      jdFileUrl,
      jdRawText: form.jdRawText,
      createdAt:
        db.Requirements.find((r) => r.id === id)?.createdAt || now,
      updatedAt: now,
    };

    await upsertItem('Requirements', record);
    await logActivity({
      entityType: 'Requirement',
      entityId: id,
      entityLabel: `${id} ${record.jobTitle}`,
      channel: 'System',
      action: editingId ? 'Requirement Updated' : 'Requirement Created',
      details: `${record.jobTitle} for ${record.clientName} (${record.status})`,
    });

    setModalOpen(false);
    setSelectedReq(record);
    notify('success', `${id} saved successfully.`);
  };

  const handleStatusChange = async (req: Requirement, newStatus: string) => {
    const updated: Requirement = {
      ...req,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    await upsertItem('Requirements', updated);
    await logActivity({
      entityType: 'Requirement',
      entityId: req.id,
      entityLabel: `${req.id} ${req.jobTitle}`,
      channel: 'System',
      action: `Status → ${newStatus}`,
      details: `Requirement status changed from ${req.status} to ${newStatus}`,
    });
    notify('success', `${req.id} updated to ${newStatus}`);
  };

  const handleShareWithVendors = async () => {
    if (!selectedReq || shareVendorIds.length === 0) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    const newShares: RequirementShare[] = [];
    let counter = 0;
    for (const vid of shareVendorIds) {
      const vendor = db.Vendors.find((v) => v.id === vid);
      if (!vendor) continue;
      counter += 1;
      const baseNum =
        db.RequirementShares.reduce((m, s) => {
          const n = parseInt(s.id.split('-')[1] || '0', 10);
          return n > m ? n : m;
        }, 0) + counter;

      newShares.push({
        id: `SHR-${String(baseNum).padStart(3, '0')}`,
        requirementId: selectedReq.id,
        vendorId: vendor.id,
        vendorName: vendor.companyName,
        dateShared: today,
        expectedResponseDate: shareExpectedDate,
        responded: 'No',
        profilesSharedCount: 0,
        notes: shareNotes || `Shared ${selectedReq.id} (${selectedReq.jobTitle})`,
        status: 'Shared',
        updatedAt: now,
      });
    }

    await bulkUpsertItems('RequirementShares', newShares);
    await logActivity({
      entityType: 'Requirement',
      entityId: selectedReq.id,
      entityLabel: `${selectedReq.id} ${selectedReq.jobTitle}`,
      channel: 'System',
      action: `Shared with ${newShares.length} Vendor(s)`,
      details: newShares.map((s) => s.vendorName).join(', '),
    });
    setShareVendorIds([]);
    setShareNotes('');
    notify('success', `Shared ${selectedReq.id} with ${newShares.length} vendor(s).`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Requirements / JD Tracker</h2>
          <p className="text-xs text-slate-500">
            Upload client JDs (PDF, DOC, DOCX, TXT), auto-extract fields with AI, and assign to vendors
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filtered as unknown as Record<string, unknown>[],
                'Avisoft_Requirements.xlsx',
                'Requirements'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            Export Excel
          </button>
          <button
            onClick={handleOpenNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-xs"
          >
            <FileUp className="w-4 h-4" />
            Upload JD / New Requirement
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by REQ-ID, job title, client, skills, location..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {['All', ...REQUIREMENT_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Requirements Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr className="text-left">
                <th className="py-3 px-4 font-semibold">Req ID</th>
                <th className="py-3 px-4 font-semibold">Job Title & Client</th>
                <th className="py-3 px-4 font-semibold">Skills & Exp</th>
                <th className="py-3 px-4 font-semibold">Location / Mode</th>
                <th className="py-3 px-4 font-semibold">Budget / Openings</th>
                <th className="py-3 px-4 font-semibold">Vendors / Profiles</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((req) => {
                const subCount = db.Submissions.filter((s) => s.requirementId === req.id).length;
                const shareCount = db.RequirementShares.filter(
                  (s) => s.requirementId === req.id
                ).length;
                return (
                  <tr
                    key={req.id}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    onClick={() => setSelectedReq(req)}
                  >
                    <td className="py-3 px-4 font-bold text-indigo-600 whitespace-nowrap">
                      {req.id}
                      <div className="text-[10px] font-normal text-slate-400">
                        {req.dateReceived}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{req.jobTitle}</div>
                      <div className="text-slate-500">{req.clientName}</div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-700">{req.requiredExperience}</div>
                      <div className="text-slate-500 truncate">{req.mandatorySkills}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-800">{req.location || 'N/A'}</div>
                      <div className="text-slate-400">{req.workMode}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {req.clientBudget || req.billingRate || 'TBD'}
                      </div>
                      <div className="text-slate-500">{req.openings} Opening(s)</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-700">{shareCount} Vendors Shared</div>
                      <div
                        className={`font-medium ${
                          subCount === 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {subCount} Profiles Received
                      </div>
                    </td>
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={req.status}
                        onChange={(e) => handleStatusChange(req, e.target.value)}
                        className="px-2 py-1 text-xs rounded-lg border border-slate-200 bg-white font-medium"
                      >
                        {REQUIREMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedReq(req)}
                        className="px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md"
                      >
                        Open
                      </button>
                      <button
                        onClick={() => handleOpenEdit(req)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteItem('Requirements', req.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                        title="Delete requirement"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Briefcase className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No requirements found. Click "Upload JD / New Requirement" to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Requirement Detail Modal */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={selectedReq ? `${selectedReq.id} — ${selectedReq.jobTitle}` : ''}
        subtitle={
          selectedReq
            ? `${selectedReq.clientName} · ${selectedReq.location} (${selectedReq.workMode}) · Owner: ${selectedReq.owner}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {selectedReq && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Status</span>
                <div className="mt-1">
                  <StatusBadge status={selectedReq.status} />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Client Budget</span>
                <div className="font-semibold text-slate-900 mt-1">
                  {selectedReq.clientBudget || selectedReq.billingRate || 'TBD'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500">Experience / Notice</span>
                <div className="font-semibold text-slate-900 mt-1">
                  {selectedReq.requiredExperience} · {selectedReq.noticePeriod || 'Any'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500">JD Attachment</span>
                <div className="font-medium text-indigo-600 mt-1 truncate">
                  {selectedReq.jdFileUrl ? (
                    <a
                      href={selectedReq.jdFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      {selectedReq.jdFileName || 'Open JD'} <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    selectedReq.jdFileName || 'No file attached'
                  )}
                </div>
              </div>
            </div>

            {/* JD Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Skills & Requirements
                </h4>
                <p>
                  <span className="font-medium text-slate-600">Mandatory:</span>{' '}
                  {selectedReq.mandatorySkills}
                </p>
                <p>
                  <span className="font-medium text-slate-600">Preferred:</span>{' '}
                  {selectedReq.preferredSkills || '—'}
                </p>
                <p>
                  <span className="font-medium text-slate-600">Duration:</span>{' '}
                  {selectedReq.contractDuration || '—'} · Openings: {selectedReq.openings}
                </p>
                <p className="whitespace-pre-wrap text-slate-600 pt-1 border-t border-slate-100">
                  {selectedReq.responsibilities || 'No responsibilities entered.'}
                </p>
              </div>

              {/* AI Vendor Recommendations & Quick Share */}
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <h4 className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  AI Recommended Vendors & Bulk Share
                </h4>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {recommendVendorsForRequirement(
                    selectedReq,
                    db.Vendors,
                    db.Submissions
                  ).map((rec) => {
                    const checked = shareVendorIds.includes(rec.vendor.id);
                    const alreadyShared = db.RequirementShares.some(
                      (s) => s.requirementId === selectedReq.id && s.vendorId === rec.vendor.id
                    );
                    return (
                      <label
                        key={rec.vendor.id}
                        className="flex items-start gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setShareVendorIds((p) => [...p, rec.vendor.id]);
                            } else {
                              setShareVendorIds((p) => p.filter((x) => x !== rec.vendor.id));
                            }
                          }}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 truncate">
                              {rec.vendor.companyName}
                            </span>
                            <span className="text-[11px] font-semibold text-indigo-600">
                              {rec.score}% Fit
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {rec.reason} {alreadyShared ? '· (Already shared)' : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={shareExpectedDate}
                    onChange={(e) => setShareExpectedDate(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    title="Expected response date"
                  />
                  <input
                    type="text"
                    value={shareNotes}
                    onChange={(e) => setShareNotes(e.target.value)}
                    placeholder="Sharing remarks..."
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    onClick={handleShareWithVendors}
                    disabled={shareVendorIds.length === 0}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share ({shareVendorIds.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Matching Bench Resources */}
            <div className="p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
              <h4 className="font-semibold text-slate-900">
                Suggested Bench Matches for {selectedReq.id}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchBenchResourcesForRequirement(selectedReq, db.BenchResources)
                  .slice(0, 4)
                  .map(({ resource, score, matchedSkills }) => (
                    <div
                      key={resource.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800">{resource.candidateName}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {resource.vendorName} · {matchedSkills.join(', ') || resource.skills}
                        </div>
                      </div>
                      <MatchScoreBadge score={score} />
                    </div>
                  ))}
              </div>
            </div>

            {/* Linked Candidate Submissions & Vendor Sharing History */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-slate-900">
                    Candidate Submissions (
                    {db.Submissions.filter((s) => s.requirementId === selectedReq.id).length})
                  </h4>
                  <button
                    onClick={() => {
                      setSelectedReq(null);
                      navigateToEntity('candidates');
                    }}
                    className="text-indigo-600 hover:underline font-medium"
                  >
                    + Upload Candidate
                  </button>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {db.Submissions.filter((s) => s.requirementId === selectedReq.id).map((s) => (
                    <div
                      key={s.id}
                      onClick={() => navigateToEntity('candidates', 'Candidate', s.candidateId)}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-800">{s.candidateName}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.vendorName || s.sourceType} · Quote: {s.vendorQuote || 'N/A'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MatchScoreBadge score={s.aiMatchScore} />
                        <StatusBadge status={s.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h4 className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-600" />
                  Vendor-wise Sharing History (
                  {db.RequirementShares.filter((s) => s.requirementId === selectedReq.id).length})
                </h4>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {db.RequirementShares.filter((s) => s.requirementId === selectedReq.id).map(
                    (sh) => (
                      <div
                        key={sh.id}
                        className="p-2 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-800">{sh.vendorName}</div>
                          <div className="text-[11px] text-slate-500">
                            Shared: {sh.dateShared} · Due: {sh.expectedResponseDate} · Profiles:{' '}
                            {sh.profilesSharedCount}
                          </div>
                        </div>
                        <StatusBadge status={sh.status} />
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Communication Log */}
            <div className="border-t border-slate-200 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Requirement Activity & Communication History
              </h4>
              <CommunicationLogPanel
                entityType="Requirement"
                entityId={selectedReq.id}
                entityLabel={`${selectedReq.id} ${selectedReq.jobTitle}`}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Upload JD / Create or Edit Requirement Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit Requirement ${editingId}` : 'Upload JD & Create Requirement'}
        subtitle="Upload PDF, DOC, DOCX, or TXT JD to auto-extract requirement fields, then review and save."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveRequirement} className="space-y-4">
          {/* JD File Upload Dropzone */}
          <div className="p-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                AI JD Extraction (PDF, DOC, DOCX, TXT)
              </p>
              <p className="text-[11px] text-slate-600">
                {parsing
                  ? 'Extracting JD content...'
                  : form.jdFileName
                  ? `Attached: ${form.jdFileName}`
                  : 'Select a JD file to auto-fill client, role, skills, budget, and responsibilities.'}
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shrink-0">
              <FileUp className="w-4 h-4" />
              {parsing ? 'Parsing...' : 'Choose JD File'}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Client / Company *</label>
              <input
                type="text"
                required
                list="client-suggestions"
                value={form.clientName}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = db.Clients.find((c) => c.companyName === val);
                  setForm({
                    ...form,
                    clientName: val,
                    clientId: match?.id || '',
                  });
                }}
                placeholder="Select or type client name"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
              <datalist id="client-suggestions">
                {db.Clients.map((c) => (
                  <option key={c.id} value={c.companyName} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Job Title *</label>
              <input
                type="text"
                required
                value={form.jobTitle}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
                placeholder="e.g., Senior Java Spring Boot Developer"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Required Experience</label>
              <input
                type="text"
                value={form.requiredExperience}
                onChange={(e) => setForm({ ...form, requiredExperience: e.target.value })}
                placeholder="e.g., 5-8 Years"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Bengaluru / Pan India"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Work Mode</label>
              <select
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="Onsite">Onsite</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Mandatory Skills (comma-separated) *
              </label>
              <input
                type="text"
                required
                value={form.mandatorySkills}
                onChange={(e) => setForm({ ...form, mandatorySkills: e.target.value })}
                placeholder="Java, Spring Boot, Microservices, AWS"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Preferred Skills</label>
              <input
                type="text"
                value={form.preferredSkills}
                onChange={(e) => setForm({ ...form, preferredSkills: e.target.value })}
                placeholder="Kubernetes, Redis"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Client Budget / Rate</label>
              <input
                type="text"
                value={form.clientBudget}
                onChange={(e) =>
                  setForm({ ...form, clientBudget: e.target.value, billingRate: e.target.value })
                }
                placeholder="e.g., 2,00,000 / month"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">No. of Openings</label>
              <input
                type="number"
                min={1}
                value={form.openings}
                onChange={(e) => setForm({ ...form, openings: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Contract Duration</label>
              <input
                type="text"
                value={form.contractDuration}
                onChange={(e) => setForm({ ...form, contractDuration: e.target.value })}
                placeholder="12 Months"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Notice Period / Joining</label>
              <input
                type="text"
                value={form.noticePeriod}
                onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })}
                placeholder="Immediate to 15 Days"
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
                {REQUIREMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Date Received</label>
              <input
                type="date"
                value={form.dateReceived}
                onChange={(e) => setForm({ ...form, dateReceived: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-700 mb-1">Job Responsibilities</label>
              <textarea
                rows={3}
                value={form.responsibilities}
                onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">
                  Raw JD Text (Paste WhatsApp/Email JD & click Extract)
                </label>
                <button
                  type="button"
                  onClick={handleParseTextNow}
                  className="text-indigo-600 hover:underline font-semibold inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Auto-Extract from Text
                </button>
              </div>
              <textarea
                rows={3}
                value={form.jdRawText}
                onChange={(e) => setForm({ ...form, jdRawText: e.target.value })}
                placeholder="Paste raw JD text here if received on WhatsApp or Email..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
            >
              <Check className="w-4 h-4" />
              Save Requirement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
