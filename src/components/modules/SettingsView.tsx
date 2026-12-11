import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import { StatusBadge } from '../common/UIPrimitives';

export const SettingsView: React.FC = () => {
  const {
    db,
    config,
    syncStatus,
    lastSyncAt,
    syncError,
    updateConfig,
    testAndConnectSheets,
    pullFromSheets,
    pushAllToSheets,
    resetToDemoData,
    clearAllData,
    generateId,
    upsertItem,
    deleteItem,
    quickDemoLogin,
    notify,
  } = useApp();

  const [urlInput, setUrlInput] = useState(config.appsScriptUrl);
  const [tokenInput, setTokenInput] = useState(config.apiToken);
  const [geminiKey, setGeminiKey] = useState(config.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(config.geminiModel || 'gemini-2.5-flash');

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    role: 'Recruiter',
    passwordHash: 'welcome123',
  });

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    updateConfig({ appsScriptUrl: urlInput.trim(), apiToken: tokenInput.trim() });
    await testAndConnectSheets(urlInput.trim(), tokenInput.trim());
  };

  const handleSaveGemini = (e: React.FormEvent) => {
    e.preventDefault();
    updateConfig({ geminiApiKey: geminiKey.trim(), geminiModel: geminiModel.trim() });
    notify('success', 'Gemini AI configuration saved.');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = generateId('USR', db.Users);
    const record: User = {
      id,
      name: newUser.name.trim(),
      email: newUser.email.trim(),
      role: newUser.role,
      passwordHash: newUser.passwordHash,
      status: 'Active',
      createdAt: new Date().toISOString(),
    };
    await upsertItem('Users', record);
    setNewUser({ name: '', email: '', role: 'Recruiter', passwordHash: 'welcome123' });
    notify('success', `User ${record.name} added.`);
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    notify('success', `${label} copied to clipboard.`);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Settings, Google Sheets Database & User Management
        </h2>
        <p className="text-xs text-slate-500">
          Connect your Google Sheet via Google Apps Script (`Code.gs`), enable Gemini AI parsing, and manage team roles
        </p>
      </div>

      {/* Google Sheets Backend Connection */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Google Sheets + Apps Script Database Connection
              </h3>
              <p className="text-xs text-slate-500">
                Status:{' '}
                <strong className="uppercase">{syncStatus}</strong>
                {lastSyncAt ? ` · Last synced ${new Date(lastSyncAt).toLocaleString()}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={pullFromSheets}
              disabled={!config.appsScriptUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Pull from Sheet
            </button>
            <button
              type="button"
              onClick={pushAllToSheets}
              disabled={!config.appsScriptUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-40"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              Push Current Data to Sheet
            </button>
          </div>
        </div>

        {syncError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            Sync Error: {syncError}
          </div>
        )}

        <form onSubmit={handleSaveConnection} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Google Apps Script Web App URL (ends with /exec)
              </label>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfy.../exec"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Optional API Secret Token
              </label>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Must match SECRET_TOKEN in Code.gs"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input
                type="checkbox"
                checked={config.autoSync}
                onChange={(e) => updateConfig({ autoSync: e.target.checked })}
              />
              Automatically sync every create/update/delete directly to Google Sheets
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700"
            >
              <CheckCircle2 className="w-4 h-4" />
              Test, Initialize 14 Tabs & Connect
            </button>
          </div>
        </form>

        {/* Quick Setup Steps */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              Quick Google Sheet Setup Checklist (Single File: <code>google-apps-script/Code.gs</code>)
            </span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  'https://github.com/divyanshu2074/avisoft_staffaugmentation_management/blob/main/google-apps-script/Code.gs',
                  'Code.gs Repo Link'
                )
              }
              className="text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" /> Copy Script Link
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-slate-600">
            <li>Create a new Google Sheet → click <strong>Extensions → Apps Script</strong>.</li>
            <li>Paste the single-file <code>google-apps-script/Code.gs</code> code and Save.</li>
            <li>Click <strong>Deploy → New deployment → Web app</strong> (Execute as: <strong>Me</strong>, Who has access: <strong>Anyone</strong>).</li>
            <li>Paste the <code>/exec</code> URL above and click <strong>Test, Initialize 14 Tabs & Connect</strong>.</li>
            <li>Click <strong>Push Current Data to Sheet</strong> if you want to seed the sheet with demo data, or start adding real records immediately.</li>
          </ol>
        </div>
      </div>

      {/* Gemini AI Config */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              AI Parsing & Matching Engine (Optional Gemini API Key)
            </h3>
            <p className="text-xs text-slate-500">
              Built-in Smart Parser works out of the box with zero keys. Add a Gemini API key for LLM-grade JD, Resume & Match analysis.
            </p>
          </div>
        </div>
        <form onSubmit={handleSaveGemini} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Gemini API Key</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy... (stored only in your browser localStorage)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Gemini Model</label>
            <input
              type="text"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700"
            >
              Save AI Settings
            </button>
          </div>
        </form>
      </div>

      {/* User & Role Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-slate-700" />
          <h3 className="text-sm font-semibold text-slate-900">User & Role Management</h3>
        </div>

        <form onSubmit={handleAddUser} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={newUser.name}
            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg"
          />
          <select
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
          >
            <option value="Admin">Admin</option>
            <option value="BDA Manager">BDA Manager</option>
            <option value="Recruiter">Recruiter</option>
            <option value="Viewer">Viewer</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" /> Add User
          </button>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {db.Users.map((u) => (
            <div
              key={u.id}
              className="p-3 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">{u.name}</div>
                <div className="text-slate-500">{u.email}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={u.role} />
                <button
                  onClick={() => quickDemoLogin(u)}
                  className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 rounded font-medium"
                >
                  Switch User
                </button>
                <button
                  onClick={() => deleteItem('Users', u.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Workspace Data Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h4 className="font-semibold text-slate-900">Local Workspace Data Controls</h4>
          <p className="text-slate-500">
            Reload sample BDA demo records or clear local cache to start with a blank slate.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={resetToDemoData}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Demo Data
          </button>
          <button
            onClick={clearAllData}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-rose-200 text-rose-700 bg-rose-50 rounded-lg hover:bg-rose-100 font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Local Workspace
          </button>
        </div>
      </div>
    </div>
  );
};
