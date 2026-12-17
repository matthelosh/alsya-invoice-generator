import {
  calculateInvoiceItemAmount,
  calculateInvoiceTotals,
  clampStr,
  terbilangRupiah,
} from './formatters';
import type {
  BusinessProfile,
  ClientRecord,
  InvoiceRecord,
  InvoiceStatus,
  ReceiptRecord,
} from '../types';

export type BulkMode = 'clients' | 'csv';
export type BulkTargetDoc = 'invoice' | 'receipt' | 'both';

export interface BulkRowDraft {
  key: string;
  selected: boolean;
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  clientEmail: string;
  product: string;
  description: string;
  qty: number;
  unit: string;
  price: number;
  discount: number;
  taxRate: number;
  receiptNote: string;
}

/**
 * Increments trailing digits in a reference number template (e.g. "INV/2026/005" + 1 -> "INV/2026/006").
 */
export function incrementDocNumber(startNo: string, offset: number): string {
  const trimmed = startNo.trim();
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) {
    return offset === 0 ? trimmed : `${trimmed}-${offset + 1}`;
  }
  const prefix = match[1];
  const digits = match[2];
  const num = parseInt(digits, 10) + offset;
  return `${prefix}${String(num).padStart(digits.length, '0')}`;
}

export function applyClientPlaceholder(template: string, clientName: string): string {
  return template.replace(/\{klien\}/gi, clientName);
}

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
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parseBulkCsvRows(
  rawText: string,
  clients: ClientRecord[]
): BulkRowDraft[] {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];

  const delimiter = detectDelimiter(trimmed);
  const rows = parseDelimitedRows(trimmed, delimiter);
  if (rows.length === 0) return [];

  const headerLower = rows[0].map((c) => c.toLowerCase().trim());
  const findCol = (aliases: string[]) =>
    headerLower.findIndex((h) => aliases.includes(h));

  const idxClient = findCol(['klien', 'nama', 'nama klien', 'client', 'name']);
  const idxProduct = findCol(['produk', 'product', 'item', 'layanan', 'keterangan']);
  const idxDesc = findCol(['deskripsi', 'description', 'uraian']);
  const idxQty = findCol(['qty', 'jumlah', 'kuantitas']);
  const idxUnit = findCol(['satuan', 'unit']);
  const idxPrice = findCol(['harga', 'nominal', 'price', 'tarif', 'amount']);
  const idxDisc = findCol(['disc', 'diskon', 'discount']);
  const idxTax = findCol(['pajak', 'tax', 'ppn']);

  const hasHeader = idxClient !== -1 || idxProduct !== -1 || idxPrice !== -1;
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const clientMap = new Map(
    clients.map((c) => [c.name.trim().toLowerCase(), c])
  );

  const out: BulkRowDraft[] = [];
  dataRows.forEach((r, rowIdx) => {
    const cName = clampStr(
      r[hasHeader ? (idxClient >= 0 ? idxClient : 0) : 0] || '',
      150
    );
    if (!cName) return;

    const matched = clientMap.get(cName.toLowerCase());
    const prod = clampStr(
      r[hasHeader ? (idxProduct >= 0 ? idxProduct : 1) : 1] || 'Layanan Jasa',
      200
    );
    const desc = clampStr(
      hasHeader && idxDesc >= 0 ? r[idxDesc] || prod : prod,
      500
    );
    const rawQty = parseFloat(
      String(r[hasHeader ? (idxQty >= 0 ? idxQty : 2) : 2] || '1').replace(/[^0-9.-]/g, '')
    );
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const unit = clampStr(
      r[hasHeader ? (idxUnit >= 0 ? idxUnit : 3) : 3] || 'PC',
      30
    );
    const rawPrice = parseFloat(
      String(r[hasHeader ? (idxPrice >= 0 ? idxPrice : 4) : 4] || '0').replace(/[^0-9.-]/g, '')
    );
    const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;
    const rawDisc =
      hasHeader && idxDisc >= 0
        ? parseFloat(String(r[idxDisc] || '0').replace(/[^0-9.-]/g, ''))
        : 0;
    const rawTax =
      hasHeader && idxTax >= 0
        ? parseFloat(String(r[idxTax] || '0').replace(/[^0-9.-]/g, ''))
        : 0;

    out.push({
      key: `csv-${rowIdx}-${cName}`,
      selected: true,
      clientName: cName,
      clientAddress: matched?.address || '',
      clientPhone: matched?.phone || '',
      clientEmail: matched?.email || '',
      product: prod,
      description: desc,
      qty,
      unit: unit || 'PC',
      price,
      discount: Number.isFinite(rawDisc) ? Math.min(100, Math.max(0, rawDisc)) : 0,
      taxRate: Number.isFinite(rawTax) ? Math.min(100, Math.max(0, rawTax)) : 0,
      receiptNote: `Pembayaran ${prod}`,
    });
  });

  return out;
}

