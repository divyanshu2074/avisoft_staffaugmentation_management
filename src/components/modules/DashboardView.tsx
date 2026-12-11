import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  FileUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MatchScoreBadge, StatCard, StatusBadge } from '../common/UIPrimitives';

export const DashboardView: React.FC = () => {
  const { db, navigateToEntity, setActiveSection } = useApp();
  const today = new Date().toISOString().slice(0, 10);

  const activeReqs = db.Requirements.filter((r) =>
    ['Open', 'Active', 'Partially Fulfilled'].includes(r.status)
  );
  const onHoldReqs = db.Requirements.filter((r) => r.status === 'On Hold');
  const closedReqs = db.Requirements.filter((r) =>
    ['Closed', 'Cancelled'].includes(r.status)
  );
  const reqsWithoutProfiles = activeReqs.filter(
    (r) => !db.Submissions.some((s) => s.requirementId === r.id)
  );

  const submittedCount = db.Submissions.filter((s) =>
    !['Profile Received', 'Screening Pending', 'Rejected Internally'].includes(s.status)
  ).length;
  const shortlistedCount = db.Submissions.filter((s) =>
    ['Client Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
  ).length;
  const selectedJoinedCount = db.Submissions.filter((s) =>
    ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
  ).length;

  const pendingFeedbackSubs = db.Submissions.filter((s) =>
    ['Submitted to Client', 'Feedback Pending', 'Interview Completed'].includes(s.status)
  );

  const todaysInterviews = db.Interviews.filter(
    (i) => i.scheduledAt.startsWith(today) && i.status === 'Scheduled'
  );
  const upcomingInterviews = db.Interviews.filter(
    (i) => i.status === 'Scheduled' || i.status === 'Rescheduled'
  );

  const overdueVendorShares = db.RequirementShares.filter(
    (s) => s.responded !== 'Yes' && s.expectedResponseDate && s.expectedResponseDate < today
  );

  const dueFollowUps = db.FollowUps.filter(
    (f) => f.status === 'Pending' && (!f.dueDate || f.dueDate <= today)
  );

  const totalSpread = db.Commercials.reduce(
    (acc, c) => acc + (Number(c.grossSpread) || 0),
    0
  );
  const avgSpreadPct =
    db.Commercials.length > 0
      ? (
          db.Commercials.reduce((acc, c) => acc + (Number(c.grossSpreadPct) || 0), 0) /
          db.Commercials.length
        ).toFixed(1)
      : '0';

  const pipelineStages = [
    { label: 'Received', count: db.Submissions.length, color: 'bg-slate-600' },
    { label: 'Submitted', count: submittedCount, color: 'bg-indigo-600' },
    { label: 'Shortlisted', count: shortlistedCount, color: 'bg-sky-600' },
    {
      label: 'Interviewing',
      count: db.Submissions.filter((s) =>
        ['Interview Scheduled', 'Interview Completed', 'Feedback Pending'].includes(s.status)
      ).length,
      color: 'bg-amber-500',
    },
    { label: 'Selected / Joined', count: selectedJoinedCount, color: 'bg-emerald-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">BDA Operations Command Center</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily overview of open requirements, candidate pipeline, interviews, vendors & commercial margins
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveSection('requirements')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-xs"
          >
            <FileUp className="w-4 h-4" />
            Upload New JD
          </button>
          <button
            onClick={() => setActiveSection('candidates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            Upload Candidate
          </button>
          <button
            onClick={() => setActiveSection('followups')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
          >
            <Clock className="w-4 h-4 text-amber-600" />
            Action Queue ({dueFollowUps.length + overdueVendorShares.length})
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Requirements"
          value={activeReqs.length}
          subtext={`${onHoldReqs.length} On Hold · ${closedReqs.length} Closed · ${reqsWithoutProfiles.length} Need Profiles`}
          icon={<Briefcase className="w-5 h-5" />}
          accent="indigo"
          onClick={() => setActiveSection('requirements')}
        />
        <StatCard
          label="Candidate Submissions"
          value={db.Submissions.length}
          subtext={`${db.Candidates.length} Unique Profiles · ${selectedJoinedCount} Selected/Joined`}
          icon={<UserCheck className="w-5 h-5" />}
          accent="emerald"
          onClick={() => setActiveSection('candidates')}
        />
        <StatCard
          label="Interviews & Feedback"
          value={upcomingInterviews.length}
          subtext={`${todaysInterviews.length} Today · ${pendingFeedbackSubs.length} Feedback Pending`}
          icon={<CalendarClock className="w-5 h-5" />}
          accent="amber"
          onClick={() => setActiveSection('interviews')}
        />
        <StatCard
          label="Monthly Gross Spread"
          value={`₹${totalSpread.toLocaleString('en-IN')}`}
          subtext={`Avg Margin ${avgSpreadPct}% across ${db.Commercials.length} deals`}
          icon={<DollarSign className="w-5 h-5" />}
          accent="emerald"
          onClick={() => setActiveSection('commercials')}
        />
      </div>

      {/* Pipeline Funnel + Today's Action Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline Funnel */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recruitment Funnel</h3>
              <p className="text-xs text-slate-500">Live conversion across all active submissions</p>
            </div>
            <button
              onClick={() => setActiveSection('reports')}
              className="text-xs font-medium text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              Full Analytics <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {pipelineStages.map((stage) => {
              const pct =
                db.Submissions.length > 0
                  ? Math.round((stage.count / db.Submissions.length) * 100)
                  : 0;
              return (
                <div key={stage.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-700">{stage.label}</span>
                    <span className="text-slate-900 font-semibold">
                      {stage.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${stage.color}`}
                      style={{ width: `${Math.max(pct, stage.count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Requirements Quick Table */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Requirements Snapshot
              </h4>
              <button
                onClick={() => setActiveSection('requirements')}
                className="text-xs text-indigo-600 hover:underline"
              >
                View All
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="py-2 pr-2">ID</th>
                    <th className="py-2 pr-2">Role & Client</th>
                    <th className="py-2 pr-2">Profiles</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReqs.slice(0, 5).map((req) => {
                    const subCount = db.Submissions.filter(
                      (s) => s.requirementId === req.id
                    ).length;
                    return (
                      <tr
                        key={req.id}
                        onClick={() => navigateToEntity('requirements', 'Requirement', req.id)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-2 pr-2 font-semibold text-indigo-600">{req.id}</td>
                        <td className="py-2 pr-2">
                          <div className="font-medium text-slate-900">{req.jobTitle}</div>
                          <div className="text-slate-500">{req.clientName}</div>
                        </td>
                        <td className="py-2 pr-2">
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              subCount === 0
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {subCount} {subCount === 0 ? 'Needs Profiles' : 'Profiles'}
                          </span>
                        </td>
                        <td className="py-2">
                          <StatusBadge status={req.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Today's Alerts & Reminders */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Alerts & Follow-ups</h3>
            <button
              onClick={() => setActiveSection('followups')}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Open All
            </button>
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {todaysInterviews.map((intv) => (
              <div
                key={intv.id}
                onClick={() => setActiveSection('interviews')}
                className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 cursor-pointer hover:bg-indigo-100/70"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
                  <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
                  Interview Today: {intv.candidateName}
                </div>
                <p className="text-xs text-indigo-700 mt-0.5">
                  {intv.roundName} · {intv.clientName} ({intv.scheduledAt.replace('T', ' ')})
                </p>
              </div>
            ))}

            {reqsWithoutProfiles.map((r) => (
              <div
                key={r.id}
                onClick={() => navigateToEntity('requirements', 'Requirement', r.id)}
                className="p-3 rounded-lg bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100/70"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  No Profiles Yet: {r.id}
                </div>
                <p className="text-xs text-amber-700 mt-0.5">
                  {r.jobTitle} ({r.clientName}) — share with recommended vendors.
                </p>
              </div>
            ))}

            {overdueVendorShares.map((sh) => (
              <div
                key={sh.id}
                onClick={() => setActiveSection('sharing')}
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 cursor-pointer hover:bg-rose-100/70"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-900">
                  <Users className="w-3.5 h-3.5 text-rose-600" />
                  Vendor Overdue: {sh.vendorName}
                </div>
                <p className="text-xs text-rose-700 mt-0.5">
                  {sh.requirementId} · Expected response {sh.expectedResponseDate}
                </p>
              </div>
            ))}

            {pendingFeedbackSubs.map((s) => (
              <div
                key={s.id}
                onClick={() => navigateToEntity('candidates', 'Candidate', s.candidateId)}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                  <span>Feedback Pending: {s.candidateName}</span>
                  <MatchScoreBadge score={s.aiMatchScore} />
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {s.requirementId} · {s.clientName} ({s.status})
                </p>
              </div>
            ))}

            {dueFollowUps.map((f) => (
              <div
                key={f.id}
                onClick={() => setActiveSection('followups')}
                className="p-3 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span>{f.title}</span>
                  <StatusBadge status={f.priority} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {f.entityLabel} · Due {f.dueDate}
                </p>
              </div>
            ))}

            {todaysInterviews.length === 0 &&
              reqsWithoutProfiles.length === 0 &&
              overdueVendorShares.length === 0 &&
              pendingFeedbackSubs.length === 0 &&
              dueFollowUps.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400 mb-2" />
                  All caught up! No urgent alerts right now.
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
};
