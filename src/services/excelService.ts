import * as XLSX from 'xlsx';

export function exportRowsToExcel(
  rows: Record<string, unknown>[],
  fileName: string,
  sheetName = 'Data'
) {
  const worksheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Message: 'No records' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportMultiSheetWorkbook(
  sheets: Record<string, Record<string, unknown>[]>,
  fileName: string
) {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Note: 'Empty' }]);
    XLSX.utils.book_append_sheet(workbook, ws, name.slice(0, 31));
  }
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export async function parseExcelOrCsvFile(
  file: File
): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const worksheet = workbook.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
  });
  return rawRows.map((row) => {
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k.trim()] = v === null || v === undefined ? '' : String(v).trim();
    }
    return clean;
  });
}
