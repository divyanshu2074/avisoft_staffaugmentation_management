import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  MessageSquarePlus,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ActivityLog } from '../../types';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    s.includes('selected') ||
    s.includes('joined') ||
    s.includes('accepted') ||
    s.includes('cleared') ||
    s.includes('finalized') ||
    s.includes('active') ||
    s.includes('signed') ||
    s.includes('available') ||
    s.includes('completed')
  ) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (
    s.includes('interview') ||
    s.includes('shortlisted') ||
    s.includes('submitted') ||
    s.includes('offer') ||
    s.includes('open') ||
    s.includes('negotiating')
  ) {
    cls = 'bg-indigo-50 text-indigo-700 border-indigo-200';
  } else if (
    s.includes('pending') ||
    s.includes('hold') ||
    s.includes('partially') ||
    s.includes('serving') ||
    s.includes('high')
  ) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (
    s.includes('rejected') ||
    s.includes('declined') ||
    s.includes('dropped') ||
    s.includes('cancelled') ||
    s.includes('no response') ||
    s.includes('overdue')
  ) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {status || 'N/A'}
    </span>
  );
};

export const MatchScoreBadge: React.FC<{ score: number }> = ({ score }) => {
  const num = Number(score) || 0;
  const cls =
    num >= 80
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : num >= 60
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${cls}`}
    >
      {num}% Match
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate';
  onClick?: () => void;
}> = ({ label, value, subtext, icon, accent = 'indigo', onClick }) => {
  const accentMap = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-600',
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-slate-200 p-4 shadow-xs transition-all ${
        onClick ? 'cursor-pointer hover:border-indigo-300 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            {label}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
          {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${accentMap[accent]}`}>{icon}</div>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-3xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-3 sm:p-4 overflow-y-auto">
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${maxWidth} max-h-[92vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl shadow-lg border text-sm ${
            t.type === 'success'
              ? 'bg-emerald-950 text-emerald-50 border-emerald-800'
              : t.type === 'error'
              ? 'bg-rose-950 text-rose-50 border-rose-800'
              : 'bg-slate-900 text-slate-50 border-slate-700'
          }`}
        >
          {t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            onClick={() => dismissToast(t.id)}
            className="text-white/60 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const CommunicationLogPanel: React.FC<{
  entityType: string;
  entityId: string;
  entityLabel: string;
}> = ({ entityType, entityId, entityLabel }) => {
  const { db, logActivity, notify } = useApp();
  const [channel, setChannel] = useState<ActivityLog['channel']>('Call');
  const [details, setDetails] = useState('');

  const logs = db.ActivityLogs.filter(
    (l) => l.entityId === entityId || (l.entityType === entityType && l.entityId === entityId)
  ).sort((a, b) => (b.timestamp > a.timestamp ? 1 : -1));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) return;
    await logActivity({
      entityType,
      entityId,
      entityLabel,
      channel,
      action: `${channel} Note`,
      details: details.trim(),
    });
    setDetails('');
    notify('success', 'Communication note saved to history.');
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value as ActivityLog['channel'])}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="Call">Call</option>
          <option value="WhatsApp">WhatsApp</option>
          <option value="Email">Email</option>
          <option value="Meeting">Meeting</option>
          <option value="Note">Internal Note</option>
        </select>
        <input
          type="text"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Add call, WhatsApp, email, or meeting summary..."
          className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Log Note
        </button>
      </form>

      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">
            No communication history logged yet.
          </p>
        ) : (
          logs.map((l) => (
            <div
              key={l.id}
              className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  [{l.channel}] {l.action}
                </span>
                <span className="text-slate-400">
                  {new Date(l.timestamp).toLocaleString()} · {l.actor}
                </span>
              </div>
              <p className="text-slate-600 whitespace-pre-wrap">{l.details}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
