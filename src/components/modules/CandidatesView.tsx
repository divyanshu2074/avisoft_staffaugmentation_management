import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileUp,
  History,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeJDMatch,
  detectDuplicateCandidates,
  parseResumeWithAI,
} from '../../services/aiEngine';
import { parseDocumentFile } from '../../services/fileParser';
import { exportRowsToExcel } from '../../services/excelService';
import {
  Candidate,
  SUBMISSION_PIPELINE,
  StatusHistoryEntry,
  Submission,
} from '../../types';
import {
  CommunicationLogPanel,
  MatchScoreBadge,
  Modal,
  StatusBadge,
} from '../common/UIPrimitives';

export const CandidatesView: React.FC = () => {
  const {
    db,
    config,
    currentUser,
    generateId,
    upsertItem,
    deleteItem,
    logActivity,
    uploadDocument,
    updateSubmissionStatus,
    notify,
    focusedEntity,
    clearFocusedEntity,
    navigateToEntity,
  } = useApp();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [linkExistingId, setLinkExistingId] = useState<string | null>(null);

  const [pendingResume, setPendingResume] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);

  const [form, setForm] = useState({
    requirementId: db.Requirements[0]?.id || '',
    sourceType: 'Vendor',
    vendorId: db.Vendors[0]?.id || '',
    name: '',
    email: '',
    phone: '',
    totalExperience: '',
    relevantExperience: '',
    skills: '',
    currentCompany: '',
    currentLocation: '',
    education: '',
    noticePeriod: '',
    linkedin: '',
    currentCtc: '',
    expectedCtc: '',
    vendorQuote: '',
    availabilityStatus: 'Active',
    expectedJoiningDate: '',
    remarks: '',
    resumeFileName: '',
    resumeRawText: '',
  });

  // Status Update Modal state
  const [statusModalSub, setStatusModalSub] = useState<Submission | null>(null);
  const [statusForm, setStatusForm] = useState({
    newStatus: 'Submitted to Client',
    remarks: '',
    feedback: '',
    rejectionReason: '',
    nextFollowUpDate: '',
  });

  // Quick add another submission for an existing candidate
  const [addSubModalOpen, setAddSubModalOpen] = useState(false);
  const [newSubForm, setNewSubForm] = useState({
    requirementId: '',
    sourceType: 'Vendor',
    vendorId: '',
    vendorQuote: '',
    remarks: '',
  });

  useEffect(() => {
    if (focusedEntity?.type === 'Candidate') {
      const found = db.Candidates.find((c) => c.id === focusedEntity.id);
      if (found) setSelectedCandidate(found);
      clearFocusedEntity();
    }
  }, [focusedEntity, db.Candidates, clearFocusedEntity]);

  useEffect(() => {
    if (selectedCandidate) {
      const fresh = db.Candidates.find((c) => c.id === selectedCandidate.id);
      if (fresh) setSelectedCandidate(fresh);
    }
  }, [db.Candidates, selectedCandidate]);

  const duplicates = useMemo(() => {
    if (!uploadOpen || linkExistingId) return [];
    if (!form.email && !form.phone && !form.name && !form.linkedin) return [];
    return detectDuplicateCandidates(
      {
        name: form.name,
        email: form.email,
        phone: form.phone,
        linkedin: form.linkedin,
      },
      db.Candidates,
      db.Submissions
    );
  }, [uploadOpen, linkExistingId, form.email, form.phone, form.name, form.linkedin, db.Candidates, db.Submissions]);

  const filteredCandidates = db.Candidates.filter((c) => {
    const subs = db.Submissions.filter((s) => s.candidateId === c.id);
    const matchesStage =
      stageFilter === 'All' || subs.some((s) => s.status === stageFilter);
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.skills.toLowerCase().includes(q) ||
      c.primaryVendorName.toLowerCase().includes(q) ||
      subs.some(
        (s) =>
          s.requirementId.toLowerCase().includes(q) ||
          s.clientName.toLowerCase().includes(q)
      );
    return matchesStage && matchesSearch;
  });

  const handleOpenUpload = () => {
    setLinkExistingId(null);
    setPendingResume(null);
    setForm({
      requirementId: db.Requirements.find((r) => ['Open', 'Active'].includes(r.status))?.id || db.Requirements[0]?.id || '',
      sourceType: 'Vendor',
      vendorId: db.Vendors[0]?.id || '',
      name: '',
      email: '',
      phone: '',
      totalExperience: '',
      relevantExperience: '',
      skills: '',
      currentCompany: '',
      currentLocation: '',
      education: '',
      noticePeriod: '',
      linkedin: '',
      currentCtc: '',
      expectedCtc: '',
      vendorQuote: '',
      availabilityStatus: 'Active',
      expectedJoiningDate: '',
      remarks: '',
      resumeFileName: '',
      resumeRawText: '',
    });
    setUploadOpen(true);
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const parsedFile = await parseDocumentFile(file);
      if (parsedFile.warning) notify('info', parsedFile.warning);
      setPendingResume({
        fileName: parsedFile.fileName,
        mimeType: parsedFile.mimeType,
        base64Data: parsedFile.base64Data,
      });

      const ai = await parseResumeWithAI(
        parsedFile.text,
        config.geminiApiKey,
        config.geminiModel
      );

      setForm((prev) => ({
        ...prev,
        name: ai.name || prev.name,
        email: ai.email || prev.email,
        phone: ai.phone || prev.phone,
        totalExperience: ai.totalExperience || prev.totalExperience,
        relevantExperience: ai.relevantExperience || prev.relevantExperience,
        skills: ai.skills || prev.skills,
        currentCompany: ai.currentCompany || prev.currentCompany,
        currentLocation: ai.currentLocation || prev.currentLocation,
        education: ai.education || prev.education,
        noticePeriod: ai.noticePeriod || prev.noticePeriod,
        linkedin: ai.linkedin || prev.linkedin,
        resumeFileName: parsedFile.fileName,
        resumeRawText: parsedFile.text,
      }));
      notify(
        'success',
        `Resume parsed (${ai.usedGemini ? 'Gemini AI' : 'Smart Parser'}). Check duplicate check & save.`
      );
    } catch (err) {
      notify('error', `Resume parse failed: ${(err as Error).message}`);
    } finally {
      setParsing(false);
    }
  };

  const handleSaveCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const req = db.Requirements.find((r) => r.id === form.requirementId);
    const vendor = db.Vendors.find((v) => v.id === form.vendorId);
    const vendorName =
      form.sourceType === 'Internal'
        ? 'Internal Sourcing'
        : form.sourceType === 'Direct'
        ? 'Direct Applicant'
        : vendor?.companyName || '';

    const candidateId = linkExistingId || generateId('CAN', db.Candidates);
    let resumeFileUrl = '';
    if (pendingResume) {
      resumeFileUrl = await uploadDocument({
        entityType: 'Candidate',
        entityId: candidateId,
        docType: 'Resume',
        fileName: pendingResume.fileName,
        mimeType: pendingResume.mimeType,
        base64Data: pendingResume.base64Data,
        subfolder: 'Resumes',
      });
    }

    let savedCandidate: Candidate;
    if (linkExistingId) {
      const existing = db.Candidates.find((c) => c.id === linkExistingId)!;
      savedCandidate = existing;
    } else {
      savedCandidate = {
        id: candidateId,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        totalExperience: form.totalExperience.trim(),
        relevantExperience: form.relevantExperience.trim(),
        skills: form.skills.trim(),
        currentCompany: form.currentCompany.trim(),
        currentLocation: form.currentLocation.trim(),
        education: form.education.trim(),
        noticePeriod: form.noticePeriod.trim(),
        linkedin: form.linkedin.trim(),
        currentCtc: form.currentCtc.trim(),
        expectedCtc: form.expectedCtc.trim(),
        availabilityStatus: form.availabilityStatus,
        expectedJoiningDate: form.expectedJoiningDate,
        resumeFileName: form.resumeFileName,
        resumeFileUrl,
        resumeRawText: form.resumeRawText,
        primarySourceType: form.sourceType,
        primaryVendorId: vendor?.id || '',
        primaryVendorName: vendorName,
        remarks: form.remarks.trim(),
        createdAt: now,
        updatedAt: now,
      };
      await upsertItem('Candidates', savedCandidate);
    }

    if (req) {
      const match = await computeJDMatch(
        req,
        savedCandidate.skills,
        savedCandidate.totalExperience,
        savedCandidate.resumeRawText,
        config.geminiApiKey,
        config.geminiModel
      );
      const subId = generateId('SUB', db.Submissions);
      const initialHistory: StatusHistoryEntry[] = [
        {
          status: 'Profile Received',
          timestamp: now,
          remarks: `Uploaded via ${vendorName || form.sourceType}${form.remarks ? ` — ${form.remarks}` : ''}`,
          updatedBy: currentUser?.name || 'BDA User',
        },
      ];
      const submission: Submission = {
        id: subId,
        candidateId: savedCandidate.id,
        candidateName: savedCandidate.name,
        requirementId: req.id,
        requirementTitle: req.jobTitle,
        clientId: req.clientId,
        clientName: req.clientName,
        sourceType: form.sourceType,
        vendorId: vendor?.id || '',
        vendorName,
        vendorQuote: form.vendorQuote.trim(),
        status: 'Profile Received',
        aiMatchScore: match.score,
        matchingSkills: match.matchingSkills.join(', '),
        missingSkills: match.missingSkills.join(', '),
        experienceGap: match.experienceGap,
        screeningNotes: match.summary,
        submittedToClientDate: '',
        rejectionReason: '',
        nextFollowUpDate: new Date().toISOString().slice(0, 10),
        owner: currentUser?.name || 'BDA User',
        statusHistoryJson: JSON.stringify(initialHistory),
        createdAt: now,
        updatedAt: now,
      };
      await upsertItem('Submissions', submission);

      // Update RequirementShare profiles count if matched
      const share = db.RequirementShares.find(
        (sh) => sh.requirementId === req.id && sh.vendorId === vendor?.id
      );
      if (share) {
        await upsertItem('RequirementShares', {
          ...share,
          responded: 'Yes',
          profilesSharedCount: (Number(share.profilesSharedCount) || 0) + 1,
          status: 'Profiles Received',
          updatedAt: now,
        });
      }

      await logActivity({
        entityType: 'Candidate',
        entityId: savedCandidate.id,
        entityLabel: `${savedCandidate.name} (${savedCandidate.id})`,
        channel: 'System',
        action: linkExistingId ? 'Duplicate Preserved & Linked New Submission' : 'Candidate Uploaded',
        details: `Linked to ${req.id} (${req.jobTitle}) from ${vendorName || form.sourceType} · AI Match ${match.score}%`,
      });
    }

    setUploadOpen(false);
    setSelectedCandidate(savedCandidate);
    notify('success', `${savedCandidate.name} (${savedCandidate.id}) saved & linked.`);
  };

  const handleOpenStatusModal = (sub: Submission) => {
    setStatusModalSub(sub);
    setStatusForm({
      newStatus: sub.status,
      remarks: '',
      feedback: '',
      rejectionReason: sub.rejectionReason || '',
      nextFollowUpDate: sub.nextFollowUpDate || '',
    });
  };

  const handleSaveStatusUpdate = async (e: React.FormEvent) => {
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
    notify('success', `Updated ${statusModalSub.candidateName} → ${statusForm.newStatus}`);
  };

  const handleCreateAdditionalSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    const req = db.Requirements.find((r) => r.id === newSubForm.requirementId);
    if (!req) return;
    const vendor = db.Vendors.find((v) => v.id === newSubForm.vendorId);
    const now = new Date().toISOString();

    const match = await computeJDMatch(
      req,
      selectedCandidate.skills,
      selectedCandidate.totalExperience,
      selectedCandidate.resumeRawText,
      config.geminiApiKey,
      config.geminiModel
    );

    const sub: Submission = {
      id: generateId('SUB', db.Submissions),
      candidateId: selectedCandidate.id,
      candidateName: selectedCandidate.name,
      requirementId: req.id,
      requirementTitle: req.jobTitle,
      clientId: req.clientId,
      clientName: req.clientName,
      sourceType: newSubForm.sourceType,
      vendorId: vendor?.id || '',
      vendorName: vendor?.companyName || newSubForm.sourceType,
      vendorQuote: newSubForm.vendorQuote,
      status: 'Profile Received',
      aiMatchScore: match.score,
      matchingSkills: match.matchingSkills.join(', '),
      missingSkills: match.missingSkills.join(', '),
      experienceGap: match.experienceGap,
      screeningNotes: match.summary,
      submittedToClientDate: '',
      rejectionReason: '',
      nextFollowUpDate: now.slice(0, 10),
      owner: currentUser?.name || 'BDA User',
      statusHistoryJson: JSON.stringify([
        {
          status: 'Profile Received',
          timestamp: now,
          remarks: newSubForm.remarks || `Linked existing candidate to ${req.id}`,
          updatedBy: currentUser?.name || 'BDA User',
        },
      ]),
      createdAt: now,
      updatedAt: now,
    };

    await upsertItem('Submissions', sub);
    setAddSubModalOpen(false);
    notify('success', `Linked ${selectedCandidate.name} to ${req.id} (${match.score}% match)`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Candidate Management</h2>
          <p className="text-xs text-slate-500">
            Upload resumes, parse with AI, detect duplicates across vendors, screen against JDs, and track multi-requirement submissions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportRowsToExcel(
                filteredCandidates as unknown as Record<string, unknown>[],
                'Avisoft_Candidates.xlsx',
                'Candidates'
              )
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            Export Excel
          </button>
          <button
            onClick={handleOpenUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            Upload Candidate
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
            placeholder="Search candidate by name, CAN-ID, phone, email, skills, vendor, REQ-ID..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Pipeline Stages</option>
          {SUBMISSION_PIPELINE.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Candidates Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr className="text-left">
                <th className="py-3 px-4 font-semibold">Candidate ID</th>
                <th className="py-3 px-4 font-semibold">Name & Contact</th>
                <th className="py-3 px-4 font-semibold">Skills & Experience</th>
                <th className="py-3 px-4 font-semibold">Primary Source</th>
                <th className="py-3 px-4 font-semibold">Active Submissions</th>
                <th className="py-3 px-4 font-semibold">CTC / Notice</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCandidates.map((cand) => {
                const subs = db.Submissions.filter((s) => s.candidateId === cand.id);
                return (
                  <tr
                    key={cand.id}
                    onClick={() => setSelectedCandidate(cand)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-indigo-600 whitespace-nowrap">
                      {cand.id}
                      <div className="text-[10px] font-normal text-slate-400">
                        {cand.availabilityStatus}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{cand.name}</div>
                      <div className="text-slate-500">
                        {cand.phone} · {cand.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-800">
                        {cand.totalExperience} · {cand.currentLocation}
                      </div>
                      <div className="text-slate-500 truncate">{cand.skills}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {cand.primaryVendorName || cand.primarySourceType}
                      </div>
                      <div className="text-slate-400">{cand.primarySourceType}</div>
                    </td>
                    <td className="py-3 px-4">
                      {subs.length === 0 ? (
                        <span className="text-slate-400">Not linked</span>
                      ) : (
                        <div className="space-y-1">
                          {subs.slice(0, 2).map((s) => (
                            <div key={s.id} className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-700">
                                {s.requirementId}
                              </span>
                              <MatchScoreBadge score={s.aiMatchScore} />
                              <StatusBadge status={s.status} />
                            </div>
                          ))}
                          {subs.length > 2 && (
                            <span className="text-[10px] text-indigo-600">
                              +{subs.length - 2} more submissions
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-800">
                        {cand.expectedCtc || cand.currentCtc || '—'}
                      </div>
                      <div className="text-slate-400">NP: {cand.noticePeriod || '—'}</div>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedCandidate(cand)}
                        className="px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md"
                      >
                        360° View
                      </button>
                      <button
                        onClick={() => deleteItem('Candidates', cand.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                        title="Delete candidate"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredCandidates.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <UserCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No candidates match your filter. Click "Upload Candidate" to add one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate 360° Profile & Multi-Submission Drawer Modal */}
      <Modal
        open={Boolean(selectedCandidate)}
        onClose={() => setSelectedCandidate(null)}
        title={selectedCandidate ? `${selectedCandidate.id} — ${selectedCandidate.name}` : ''}
        subtitle={
          selectedCandidate
            ? `${selectedCandidate.totalExperience} · ${selectedCandidate.currentLocation} · Notice: ${selectedCandidate.noticePeriod || 'N/A'} · Source: ${selectedCandidate.primaryVendorName || selectedCandidate.primarySourceType}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {selectedCandidate && (
          <div className="space-y-6">
            {/* Profile Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Contact & Links</span>
                <p>Email: {selectedCandidate.email || '—'}</p>
                <p>Phone: {selectedCandidate.phone || '—'}</p>
                {selectedCandidate.linkedin && (
                  <a
                    href={selectedCandidate.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    LinkedIn Profile <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Compensation & Availability</span>
                <p>Current CTC: {selectedCandidate.currentCtc || '—'}</p>
                <p>Expected CTC: {selectedCandidate.expectedCtc || '—'}</p>
                <p>
                  Availability: {selectedCandidate.availabilityStatus} (Join:{' '}
                  {selectedCandidate.expectedJoiningDate || 'TBD'})
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-semibold text-slate-700">Skills & Resume</span>
                <p className="text-slate-600">{selectedCandidate.skills}</p>
                {selectedCandidate.resumeFileUrl ? (
                  <a
                    href={selectedCandidate.resumeFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    {selectedCandidate.resumeFileName || 'Download Resume'}{' '}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <p className="text-slate-400">{selectedCandidate.resumeFileName || 'No file'}</p>
                )}
              </div>
            </div>

            {/* Submissions Across Requirements */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Requirement Submissions & Pipeline Statuses
                </h4>
                <button
                  onClick={() => {
                    setNewSubForm({
                      requirementId: db.Requirements[0]?.id || '',
                      sourceType: selectedCandidate.primarySourceType || 'Vendor',
                      vendorId: selectedCandidate.primaryVendorId || '',
                      vendorQuote: '',
                      remarks: '',
                    });
                    setAddSubModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Submit to Another Requirement
                </button>
              </div>

              {db.Submissions.filter((s) => s.candidateId === selectedCandidate.id).map((sub) => {
                let history: StatusHistoryEntry[] = [];
                try {
                  history = JSON.parse(sub.statusHistoryJson || '[]');
                } catch {
                  history = [];
                }
                return (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            onClick={() =>
                              navigateToEntity('requirements', 'Requirement', sub.requirementId)
                            }
                            className="font-bold text-indigo-600 cursor-pointer hover:underline"
                          >
                            {sub.requirementId}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {sub.requirementTitle}
                          </span>
                          <span className="text-slate-500">({sub.clientName})</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Source: {sub.vendorName || sub.sourceType} · Vendor Quote:{' '}
                          {sub.vendorQuote || 'N/A'} · Submitted:{' '}
                          {sub.submittedToClientDate || 'Not yet'} · Next Follow-up:{' '}
                          {sub.nextFollowUpDate || 'None'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <MatchScoreBadge score={sub.aiMatchScore} />
                        <StatusBadge status={sub.status} />
                        <button
                          onClick={() => handleOpenStatusModal(sub)}
                          className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800"
                        >
                          Update Status
                        </button>
                      </div>
                    </div>

                    {/* AI Match Breakdown */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <div>
                        <span className="font-semibold text-emerald-700">Matching Skills:</span>{' '}
                        {sub.matchingSkills || '—'}
                      </div>
                      <div>
                        <span className="font-semibold text-rose-700">Missing Skills:</span>{' '}
                        {sub.missingSkills || 'None'}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-700">Experience Check:</span>{' '}
                        {sub.experienceGap}
                      </div>
                    </div>

                    {/* Immutable Timeline */}
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-600 flex items-center gap-1">
                        <History className="w-3.5 h-3.5" /> Status Timeline ({history.length})
                      </p>
                      <div className="border-l-2 border-indigo-200 pl-3 space-y-2">
                        {history.map((h, idx) => (
                          <div key={idx} className="text-[11px]">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800">{h.status}</span>
                              <span className="text-slate-400">
                                {new Date(h.timestamp).toLocaleString()} · {h.updatedBy}
                              </span>
                            </div>
                            {h.remarks && <p className="text-slate-600">{h.remarks}</p>}
                            {h.feedback && (
                              <p className="text-indigo-700">Feedback: {h.feedback}</p>
                            )}
                            {h.rejectionReason && (
                              <p className="text-rose-700">Rejection: {h.rejectionReason}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Communication Log */}
            <div className="border-t border-slate-200 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Candidate Communication & Call Notes
              </h4>
              <CommunicationLogPanel
                entityType="Candidate"
                entityId={selectedCandidate.id}
                entityLabel={`${selectedCandidate.name} (${selectedCandidate.id})`}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Upload Candidate Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Candidate Profile"
        subtitle="Select Requirement & Source, upload Resume (PDF/DOC/DOCX/TXT) for AI extraction & duplicate check."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSaveCandidate} className="space-y-4">
          {/* Requirement + Source Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Requirement ID *
              </label>
              <select
                required
                value={form.requirementId}
                onChange={(e) => setForm({ ...form, requirementId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Select Requirement --</option>
                {db.Requirements.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.jobTitle} ({r.clientName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Source Type</label>
              <select
                value={form.sourceType}
                onChange={(e) => setForm({ ...form, sourceType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Vendor">Vendor</option>
                <option value="Freelancer">Freelancer</option>
                <option value="Internal">Internal Team</option>
                <option value="Direct">Direct / Portal</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Vendor / Freelancer
              </label>
              <select
                value={form.vendorId}
                disabled={form.sourceType === 'Internal' || form.sourceType === 'Direct'}
                onChange={(e) => setForm({ ...form, vendorId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                <option value="">-- Select Vendor --</option>
                {db.Vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.companyName} ({v.vendorType})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Resume File Upload */}
          <div className="p-4 rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                AI Resume Parsing (PDF, DOC, DOCX, TXT)
              </p>
              <p className="text-[11px] text-slate-600">
                {parsing
                  ? 'Reading resume...'
                  : form.resumeFileName
                  ? `Parsed: ${form.resumeFileName}`
                  : 'Auto-extracts name, email, phone, experience, skills, location, education & LinkedIn.'}
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shrink-0">
              <FileUp className="w-4 h-4" />
              {parsing ? 'Parsing...' : 'Choose Resume'}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleResumeUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Duplicate Detection Alert */}
          {duplicates.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Duplicate Candidate Detected — Existing Record Preserved!
              </div>
              {duplicates.map((dup) => (
                <div
                  key={dup.candidate.id}
                  className="p-2.5 rounded-lg bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {dup.candidate.id} — {dup.candidate.name} ({dup.confidence} match:{' '}
                      {dup.reason})
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Original Source: {dup.candidate.primaryVendorName || dup.candidate.primarySourceType} ·
                      Prior Submissions:{' '}
                      {dup.priorSubmissions.map((s) => `${s.requirementId} (${s.status})`).join(', ') ||
                        'None'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLinkExistingId(dup.candidate.id)}
                    className="px-3 py-1.5 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 shrink-0"
                  >
                    Use Existing & Add New Submission
                  </button>
                </div>
              ))}
            </div>
          )}

          {linkExistingId && (
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs flex items-center justify-between">
              <span className="font-medium text-indigo-900">
                Linking new submission to existing candidate <strong>{linkExistingId}</strong> (preserving original record & history).
              </span>
              <button
                type="button"
                onClick={() => setLinkExistingId(null)}
                className="text-indigo-700 underline"
              >
                Cancel Link
              </button>
            </div>
          )}

          {/* Extracted & Manual Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Candidate Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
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
              <label className="block font-medium text-slate-700 mb-1">Total Experience</label>
              <input
                type="text"
                value={form.totalExperience}
                onChange={(e) => setForm({ ...form, totalExperience: e.target.value })}
                placeholder="e.g., 6 Years"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Relevant Experience</label>
              <input
                type="text"
                value={form.relevantExperience}
                onChange={(e) => setForm({ ...form, relevantExperience: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Current Location</label>
              <input
                type="text"
                value={form.currentLocation}
                onChange={(e) => setForm({ ...form, currentLocation: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Technical Skills (comma-separated) *
              </label>
              <input
                type="text"
                required
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Current Company</label>
              <input
                type="text"
                value={form.currentCompany}
                onChange={(e) => setForm({ ...form, currentCompany: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Current CTC</label>
              <input
                type="text"
                value={form.currentCtc}
                onChange={(e) => setForm({ ...form, currentCtc: e.target.value })}
                placeholder="e.g., 18 LPA"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Expected CTC</label>
              <input
                type="text"
                value={form.expectedCtc}
                onChange={(e) => setForm({ ...form, expectedCtc: e.target.value })}
                placeholder="e.g., 22 LPA"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Vendor Quote / Rate</label>
              <input
                type="text"
                value={form.vendorQuote}
                onChange={(e) => setForm({ ...form, vendorQuote: e.target.value })}
                placeholder="e.g., 145000 / mo"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Notice Period</label>
              <input
                type="text"
                value={form.noticePeriod}
                onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })}
                placeholder="Immediate / 15 Days"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Availability / Bench</label>
              <select
                value={form.availabilityStatus}
                onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Active">Active</option>
                <option value="Bench">Vendor Bench</option>
                <option value="Immediate">Immediate Joiner</option>
                <option value="Serving Notice">Serving Notice</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Expected Joining</label>
              <input
                type="date"
                value={form.expectedJoiningDate}
                onChange={(e) => setForm({ ...form, expectedJoiningDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Education</label>
              <input
                type="text"
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={form.linkedin}
                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-700 mb-1">Remarks</label>
              <input
                type="text"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
            >
              <Check className="w-4 h-4" />
              Save & Compute AI JD Match
            </button>
          </div>
        </form>
      </Modal>

      {/* 17-Stage Submission Status Update Modal */}
      <Modal
        open={Boolean(statusModalSub)}
        onClose={() => setStatusModalSub(null)}
        title={
          statusModalSub
            ? `Update Status: ${statusModalSub.candidateName} (${statusModalSub.requirementId})`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveStatusUpdate} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Pipeline Stage</label>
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
              placeholder="Summary of update..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Client / Interview Feedback</label>
            <input
              type="text"
              value={statusForm.feedback}
              onChange={(e) => setStatusForm({ ...statusForm, feedback: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Rejection / Drop Reason (if any)</label>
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
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700"
            >
              Save Status History
            </button>
          </div>
        </form>
      </Modal>

      {/* Link Existing Candidate to Another Requirement Modal */}
      <Modal
        open={addSubModalOpen}
        onClose={() => setAddSubModalOpen(false)}
        title={`Submit ${selectedCandidate?.name || ''} to Another Requirement`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateAdditionalSubmission} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Requirement *</label>
            <select
              required
              value={newSubForm.requirementId}
              onChange={(e) => setNewSubForm({ ...newSubForm, requirementId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Select Requirement --</option>
              {db.Requirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.jobTitle} ({r.clientName})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Source Type</label>
              <select
                value={newSubForm.sourceType}
                onChange={(e) => setNewSubForm({ ...newSubForm, sourceType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Vendor">Vendor</option>
                <option value="Freelancer">Freelancer</option>
                <option value="Internal">Internal</option>
                <option value="Direct">Direct</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Vendor</label>
              <select
                value={newSubForm.vendorId}
                onChange={(e) => setNewSubForm({ ...newSubForm, vendorId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Optional --</option>
                {db.Vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.companyName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Vendor Quote</label>
            <input
              type="text"
              value={newSubForm.vendorQuote}
              onChange={(e) => setNewSubForm({ ...newSubForm, vendorQuote: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={newSubForm.remarks}
              onChange={(e) => setNewSubForm({ ...newSubForm, remarks: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddSubModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg"
            >
              Create Submission
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
