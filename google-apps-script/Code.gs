/**
 * ============================================================================
 * Avisoft Staff Augmentation & BDA Management Platform
 * Single-File Google Apps Script Backend (Google Sheets + Google Drive)
 * ============================================================================
 *
 * HOW TO DEPLOY (5 Minutes):
 * 1. Open Google Sheets (https://sheets.google.com) and create a new spreadsheet
 *    named "Avisoft BDA Database".
 * 2. Click Extensions -> Apps Script.
 * 3. Delete any code in Code.gs and paste this ENTIRE file. Save (Ctrl+S).
 * 4. (Optional) Set SECRET_TOKEN below if you want token-protected API access.
 * 5. Run `setupDatabase` once from the Apps Script editor (or click
 *    "Avisoft BDA -> Initialize / Repair Database" in the Sheet menu) to grant
 *    permissions and create all 14 database tabs automatically.
 * 6. Click Deploy -> New deployment -> Select type: "Web app".
 *    - Description: "Avisoft BDA API v1"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone" (or "Anyone with Google account" if internal)
 * 7. Authorize permissions and copy the Web App URL (ends with /exec).
 * 8. Open the Avisoft BDA Web App -> Settings -> paste the Web App URL and click
 *    "Test & Connect".
 */

// Optional: Paste a Spreadsheet ID only if deploying as a standalone script.
// Leave empty ("") when bound to your Google Sheet (recommended).
var SPREADSHEET_ID = '';

// Optional: Set a shared secret token (must match Settings -> API Token in the web app).
// Leave empty ("") to allow open access from your deployed Web App URL.
var SECRET_TOKEN = '';

// Google Drive folder name where uploaded JDs, Resumes, and Agreements are saved.
var DRIVE_FOLDER_NAME = 'Avisoft_BDA_Documents';

// ============================================================================
// DATABASE SCHEMA (14 TABS)
// ============================================================================
var SCHEMA = {
  Clients: [
    'id', 'companyName', 'website', 'contactPerson', 'designation',
    'email', 'phone', 'linkedin', 'location', 'industry',
    'paymentTerms', 'commercialAgreements', 'remarks', 'createdAt', 'updatedAt'
  ],
  Requirements: [
    'id', 'clientId', 'clientName', 'jobTitle', 'requiredExperience',
    'mandatorySkills', 'preferredSkills', 'location', 'workMode', 'openings',
    'clientBudget', 'billingRate', 'contractDuration', 'noticePeriod',
    'responsibilities', 'otherConditions', 'status', 'owner', 'dateReceived',
    'jdFileName', 'jdFileUrl', 'jdRawText', 'createdAt', 'updatedAt'
  ],
  Vendors: [
    'id', 'vendorType', 'companyName', 'contactPerson', 'email', 'phone',
    'whatsapp', 'website', 'linkedin', 'location', 'technicalExpertise',
    'skillCategories', 'workModesSupported', 'paymentTerms',
    'agreementStatus', 'remarks', 'createdAt', 'updatedAt'
  ],
  RequirementShares: [
    'id', 'requirementId', 'vendorId', 'vendorName', 'dateShared',
    'expectedResponseDate', 'responded', 'profilesSharedCount', 'notes',
    'status', 'updatedAt'
  ],
  Candidates: [
    'id', 'name', 'email', 'phone', 'totalExperience', 'relevantExperience',
    'skills', 'currentCompany', 'currentLocation', 'education', 'noticePeriod',
    'linkedin', 'currentCtc', 'expectedCtc', 'availabilityStatus',
    'expectedJoiningDate', 'resumeFileName', 'resumeFileUrl', 'resumeRawText',
    'primarySourceType', 'primaryVendorId', 'primaryVendorName', 'remarks',
    'createdAt', 'updatedAt'
  ],
  Submissions: [
    'id', 'candidateId', 'candidateName', 'requirementId', 'requirementTitle',
    'clientId', 'clientName', 'sourceType', 'vendorId', 'vendorName',
    'vendorQuote', 'status', 'aiMatchScore', 'matchingSkills', 'missingSkills',
    'experienceGap', 'screeningNotes', 'submittedToClientDate',
    'rejectionReason', 'nextFollowUpDate', 'owner', 'statusHistoryJson',
    'createdAt', 'updatedAt'
  ],
  Interviews: [
    'id', 'submissionId', 'candidateId', 'candidateName', 'requirementId',
    'clientName', 'roundName', 'scheduledAt', 'mode', 'meetingLink',
    'interviewer', 'status', 'feedback', 'rating', 'nextFollowUpDate',
    'updatedBy', 'createdAt', 'updatedAt'
  ],
  Commercials: [
    'id', 'requirementId', 'submissionId', 'candidateId', 'clientId',
    'vendorId', 'currency', 'rateUnit', 'initialClientBudget',
    'clientBillingRate', 'negotiatedClientRate', 'finalClientRate',
    'clientBillingFrequency', 'clientPaymentTerms', 'contractDuration',
    'initialVendorQuote', 'negotiatedVendorRate', 'finalVendorRate',
    'vendorPaymentTerms', 'gstApplicable', 'vendorBillingFrequency',
    'grossSpread', 'grossSpreadPct', 'status', 'negotiationHistoryJson',
    'remarks', 'updatedAt'
  ],
  BenchResources: [
    'id', 'candidateName', 'email', 'phone', 'vendorId', 'vendorName',
    'skills', 'totalExperience', 'location', 'workMode', 'availabilityDate',
    'expectedRate', 'status', 'remarks', 'createdAt', 'updatedAt'
  ],
  FollowUps: [
    'id', 'entityType', 'entityId', 'entityLabel', 'title', 'dueDate',
    'priority', 'assignedTo', 'status', 'notes', 'createdAt', 'updatedAt'
  ],
  ActivityLogs: [
    'id', 'entityType', 'entityId', 'entityLabel', 'channel', 'action',
    'details', 'actor', 'timestamp'
  ],
  Documents: [
    'id', 'entityType', 'entityId', 'docType', 'fileName', 'mimeType',
    'driveUrl', 'driveFileId', 'uploadedBy', 'uploadedAt'
  ],
  Users: [
    'id', 'name', 'email', 'role', 'passwordHash', 'status', 'createdAt'
  ],
  AppSettings: [
    'key', 'value', 'updatedAt'
  ]
};

