import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityLog,
  AppDatabase,
  BenchResource,
  Candidate,
  Client,
  Commercial,
  ConnectionConfig,
  DocumentItem,
  FollowUp,
  Interview,
  NavSection,
  Requirement,
  RequirementShare,
  SheetName,
  StatusHistoryEntry,
  Submission,
  User,
  Vendor,
} from '../types';
import { DEMO_DATABASE, EMPTY_DATABASE } from '../data/seedData';
import {
  bootstrapFromSheet,
  bulkUpsertSheetRecords,
  deleteSheetRecord,
  pingAppsScript,
  replaceAllSheetData,
  setupDatabaseInSheet,
  uploadFileToGoogleDrive,
  upsertSheetRecord,
} from '../services/googleSheetsApi';

const DB_STORAGE_KEY = 'avisoft_bda_db_v1';
const CONFIG_STORAGE_KEY = 'avisoft_bda_config_v1';
const AUTH_STORAGE_KEY = 'avisoft_bda_user_v1';

const DEFAULT_CONFIG: ConnectionConfig = {
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbxWLdNY2njy5PUuy05FGIxdnQf75zriYrxKP1xF3LAGJ9qkk0OHA_D_DtcDnTh6ggAh/exec',
  apiToken: '',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  autoSync: true,
};

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  db: AppDatabase;
  config: ConnectionConfig;
  currentUser: User | null;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  syncStatus: SyncStatus;
  lastSyncAt: string | null;
  syncError: string | null;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;

  // Auth
  login: (email: string, password: string) => boolean;
  quickDemoLogin: (user: User) => void;
  logout: () => void;

  // Config & Google Sheets Sync
  updateConfig: (partial: Partial<ConnectionConfig>) => void;
  testAndConnectSheets: (overrideUrl?: string, overrideToken?: string) => Promise<boolean>;
  pullFromSheets: () => Promise<void>;
  pushAllToSheets: () => Promise<void>;
  resetToDemoData: () => void;
  clearAllData: () => void;

  // Generic & Specific Mutations
  generateId: (prefix: string, items: Array<{ id: string }>) => string;
  upsertItem: <K extends SheetName>(sheet: K, record: AppDatabase[K][number]) => Promise<void>;
  bulkUpsertItems: <K extends SheetName>(sheet: K, records: AppDatabase[K][number][]) => Promise<void>;
  deleteItem: (sheet: SheetName, id: string) => Promise<void>;
  logActivity: (params: {
    entityType: string;
    entityId: string;
    entityLabel: string;
    channel?: ActivityLog['channel'];
    action: string;
    details: string;
  }) => Promise<void>;
  uploadDocument: (params: {
    entityType: string;
    entityId: string;
    docType: DocumentItem['docType'];
    fileName: string;
    mimeType: string;
    base64Data: string;
    subfolder: 'JDs' | 'Resumes' | 'Agreements' | 'General';
  }) => Promise<string>;
  updateSubmissionStatus: (params: {
    submissionId: string;
    newStatus: string;
    remarks: string;
    feedback?: string;
    rejectionReason?: string;
    nextFollowUpDate?: string;
    submittedToClientDate?: string;
  }) => Promise<void>;

  // Direct entity navigation from Global Search / Follow-ups
  focusedEntity: { type: string; id: string } | null;
  navigateToEntity: (section: NavSection, entityType?: string, entityId?: string) => void;
  clearFocusedEntity: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialDb(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppDatabase>;
      return { ...EMPTY_DATABASE, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return DEMO_DATABASE;
}

function loadInitialConfig(): ConnectionConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CONFIG;
}

