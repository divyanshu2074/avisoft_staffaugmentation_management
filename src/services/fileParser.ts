import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedFileResult {
  fileName: string;
  mimeType: string;
  text: string;
  base64Data: string;
  warning?: string;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      resolve(res);
    };
    reader.onerror = () => reject(new Error('Failed to read file as base64'));
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pages.push(strings.join(' '));
  }
  return pages.join('\n\n').trim();
}

async function extractDocxText(arrayBuffer: ArrayBuffer): Promise<string> {
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value || '').trim();
}

function extractLegacyDocText(arrayBuffer: ArrayBuffer): string {
  // Legacy binary .doc fallback: extract readable ASCII/UTF-8 text sequences
  const bytes = new Uint8Array(arrayBuffer);
  let current = '';
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= 4) {
        chunks.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length >= 4) chunks.push(current.trim());
  return chunks
    .filter((c) => !c.includes('Microsoft Word') && !c.includes('Root Entry'))
    .join('\n')
    .slice(0, 15000);
}

export async function parseDocumentFile(file: File): Promise<ParsedFileResult> {
  const lower = file.name.toLowerCase();
  const base64Data = await fileToBase64(file);
  const arrayBuffer = await file.arrayBuffer();

  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type === 'text/plain') {
    const text = new TextDecoder('utf-8').decode(arrayBuffer).trim();
    return { fileName: file.name, mimeType: file.type || 'text/plain', text, base64Data };
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    try {
      const text = await extractPdfText(arrayBuffer);
      return {
        fileName: file.name,
        mimeType: 'application/pdf',
        text,
        base64Data,
        warning: text.length < 30 ? 'PDF appears scanned or image-based; please review/paste text if fields are empty.' : undefined,
      };
    } catch (err) {
      return {
        fileName: file.name,
        mimeType: 'application/pdf',
        text: '',
        base64Data,
        warning: `PDF parsing issue: ${(err as Error).message}`,
      };
    }
  }

  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const text = await extractDocxText(arrayBuffer);
      return {
        fileName: file.name,
        mimeType: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        text,
        base64Data,
      };
    } catch (err) {
      return {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        text: '',
        base64Data,
        warning: `DOCX parsing issue: ${(err as Error).message}`,
      };
    }
  }

  if (lower.endsWith('.doc') || file.type === 'application/msword') {
    const text = extractLegacyDocText(arrayBuffer);
    return {
      fileName: file.name,
      mimeType: 'application/msword',
      text,
      base64Data,
      warning: 'Legacy .doc binary format parsed with heuristic extraction. Please verify extracted fields or convert to .docx/.pdf.',
    };
  }

  const fallbackText = new TextDecoder('utf-8', { fatal: false }).decode(arrayBuffer).slice(0, 15000);
  return {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    text: fallbackText,
    base64Data,
    warning: 'Unsupported extension; attempted plain-text extraction.',
  };
}
