import type { ClientRecord } from '../types';
import { clampStr } from './formatters';

export interface ParsedClientInput {
  name: string;
  address: string;
  phone: string;
  email: string;
}

const NAME_HEADERS = ['name', 'nama', 'nama klien', 'klien', 'client', 'instansi', 'perusahaan'];
const ADDRESS_HEADERS = ['address', 'alamat', 'alamat lengkap'];
const PHONE_HEADERS = ['phone', 'telp', 'telepon', 'no telp', 'no. telp', 'no telepon', 'hp', 'wa', 'whatsapp'];
const EMAIL_HEADERS = ['email', 'e-mail', 'surel'];

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  if (tabCount >= semiCount && tabCount >= commaCount && tabCount > 0) return '\t';
  if (semiCount > commaCount) return ';';
  return ',';
}

function parseDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function sanitizeClient(raw: Partial<ParsedClientInput>): ParsedClientInput | null {
  const name = clampStr(raw.name || '', 150);
  if (!name) return null;
  return {
    name,
    address: clampStr(raw.address || '', 500),
    phone: clampStr(raw.phone || '', 50),
    email: clampStr(raw.email || '', 150),
  };
}

export function parseClientImportText(rawText: string): ParsedClientInput[] {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];

  // Support JSON array import as well
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return arr
        .map((item) =>
          sanitizeClient({
            name: String(item.name ?? item.nama ?? item.clientName ?? ''),
            address: String(item.address ?? item.alamat ?? ''),
            phone: String(item.phone ?? item.telp ?? item.telepon ?? ''),
            email: String(item.email ?? ''),
          })
        )
        .filter((x): x is ParsedClientInput => x !== null);
    } catch {
      // Fall through to CSV parser
    }
  }

  const delimiter = detectDelimiter(trimmed);
  const rows = parseDelimitedRows(trimmed, delimiter);
  if (rows.length === 0) return [];

  const firstRowLower = rows[0].map((c) => c.toLowerCase().trim());
  const nameIdx = firstRowLower.findIndex((c) => NAME_HEADERS.includes(c));
  const addressIdx = firstRowLower.findIndex((c) => ADDRESS_HEADERS.includes(c));
  const phoneIdx = firstRowLower.findIndex((c) => PHONE_HEADERS.includes(c));
  const emailIdx = firstRowLower.findIndex((c) => EMAIL_HEADERS.includes(c));

  const hasHeader =
    nameIdx !== -1 || addressIdx !== -1 || phoneIdx !== -1 || emailIdx !== -1;

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const colName = hasHeader ? (nameIdx >= 0 ? nameIdx : 0) : 0;
  const colAddr = hasHeader ? addressIdx : 1;
  const colPhone = hasHeader ? phoneIdx : 2;
  const colEmail = hasHeader ? emailIdx : 3;

  const results: ParsedClientInput[] = [];
  for (const r of dataRows) {
    const clean = sanitizeClient({
      name: r[colName] || '',
      address: colAddr >= 0 ? r[colAddr] || '' : '',
      phone: colPhone >= 0 ? r[colPhone] || '' : '',
      email: colEmail >= 0 ? r[colEmail] || '' : '',
    });
    if (clean) results.push(clean);
  }
  return results;
}

export function filterDuplicateClients(
  parsed: ParsedClientInput[],
  existingClients: ClientRecord[],
  skipDuplicates: boolean
): { toImport: ParsedClientInput[]; skippedCount: number } {
  if (!skipDuplicates) {
    return { toImport: parsed, skippedCount: 0 };
  }
  const seen = new Set(existingClients.map((c) => c.name.trim().toLowerCase()));
  const toImport: ParsedClientInput[] = [];
  let skippedCount = 0;

  for (const item of parsed) {
    const key = item.name.trim().toLowerCase();
    if (seen.has(key)) {
      skippedCount++;
    } else {
      seen.add(key);
      toImport.push(item);
    }
  }
  return { toImport, skippedCount };
}

export function downloadClientCsvTemplate(): void {
  const csv = [
    'Nama,Alamat,Telepon,Email',
    '"SD Negeri 1 Bedalisodo","Jl. Raya Sengon No. 293, Malang, Jawa Timur 65158","08585858585","tu@sdn1-bedalisodo.sch.id"',
    '"CV Maju Jaya Mandiri","Jl. Soekarno Hatta No. 45, Malang","081234567890","finance@majujaya.co.id"',
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-impor-klien.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