function loadInitialUser(db: AppDatabase): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as User;
  } catch {
    // ignore
  }
  return db.Users[0] || EMPTY_DATABASE.Users[0];
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(loadInitialDb);
  const [config, setConfig] = useState<ConnectionConfig>(loadInitialConfig);
  const [currentUser, setCurrentUser] = useState<User | null>(() => loadInitialUser(loadInitialDb()));
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadInitialConfig().appsScriptUrl ? 'synced' : 'local'
  );
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [focusedEntity, setFocusedEntity] = useState<{ type: string; id: string } | null>(null);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Handle quota overflow gracefully
    }
  }, [db]);

  useEffect(() => {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }, [currentUser]);

  const pullFromSheets = useCallback(async () => {
    if (!config.appsScriptUrl.trim()) {
      notify('error', 'Configure Google Apps Script Web App URL in Settings first.');
      return;
    }
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const res = await bootstrapFromSheet(config.appsScriptUrl, config.apiToken);
      if (!res.ok || !res.data) {
        throw new Error(res.error || 'Failed to read Google Sheets');
      }
      const incoming: AppDatabase = {
        ...EMPTY_DATABASE,
        ...res.data,
        Users:
          res.data.Users && res.data.Users.length > 0
            ? res.data.Users
            : EMPTY_DATABASE.Users,
      };
      setDb(incoming);
      setSyncStatus('synced');
      setLastSyncAt(new Date().toISOString());
      notify('success', 'Synced latest data from Google Sheets.');
    } catch (err) {
      const msg = (err as Error).message;
      setSyncStatus('error');
      setSyncError(msg);
      notify('error', `Google Sheets sync error: ${msg}`);
    }
  }, [config.appsScriptUrl, config.apiToken, notify]);

  // Auto-pull on startup if Google Sheets URL is already saved
  useEffect(() => {
    if (config.appsScriptUrl.trim() && config.autoSync) {
      pullFromSheets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateId = useCallback((prefix: string, items: Array<{ id: string }>) => {
    let maxNum = 0;
    for (const item of items) {
      const match = item.id?.match(/-(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
  }, []);

  const upsertItem = useCallback(
    async <K extends SheetName>(sheet: K, record: AppDatabase[K][number]) => {
      const keyField = sheet === 'AppSettings' ? 'key' : 'id';
      setDb((prev) => {
        const list = prev[sheet] as unknown as Array<Record<string, unknown>>;
        const recObj = record as unknown as Record<string, unknown>;
        const idx = list.findIndex((item) => item[keyField] === recObj[keyField]);
        const nextList =
          idx >= 0
            ? list.map((item, i) => (i === idx ? recObj : item))
            : [recObj, ...list];
        return { ...prev, [sheet]: nextList };
      });

      if (config.appsScriptUrl.trim() && config.autoSync) {
        setSyncStatus('syncing');
        try {
          const res = await upsertSheetRecord(
            config.appsScriptUrl,
            config.apiToken,
            sheet,
            record as object
          );
          if (!res.ok) throw new Error(res.error || 'Upsert failed');
          setSyncStatus('synced');
          setLastSyncAt(new Date().toISOString());
          setSyncError(null);
        } catch (err) {
          const msg = (err as Error).message;
          setSyncStatus('error');
          setSyncError(msg);
          notify('error', `Saved locally, but Google Sheets sync failed: ${msg}`);
        }
      }
    },
    [config.appsScriptUrl, config.apiToken, config.autoSync, notify]
  );

  const bulkUpsertItems = useCallback(
    async <K extends SheetName>(sheet: K, records: AppDatabase[K][number][]) => {
      if (records.length === 0) return;
      const keyField = sheet === 'AppSettings' ? 'key' : 'id';
      setDb((prev) => {
        const existing = [...(prev[sheet] as unknown as Array<Record<string, unknown>>)];
        for (const rec of records as unknown as Array<Record<string, unknown>>) {
          const idx = existing.findIndex((e) => e[keyField] === rec[keyField]);
          if (idx >= 0) existing[idx] = rec;
          else existing.unshift(rec);
        }
        return { ...prev, [sheet]: existing };
      });

      if (config.appsScriptUrl.trim() && config.autoSync) {
        setSyncStatus('syncing');
        try {
          const res = await bulkUpsertSheetRecords(
            config.appsScriptUrl,
            config.apiToken,
            sheet,
            records as object[]
          );
          if (!res.ok) throw new Error(res.error || 'Bulk upsert failed');
          setSyncStatus('synced');
          setLastSyncAt(new Date().toISOString());
        } catch (err) {
          setSyncStatus('error');
          setSyncError((err as Error).message);
          notify('error', `Bulk sync failed: ${(err as Error).message}`);
        }
      }
    },
    [config.appsScriptUrl, config.apiToken, config.autoSync, notify]
  );

  const deleteItem = useCallback(
    async (sheet: SheetName, id: string) => {
      const keyField = sheet === 'AppSettings' ? 'key' : 'id';
      setDb((prev) => ({
        ...prev,
        [sheet]: (prev[sheet] as unknown as Array<Record<string, unknown>>).filter(
          (item) => item[keyField] !== id
        ),
      }));

      if (config.appsScriptUrl.trim() && config.autoSync) {
        setSyncStatus('syncing');
        try {
          const res = await deleteSheetRecord(config.appsScriptUrl, config.apiToken, sheet, id);
          if (!res.ok) throw new Error(res.error || 'Delete failed');
          setSyncStatus('synced');
          setLastSyncAt(new Date().toISOString());
        } catch (err) {
          setSyncStatus('error');
          setSyncError((err as Error).message);
          notify('error', `Delete sync failed: ${(err as Error).message}`);
        }
      }
    },
    [config.appsScriptUrl, config.apiToken, config.autoSync, notify]
  );

  const logActivity = useCallback(
    async (params: {
      entityType: string;
      entityId: string;
      entityLabel: string;
      channel?: ActivityLog['channel'];
      action: string;
      details: string;
    }) => {
      const entry: ActivityLog = {
        id: `LOG-${Date.now().toString(36).toUpperCase()}`,
        entityType: params.entityType,
        entityId: params.entityId,
        entityLabel: params.entityLabel,
        channel: params.channel || 'System',
        action: params.action,
        details: params.details,
        actor: currentUser?.name || 'System',
        timestamp: new Date().toISOString(),
      };
      await upsertItem('ActivityLogs', entry);
    },
    [currentUser?.name, upsertItem]
  );

  const uploadDocument = useCallback(
    async (params: {
      entityType: string;
      entityId: string;
      docType: DocumentItem['docType'];
      fileName: string;
      mimeType: string;
      base64Data: string;
      subfolder: 'JDs' | 'Resumes' | 'Agreements' | 'General';
    }): Promise<string> => {
      let driveUrl = '';
      let driveFileId = '';

      if (config.appsScriptUrl.trim()) {
        try {
          const res = await uploadFileToGoogleDrive(config.appsScriptUrl, config.apiToken, {
            fileName: params.fileName,
            mimeType: params.mimeType,
            base64Data: params.base64Data,
            subfolder: params.subfolder,
          });
          if (res.ok && res.file) {
            driveUrl = res.file.fileUrl;
            driveFileId = res.file.fileId;
          }
        } catch (err) {
          notify('info', `File parsed locally (Drive upload skipped: ${(err as Error).message})`);
        }
      }

      const doc: DocumentItem = {
        id: `DOC-${Date.now().toString(36).toUpperCase()}`,
        entityType: params.entityType,
        entityId: params.entityId,
        docType: params.docType,
        fileName: params.fileName,
        mimeType: params.mimeType,
        driveUrl,
        driveFileId,
        uploadedBy: currentUser?.name || 'System',
        uploadedAt: new Date().toISOString(),
      };
      await upsertItem('Documents', doc);
      return driveUrl;
    },
    [config.appsScriptUrl, config.apiToken, currentUser?.name, notify, upsertItem]
  );

  const updateSubmissionStatus = useCallback(
    async (params: {
      submissionId: string;
      newStatus: string;
      remarks: string;
      feedback?: string;
      rejectionReason?: string;
      nextFollowUpDate?: string;
      submittedToClientDate?: string;
    }) => {
      const target = db.Submissions.find((s) => s.id === params.submissionId);
      if (!target) return;

      let history: StatusHistoryEntry[] = [];
      try {
        history = JSON.parse(target.statusHistoryJson || '[]');
      } catch {
        history = [];
      }

      const entry: StatusHistoryEntry = {
        status: params.newStatus,
        timestamp: new Date().toISOString(),
        remarks: params.remarks,
        feedback: params.feedback,
        rejectionReason: params.rejectionReason,
        nextFollowUpDate: params.nextFollowUpDate,
        updatedBy: currentUser?.name || 'BDA User',
      };

      const updated: Submission = {
        ...target,
        status: params.newStatus,
        rejectionReason: params.rejectionReason || target.rejectionReason,
        nextFollowUpDate: params.nextFollowUpDate ?? target.nextFollowUpDate,
        submittedToClientDate:
          params.submittedToClientDate ||
          (params.newStatus === 'Submitted to Client' && !target.submittedToClientDate
            ? new Date().toISOString().slice(0, 10)
            : target.submittedToClientDate),
        statusHistoryJson: JSON.stringify([...history, entry]),
        updatedAt: new Date().toISOString(),
      };

      await upsertItem('Submissions', updated);
      await logActivity({
        entityType: 'Submission',
        entityId: updated.id,
        entityLabel: `${updated.candidateName} → ${updated.requirementId}`,
        channel: 'System',
        action: `Status → ${params.newStatus}`,
        details: params.remarks || params.feedback || `Updated status to ${params.newStatus}`,
      });
    },
    [currentUser?.name, db.Submissions, logActivity, upsertItem]
  );

  const updateConfig = useCallback((partial: Partial<ConnectionConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      if (!next.appsScriptUrl.trim()) {
        setSyncStatus('local');
      }
      return next;
    });
  }, []);

  const testAndConnectSheets = useCallback(
    async (overrideUrl?: string, overrideToken?: string) => {
      const url = (overrideUrl ?? config.appsScriptUrl).trim();
      const token = (overrideToken ?? config.apiToken).trim();
      if (!url) {
        notify('error', 'Please enter the Google Apps Script Web App URL.');
        return false;
      }
      setSyncStatus('syncing');
      try {
        const pingRes = await pingAppsScript(url, token);
        if (!pingRes.ok) throw new Error(pingRes.error || 'Ping failed');
        await setupDatabaseInSheet(url, token);
        const bootRes = await bootstrapFromSheet(url, token);
        if (bootRes.ok && bootRes.data) {
          const sheetHasData =
            bootRes.data.Requirements.length > 0 ||
            bootRes.data.Candidates.length > 0 ||
            bootRes.data.Vendors.length > 0 ||
            bootRes.data.Clients.length > 0;
          if (sheetHasData) {
            setDb({ ...EMPTY_DATABASE, ...bootRes.data });
            notify('success', `Connected to "${pingRes.spreadsheetName}" & loaded existing rows.`);
          } else {
            notify('success', `Connected to "${pingRes.spreadsheetName}". All 14 tabs initialized! Click "Push Current Data to Sheet" if you want to seed it.`);
          }
        }
        setSyncStatus('synced');
        setLastSyncAt(new Date().toISOString());
        setSyncError(null);
        return true;
      } catch (err) {
        const msg = (err as Error).message;
        setSyncStatus('error');
        setSyncError(msg);
        notify('error', `Connection failed: ${msg}`);
        return false;
      }
    },
    [config.appsScriptUrl, config.apiToken, notify]
  );

  const pushAllToSheets = useCallback(async () => {
    if (!config.appsScriptUrl.trim()) {
      notify('error', 'Configure Google Apps Script Web App URL first.');
      return;
    }
    setSyncStatus('syncing');
    try {
      const res = await replaceAllSheetData(config.appsScriptUrl, config.apiToken, db);
      if (!res.ok) throw new Error(res.error || 'Push failed');
      setSyncStatus('synced');
      setLastSyncAt(new Date().toISOString());
      setSyncError(null);
      notify('success', 'All records pushed to Google Sheets successfully!');
    } catch (err) {
      const msg = (err as Error).message;
      setSyncStatus('error');
      setSyncError(msg);
      notify('error', `Push failed: ${msg}`);
    }
  }, [config.appsScriptUrl, config.apiToken, db, notify]);

  const resetToDemoData = useCallback(() => {
    setDb(DEMO_DATABASE);
    notify('info', 'Loaded sample BDA demo dataset locally.');
  }, [notify]);

  const clearAllData = useCallback(() => {
    setDb(EMPTY_DATABASE);
    notify('info', 'Cleared local workspace records.');
  }, [notify]);

  const login = useCallback(
    (email: string, password: string) => {
      const found = db.Users.find(
        (u) =>
          u.email.trim().toLowerCase() === email.trim().toLowerCase() &&
          u.passwordHash === password &&
          u.status === 'Active'
      );
      if (found) {
        setCurrentUser(found);
        notify('success', `Welcome back, ${found.name}`);
        return true;
      }
      notify('error', 'Invalid email or password.');
      return false;
    },
    [db.Users, notify]
  );

  const quickDemoLogin = useCallback(
    (user: User) => {
      setCurrentUser(user);
      notify('success', `Switched active user to ${user.name} (${user.role})`);
    },
    [notify]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
  }, []);

  const navigateToEntity = useCallback(
    (section: NavSection, entityType?: string, entityId?: string) => {
      setActiveSection(section);
      if (entityType && entityId) {
        setFocusedEntity({ type: entityType, id: entityId });
      }
    },
    []
  );

  const clearFocusedEntity = useCallback(() => {
    setFocusedEntity(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        db,
        config,
        currentUser,
        activeSection,
        setActiveSection,
        globalSearchQuery,
        setGlobalSearchQuery,
        syncStatus,
        lastSyncAt,
        syncError,
        toasts,
        notify,
        dismissToast,
        login,
        quickDemoLogin,
        logout,
        updateConfig,
        testAndConnectSheets,
        pullFromSheets,
        pushAllToSheets,
        resetToDemoData,
        clearAllData,
        generateId,
        upsertItem,
        bulkUpsertItems,
        deleteItem,
        logActivity,
        uploadDocument,
        updateSubmissionStatus,
        focusedEntity,
        navigateToEntity,
        clearFocusedEntity,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