export function downloadBulkCsvTemplate(): void {
  const csv = [
    'Klien,Produk,Deskripsi,Qty,Satuan,Harga,Disc,Pajak',
    '"SD Negeri 1 Bedalisodo","Biaya Sewa hosting dan maintenance web app SD Negeri 1 Bedalisodo","Biaya Sewa hosting dan maintenance web app SD Negeri 1 Bedalisodo",1,PC,300000,0,0',
    '"CV Maju Jaya Mandiri","Biaya Maintenance Website Bulanan","Maintenance & Backup Server Oktober 2026",1,Bln,450000,0,0',
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template-bulk-generate.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface GeneratedBulkItem {
  rowKey: string;
  invoice?: InvoiceRecord;
  receipt?: ReceiptRecord;
}

export function buildBulkDocuments(params: {
  rows: BulkRowDraft[];
  targetDoc: BulkTargetDoc;
  ownerId: string;
  businessProfile: BusinessProfile;
  startInvoiceNo: string;
  startReceiptNo: string;
  issueDate: string;
  dueDate: string;
  invoiceStatus: InvoiceStatus;
  notes: string;
}): GeneratedBulkItem[] {
  const {
    rows,
    targetDoc,
    ownerId,
    businessProfile,
    startInvoiceNo,
    startReceiptNo,
    issueDate,
    dueDate,
    invoiceStatus,
    notes,
  } = params;

  const selectedRows = rows.filter((r) => r.selected && r.clientName.trim().length > 0);

  return selectedRows.map((row, idx) => {
    const refNo = incrementDocNumber(startInvoiceNo || 'INV/2026/001', idx);
    const payNo = incrementDocNumber(startReceiptNo || 'PYI/2026/0001', idx);

    const product = clampStr(applyClientPlaceholder(row.product, row.clientName), 200) || 'Layanan Jasa';
    const description = clampStr(applyClientPlaceholder(row.description, row.clientName), 500);
    const itemAmount = calculateInvoiceItemAmount({
      product,
      description,
      qty: row.qty,
      unit: row.unit,
      price: row.price,
      discount: row.discount,
      taxRate: row.taxRate,
    });

    const isPaidWithReceipt = targetDoc === 'both' || invoiceStatus === 'paid';
    const rawItems = [
      {
        product,
        description,
        qty: Math.max(0.01, row.qty),
        unit: row.unit || 'PC',
        price: Math.max(0, row.price),
        discount: Math.min(100, Math.max(0, row.discount)),
        taxRate: Math.min(100, Math.max(0, row.taxRate)),
        amount: itemAmount,
      },
    ];

    const prelimCalc = calculateInvoiceTotals(rawItems, 0, invoiceStatus);
    const finalPaid = isPaidWithReceipt ? prelimCalc.total : 0;
    const calc = calculateInvoiceTotals(
      rawItems,
      finalPaid,
      isPaidWithReceipt ? 'paid' : invoiceStatus
    );

    const invoice: InvoiceRecord | undefined =
      targetDoc === 'invoice' || targetDoc === 'both'
        ? {
            id: `bulk-inv-${idx}`,
            ownerId,
            referenceNo: refNo,
            issueDate,
            dueDate,
            paymentDate: isPaidWithReceipt ? issueDate : '',
            companyName: businessProfile.companyName,
            companyAddress: businessProfile.address,
            companyPhone: businessProfile.phone,
            companyEmail: businessProfile.email,
            clientName: row.clientName,
            clientAddress: row.clientAddress,
            clientPhone: row.clientPhone,
            clientEmail: row.clientEmail,
            items: calc.items,
            subtotal: calc.subtotal,
            taxTotal: calc.taxTotal,
            taxInclusive: calc.taxInclusive,
            total: calc.total,
            paidAmount: calc.paidAmount,
            balanceDue: calc.balanceDue,
            status: calc.status,
            notes,
          }
        : undefined;

    const receiptAmount = Math.max(1, calc.total);
    const paymentForText = clampStr(
      applyClientPlaceholder(row.receiptNote || `Pembayaran ${product}`, row.clientName),
      500
    );

    const receipt: ReceiptRecord | undefined =
      targetDoc === 'receipt' || targetDoc === 'both'
        ? {
            id: `bulk-rec-${idx}`,
            ownerId,
            paymentNo: payNo,
            invoiceNo: targetDoc === 'both' ? refNo : '',
            invoiceId: '',
            receiptDate: issueDate,
            companyName: businessProfile.companyName,
            companyAddress: businessProfile.address,
            companyPhone: businessProfile.phone,
            companyEmail: businessProfile.email,
            receivedFrom: row.clientName,
            amount: receiptAmount,
            amountInWords: terbilangRupiah(receiptAmount),
            paymentFor: paymentForText,
            status: 'issued',
          }
        : undefined;

    return {
      rowKey: row.key,
      invoice,
      receipt,
    };
  });
}