// ============================================================================
// SPREADSHEET MENU
// ============================================================================
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Avisoft BDA')
      .addItem('Initialize / Repair Database', 'setupDatabase')
      .addToUi();
  } catch (err) {
    // Ignore when triggered outside UI context
  }
}

// ============================================================================
// HTTP ENTRYPOINTS
// ============================================================================
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    validateToken_(params.token || '');

    var action = params.action || 'ping';
    if (action === 'ping') {
      var ss = getSpreadsheet_();
      return jsonResponse_({
        ok: true,
        service: 'Avisoft BDA Google Sheets Backend',
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        sheets: ss.getSheets().map(function (s) { return s.getName(); }),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'setup') {
      var setupRes = setupDatabase();
      return jsonResponse_(setupRes);
    }

    if (action === 'bootstrap') {
      ensureAllSheets_();
      return jsonResponse_({
        ok: true,
        data: readAllSheets_(),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'list') {
      var sheetName = params.sheet;
      if (!SCHEMA[sheetName]) {
        return jsonResponse_({ ok: false, error: 'Unknown sheet: ' + sheetName });
      }
      var sheet = ensureSheet_(sheetName);
      return jsonResponse_({
        ok: true,
        sheet: sheetName,
        rows: readSheetObjects_(sheet, SCHEMA[sheetName])
      });
    }

    return jsonResponse_({ ok: false, error: 'Unsupported GET action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = parsePostBody_(e);
    validateToken_(body.token || '');

    var action = body.action || '';
    if (!action) {
      return jsonResponse_({ ok: false, error: 'Missing action in POST body' });
    }

    // Read-only actions don't require script lock
    if (action === 'ping') {
      var ss = getSpreadsheet_();
      return jsonResponse_({
        ok: true,
        service: 'Avisoft BDA Google Sheets Backend',
        spreadsheetName: ss.getName(),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'bootstrap') {
      ensureAllSheets_();
      return jsonResponse_({
        ok: true,
        data: readAllSheets_(),
        timestamp: new Date().toISOString()
      });
    }

    lock.waitLock(20000);

    if (action === 'setup') {
      return jsonResponse_(setupDatabase());
    }

    if (action === 'upsert') {
      var sheetName = body.sheet;
      var record = body.record;
      if (!SCHEMA[sheetName]) {
        return jsonResponse_({ ok: false, error: 'Unknown sheet: ' + sheetName });
      }
      if (!record || typeof record !== 'object') {
        return jsonResponse_({ ok: false, error: 'Missing record object' });
      }
      var res = upsertRecord_(sheetName, record);
      return jsonResponse_({ ok: true, result: res, timestamp: new Date().toISOString() });
    }

    if (action === 'bulkUpsert') {
      var bSheet = body.sheet;
      var records = body.records || [];
      if (!SCHEMA[bSheet]) {
        return jsonResponse_({ ok: false, error: 'Unknown sheet: ' + bSheet });
      }
      var count = bulkUpsertRecords_(bSheet, records);
      return jsonResponse_({ ok: true, count: count, timestamp: new Date().toISOString() });
    }

    if (action === 'delete') {
      var dSheet = body.sheet;
      var id = body.id;
      if (!SCHEMA[dSheet]) {
        return jsonResponse_({ ok: false, error: 'Unknown sheet: ' + dSheet });
      }
      var deleted = deleteRecord_(dSheet, id);
      return jsonResponse_({ ok: true, deleted: deleted, timestamp: new Date().toISOString() });
    }

    if (action === 'replaceAll') {
      var payloadData = body.data || {};
      var replacedSheets = replaceAllData_(payloadData);
      return jsonResponse_({
        ok: true,
        replacedSheets: replacedSheets,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'uploadFile') {
      var uploaded = saveFileToDrive_(
        body.fileName || ('document_' + Date.now()),
        body.mimeType || 'application/octet-stream',
        body.base64Data || '',
        body.subfolder || 'General'
      );
      return jsonResponse_({ ok: true, file: uploaded, timestamp: new Date().toISOString() });
    }

    return jsonResponse_({ ok: false, error: 'Unsupported POST action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

// ============================================================================
// INITIALIZATION & HELPERS
// ============================================================================
function setupDatabase() {
  var created = ensureAllSheets_();
  seedDefaultAdmin_();
  return {
    ok: true,
    message: 'Database initialized successfully',
    createdTabs: created,
    allTabs: Object.keys(SCHEMA)
  };
}

function getSpreadsheet_() {
  if (SPREADSHEET_ID && SPREADSHEET_ID.trim() !== '') {
    return SpreadsheetApp.openById(SPREADSHEET_ID.trim());
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('No active spreadsheet found. Bind this script to a Google Sheet or set SPREADSHEET_ID.');
  }
  return ss;
}

function validateToken_(incomingToken) {
  if (SECRET_TOKEN && SECRET_TOKEN.trim() !== '') {
    if (String(incomingToken || '').trim() !== SECRET_TOKEN.trim()) {
      throw new Error('Unauthorized: invalid API token');
    }
  }
}

function parsePostBody_(e) {
  if (e && e.postData && e.postData.contents) {
    return JSON.parse(e.postData.contents);
  }
  if (e && e.parameter && e.parameter.payload) {
    return JSON.parse(e.parameter.payload);
  }
  return {};
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureAllSheets_() {
  var created = [];
  var names = Object.keys(SCHEMA);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var existed = getSpreadsheet_().getSheetByName(name) !== null;
    ensureSheet_(name);
    if (!existed) {
      created.push(name);
    }
  }
  return created;
}

function ensureSheet_(sheetName) {
  var ss = getSpreadsheet_();
  var headers = SCHEMA[sheetName];
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#1e293b');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  } else {
    // Ensure any newly added schema columns exist at the end
    var existingHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var missing = [];
    for (var i = 0; i < headers.length; i++) {
      if (existingHeaders.indexOf(headers[i]) === -1) {
        missing.push(headers[i]);
      }
    }
    if (missing.length > 0) {
      var startCol = existingHeaders.length + 1;
      sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
      var addedRange = sheet.getRange(1, startCol, 1, missing.length);
      addedRange.setFontWeight('bold');
      addedRange.setBackground('#1e293b');
      addedRange.setFontColor('#ffffff');
    }
  }
  return sheet;
}

function seedDefaultAdmin_() {
  var sheet = ensureSheet_('Users');
  if (sheet.getLastRow() <= 1) {
    var now = new Date().toISOString();
    upsertRecord_('Users', {
      id: 'USR-001',
      name: 'BDA Admin',
      email: 'admin@avisoft.io',
      role: 'Admin',
      passwordHash: 'admin123',
      status: 'Active',
      createdAt: now
    });
  }
}

// ============================================================================
// CRUD OPERATIONS
// ============================================================================
function readAllSheets_() {
  var out = {};
  var names = Object.keys(SCHEMA);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var sheet = ensureSheet_(name);
    out[name] = readSheetObjects_(sheet, SCHEMA[name]);
  }
  return out;
}

function readSheetObjects_(sheet, schemaHeaders) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) {
    return [];
  }
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var isEmpty = true;
    for (var c = 0; c < row.length; c++) {
      if (row[c] !== '' && row[c] !== null && row[c] !== undefined) {
        isEmpty = false;
        break;
      }
    }
    if (isEmpty) continue;

    var obj = {};
    for (var h = 0; h < schemaHeaders.length; h++) {
      var key = schemaHeaders[h];
      var colIdx = headers.indexOf(key);
      var val = colIdx >= 0 ? row[colIdx] : '';
      if (val instanceof Date) {
        val = val.toISOString();
      }
      obj[key] = val === null || val === undefined ? '' : val;
    }
    rows.push(obj);
  }
  return rows;
}

function getKeyField_(sheetName) {
  return sheetName === 'AppSettings' ? 'key' : 'id';
}

function recordToRow_(headers, record) {
  var row = [];
  for (var i = 0; i < headers.length; i++) {
    var key = headers[i];
    var val = record[key];
    if (val === undefined || val === null) {
      row.push('');
    } else if (typeof val === 'object') {
      row.push(JSON.stringify(val));
    } else {
      row.push(val);
    }
  }
  return row;
}

function upsertRecord_(sheetName, record) {
  var sheet = ensureSheet_(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var keyField = getKeyField_(sheetName);
  var keyColIdx = headers.indexOf(keyField);
  var keyVal = String(record[keyField] || '');

  if (!keyVal) {
    throw new Error('Missing primary key field "' + keyField + '" for ' + sheetName);
  }

  var rowValues = recordToRow_(headers, record);
  var lastRow = sheet.getLastRow();

  if (lastRow > 1 && keyColIdx >= 0) {
    var keyRange = sheet.getRange(2, keyColIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keyRange.length; i++) {
      if (String(keyRange[i][0]) === keyVal) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([rowValues]);
        return { mode: 'updated', id: keyVal };
      }
    }
  }

  sheet.appendRow(rowValues);
  return { mode: 'inserted', id: keyVal };
}

function bulkUpsertRecords_(sheetName, records) {
  if (!records || records.length === 0) return 0;
  var sheet = ensureSheet_(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var keyField = getKeyField_(sheetName);
  var keyColIdx = headers.indexOf(keyField);

  var existingMap = {};
  var lastRow = sheet.getLastRow();
  if (lastRow > 1 && keyColIdx >= 0) {
    var existingKeys = sheet.getRange(2, keyColIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < existingKeys.length; i++) {
      var k = String(existingKeys[i][0]);
      if (k) existingMap[k] = i + 2;
    }
  }

  var toAppend = [];
  for (var r = 0; r < records.length; r++) {
    var rec = records[r];
    var keyVal = String(rec[keyField] || '');
    if (!keyVal) continue;
    var rowVals = recordToRow_(headers, rec);
    if (existingMap[keyVal]) {
      sheet.getRange(existingMap[keyVal], 1, 1, headers.length).setValues([rowVals]);
    } else {
      toAppend.push(rowVals);
    }
  }

  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, headers.length).setValues(toAppend);
  }
  return records.length;
}

function deleteRecord_(sheetName, idVal) {
  var sheet = ensureSheet_(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var keyField = getKeyField_(sheetName);
  var keyColIdx = headers.indexOf(keyField);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1 || keyColIdx < 0) return false;

  var keys = sheet.getRange(2, keyColIdx + 1, lastRow - 1, 1).getValues();
  for (var i = keys.length - 1; i >= 0; i--) {
    if (String(keys[i][0]) === String(idVal)) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function replaceAllData_(dataObj) {
  var sheetNames = Object.keys(SCHEMA);
  var updated = [];
  for (var i = 0; i < sheetNames.length; i++) {
    var name = sheetNames[i];
    if (!dataObj[name] || !Array.isArray(dataObj[name])) continue;
    var sheet = ensureSheet_(name);
    var headers = SCHEMA[name];
    sheet.clearContents();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#1e293b');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);

    var rows = dataObj[name];
    if (rows.length > 0) {
      var matrix = [];
      for (var r = 0; r < rows.length; r++) {
        matrix.push(recordToRow_(headers, rows[r]));
      }
      sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
    }
    updated.push(name);
  }
  return updated;
}

// ============================================================================
// GOOGLE DRIVE FILE STORAGE (JDs, Resumes, Agreements)
// ============================================================================
function getOrCreateFolder_(parentFolder, name) {
  var it = parentFolder.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parentFolder.createFolder(name);
}

function saveFileToDrive_(fileName, mimeType, base64Data, subfolder) {
  if (!base64Data) {
    throw new Error('No file data received');
  }
  var cleanBase64 = base64Data.indexOf(',') > -1 ? base64Data.split(',')[1] : base64Data;
  var bytes = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(bytes, mimeType || 'application/octet-stream', fileName);

  var rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), DRIVE_FOLDER_NAME);
  var targetFolder = subfolder ? getOrCreateFolder_(rootFolder, subfolder) : rootFolder;
  var file = targetFolder.createFile(blob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Workspace domain policies may restrict external link sharing; file remains accessible to owner/org
  }

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    fileUrl: file.getUrl(),
    mimeType: file.getMimeType(),
    size: file.getSize()
  };
}
