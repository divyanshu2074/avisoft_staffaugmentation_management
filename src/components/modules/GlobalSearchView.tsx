import React, { useMemo } from 'react';
import {
  Briefcase,
  Building2,
  DollarSign,
  History,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusHistoryEntry } from '../../types';
import { MatchScoreBadge, StatusBadge } from '../common/UIPrimitives';

export const GlobalSearchView: React.FC = () => {
  const { db, globalSearchQuery, setGlobalSearchQuery, navigateToEntity } = useApp();
  const q = globalSearchQuery.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return {
        candidates: db.Candidates.slice(0, 5),
        requirements: db.Requirements.slice(0, 5),
        vendors: db.Vendors.slice(0, 5),
        clients: db.Clients.slice(0, 5),
      };
    }

    const candidates = db.Candidates.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.skills.toLowerCase().includes(q) ||
        c.currentCompany.toLowerCase().includes(q) ||
        c.primaryVendorName.toLowerCase().includes(q)
    );

    const requirements = db.Requirements.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.jobTitle.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.mandatorySkills.toLowerCase().includes(q) ||
        r.preferredSkills.toLowerCase().includes(q) ||
        r.clientBudget.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
    );

    const vendors = db.Vendors.filter(
      (v) =>
        v.id.toLowerCase().includes(q) ||
        v.companyName.toLowerCase().includes(q) ||
        v.contactPerson.toLowerCase().includes(q) ||
        v.technicalExpertise.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q)
    );

    const clients = db.Clients.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q)
    );

    return { candidates, requirements, vendors, clients };
  }, [q, db]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Global Search & 360° Complete History
          </h2>
          <p className="text-xs text-slate-500">
            Search instantly by Candidate name, phone, email, CAN-ID, REQ-ID, Vendor, Client, skills, or budget to see full history in seconds.
          </p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            placeholder="Try: Arjun, 98220, REQ-001, FinEdge, ApexTech, Java, BigQuery, 220000..."
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Candidate 360 Complete History Cards */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-emerald-600" />
          Candidates ({results.candidates.length})
        </h3>
        {results.candidates.map((cand) => {
          const subs = db.Submissions.filter((s) => s.candidateId === cand.id);
          const intvs = db.Interviews.filter((i) => i.candidateId === cand.id);
          const coms = db.Commercials.filter((c) => c.candidateId === cand.id);
          const logs = db.ActivityLogs.filter((l) => l.entityId === cand.id);

          return (
            <div
              key={cand.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3 text-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-indigo-600">{cand.id}</span>
                    <span className="text-sm font-bold text-slate-900">{cand.name}</span>
                    <StatusBadge status={cand.availabilityStatus} />
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {cand.phone} · {cand.email} · {cand.totalExperience} · {cand.currentLocation}
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    <strong>Original Source:</strong> {cand.primaryVendorName || cand.primarySourceType} ·{' '}
                    <strong>Skills:</strong> {cand.skills}
                  </p>
                </div>
                <button
                  onClick={() => navigateToEntity('candidates', 'Candidate', cand.id)}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 self-start"
                >
                  Open Candidate Record
                </button>
              </div>

              {/* Linked Submissions + Commercials + Interviews */}
              {subs.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                  {subs.map((sub) => {
                    const com = coms.find((c) => c.submissionId === sub.id);
                    const subIntvs = intvs.filter((i) => i.submissionId === sub.id);
                    let hist: StatusHistoryEntry[] = [];
                    try {
                      hist = JSON.parse(sub.statusHistoryJson || '[]');
                    } catch {
                      hist = [];
                    }
                    return (
                      <div
                        key={sub.id}
                        className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {sub.requirementId} — {sub.requirementTitle}
                          </span>
                          <StatusBadge status={sub.status} />
                        </div>
                        <div className="text-slate-600">
                          Client: <strong>{sub.clientName}</strong> · Vendor:{' '}
                          {sub.vendorName || sub.sourceType}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <MatchScoreBadge score={sub.aiMatchScore} />
                          <span className="text-slate-500">
                            Submitted: {sub.submittedToClientDate || 'Pending'}
                          </span>
                          {sub.vendorQuote && (
                            <span className="text-slate-600">Quote: {sub.vendorQuote}</span>
                          )}
                        </div>
                        {com && (
                          <div className="text-emerald-700 font-medium flex items-center gap-1">
                            <DollarSign className="w-3.5 h-3.5" />
                            Client: {com.finalClientRate || com.clientBillingRate} · Vendor:{' '}
                            {com.finalVendorRate || com.negotiatedVendorRate} · Spread:{' '}
                            {com.grossSpread} ({com.grossSpreadPct}%)
                          </div>
                        )}
                        {subIntvs.length > 0 && (
                          <div className="text-indigo-700">
                            Interviews: {subIntvs.map((i) => `${i.roundName} (${i.status})`).join(', ')}
                          </div>
                        )}
                        {hist.length > 0 && (
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <History className="w-3 h-3" />
                            Latest: {hist[hist.length - 1].status} — {hist[hist.length - 1].remarks}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {logs.length > 0 && (
                <div className="text-[11px] text-slate-500 pt-1">
                  Recent Note: [{logs[0].channel}] {logs[0].details}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Requirements, Vendors, Clients */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-indigo-600" />
            Requirements ({results.requirements.length})
          </h3>
          {results.requirements.map((r) => (
            <div
              key={r.id}
              onClick={() => navigateToEntity('requirements', 'Requirement', r.id)}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-indigo-50/50 cursor-pointer"
            >
              <div className="flex justify-between">
                <span className="font-bold text-indigo-600">{r.id}</span>
                <StatusBadge status={r.status} />
              </div>
              <div className="font-semibold text-slate-800 mt-0.5">{r.jobTitle}</div>
              <div className="text-slate-500">
                {r.clientName} · {r.clientBudget}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-600" />
            Vendors & Freelancers ({results.vendors.length})
          </h3>
          {results.vendors.map((v) => (
            <div
              key={v.id}
              onClick={() => navigateToEntity('vendors', 'Vendor', v.id)}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-emerald-50/50 cursor-pointer"
            >
              <div className="font-semibold text-slate-900">{v.companyName}</div>
              <div className="text-slate-500">
                {v.contactPerson} · {v.phone}
              </div>
              <div className="text-slate-600 truncate mt-0.5">{v.technicalExpertise}</div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-amber-600" />
            Clients ({results.clients.length})
          </h3>
          {results.clients.map((c) => (
            <div
              key={c.id}
              onClick={() => navigateToEntity('clients', 'Client', c.id)}
              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-amber-50/50 cursor-pointer"
            >
              <div className="font-semibold text-slate-900">{c.companyName}</div>
              <div className="text-slate-500">
                {c.contactPerson} · {c.industry}
              </div>
              <div className="text-slate-600 mt-0.5">{c.paymentTerms}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
