import { AppDatabase, SheetName } from '../types';

export interface SheetsApiResponse<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
  result?: unknown;
  file?: {
    fileId: string;
    fileName: string;
    fileUrl: string;
    mimeType: string;
    size: number;
  };
  spreadsheetName?: string;
  spreadsheetId?: string;
  sheets?: string[];
  createdTabs?: string[];
  count?: number;
  timestamp?: string;
}

async function postToAppsScript<T>(
  url: string,
  payload: Record<string, unknown>
): Promise<SheetsApiResponse<T>> {
  const cleanUrl = url.trim();
  if (!cleanUrl) {
    throw new Error('Google Apps Script Web App URL is not configured.');
  }

  // Use text/plain to prevent CORS preflight OPTIONS requests on Google Apps Script
  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from Apps Script`);
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as SheetsApiResponse<T>;
  } catch {
    throw new Error(
      'Invalid JSON returned by Apps Script. Ensure Web App access is set to "Anyone" and you copied the /exec URL.'
    );
  }
}

export async function pingAppsScript(url: string, token = '') {
  const cleanUrl = url.trim();
  const sep = cleanUrl.includes('?') ? '&' : '?';
  const query = `${cleanUrl}${sep}action=ping${token ? `&token=${encodeURIComponent(token)}` : ''}`;
  const res = await fetch(query, { method: 'GET', redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SheetsApiResponse;
}

export async function setupDatabaseInSheet(url: string, token = '') {
  return postToAppsScript(url, { action: 'setup', token });
}

export async function bootstrapFromSheet(url: string, token = '') {
  return postToAppsScript<AppDatabase>(url, { action: 'bootstrap', token });
}

export async function upsertSheetRecord(
  url: string,
  token: string,
  sheet: SheetName,
  record: object
) {
  return postToAppsScript(url, { action: 'upsert', token, sheet, record });
}

export async function bulkUpsertSheetRecords(
  url: string,
  token: string,
  sheet: SheetName,
  records: object[]
) {
  return postToAppsScript(url, { action: 'bulkUpsert', token, sheet, records });
}

export async function deleteSheetRecord(
  url: string,
  token: string,
  sheet: SheetName,
  id: string
) {
  return postToAppsScript(url, { action: 'delete', token, sheet, id });
}

export async function replaceAllSheetData(
  url: string,
  token: string,
  data: AppDatabase
) {
  return postToAppsScript(url, { action: 'replaceAll', token, data });
}

export async function uploadFileToGoogleDrive(
  url: string,
  token: string,
  params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    subfolder: 'JDs' | 'Resumes' | 'Agreements' | 'General';
  }
) {
  return postToAppsScript(url, {
    action: 'uploadFile',
    token,
    ...params,
  });
}
