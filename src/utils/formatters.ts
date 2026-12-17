import type { InvoiceItem, InvoiceStatus } from '../types';

/**
 * Formats numbers as 300,000.00 (matching the exact PDF example style)
 */
export function formatNumberEN(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatRp(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  if (num < 0) {
    return `Rp (${formatNumberEN(Math.abs(num))})`;
  }
  return `Rp ${formatNumberEN(num)}`;
}

export function formatRpCompact(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * YYYY-MM-DD -> DD/MM/YYYY
 */
export function formatDateSlash(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * YYYY-MM-DD -> "5 Nov, 2026" (for Invoice payment date)
 */
export function formatDateDayMonthYear(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return isoDate;
  return `${day} ${MONTHS_SHORT[monthIdx]}, ${year}`;
}

/**
 * YYYY-MM-DD -> "Oct 12, 2026" (for Kuitansi signature date)
 */
export function formatDateMonthDayYear(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return isoDate;
  return `${MONTHS_SHORT[monthIdx]} ${day}, ${year}`;
}

const SATUAN = [
  '', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima',
  'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas',
];

function terbilangInt(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num === 0) return '';
  if (num < 12) return SATUAN[num];
  if (num < 20) return `${terbilangInt(num - 10)} Belas`;
  if (num < 100) {
    const puluh = Math.floor(num / 10);
    const sisa = num % 10;
    return `${SATUAN[puluh]} Puluh${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 200) {
    const sisa = num - 100;
    return `Seratus${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 1000) {
    const ratus = Math.floor(num / 100);
    const sisa = num % 100;
    return `${SATUAN[ratus]} Ratus${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 2000) {
    const sisa = num - 1000;
    return `Seribu${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 1_000_000) {
    const ribu = Math.floor(num / 1000);
    const sisa = num % 1000;
    return `${terbilangInt(ribu)} Ribu${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000) {
    const juta = Math.floor(num / 1_000_000);
    const sisa = num % 1_000_000;
    return `${terbilangInt(juta)} Juta${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (num < 1_000_000_000_000) {
    const milyar = Math.floor(num / 1_000_000_000);
    const sisa = num % 1_000_000_000;
    return `${terbilangInt(milyar)} Miliar${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  const triliun = Math.floor(num / 1_000_000_000_000);
  const sisa = num % 1_000_000_000_000;
  return `${terbilangInt(triliun)} Triliun${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
}

export function terbilangRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Nol Rupiah';
  const rounded = Math.round(amount);
  return `${terbilangInt(rounded).replace(/\s+/g, ' ').trim()} Rupiah`;
}

export function calculateInvoiceItemAmount(item: Omit<InvoiceItem, 'amount'>): number {
  const qty = Math.max(0, Number(item.qty) || 0);
  const price = Math.max(0, Number(item.price) || 0);
  const discount = Math.min(100, Math.max(0, Number(item.discount) || 0));
  const gross = qty * price;
  const afterDiscount = gross * (1 - discount / 100);
  return Math.round(afterDiscount * 100) / 100;
}

export function calculateInvoiceTotals(
  rawItems: InvoiceItem[],
  rawPaidAmount: number,
  currentStatus: InvoiceStatus
) {
  const items = rawItems.slice(0, 20).map((it) => {
    const amount = calculateInvoiceItemAmount(it);
    return {
      ...it,
      qty: Math.max(0.01, Number(it.qty) || 1),
      price: Math.max(0, Number(it.price) || 0),
      discount: Math.min(100, Math.max(0, Number(it.discount) || 0)),
      taxRate: Math.min(100, Math.max(0, Number(it.taxRate) || 0)),
      amount,
    };
  });

  const subtotal = Math.round(items.reduce((acc, it) => acc + it.amount, 0) * 100) / 100;
  const taxTotal =
    Math.round(
      items.reduce((acc, it) => acc + it.amount * (it.taxRate / 100), 0) * 100
    ) / 100;
  const taxInclusive = 0;
  const total = Math.round((subtotal + taxTotal) * 100) / 100;
  const paidAmount = Math.min(total, Math.max(0, Number(rawPaidAmount) || 0));
  const balanceDue = Math.max(0, Math.round((total - paidAmount) * 100) / 100);

  let status: InvoiceStatus = currentStatus;
  if (currentStatus !== 'void' && currentStatus !== 'draft') {
    if (total > 0 && balanceDue === 0) {
      status = 'paid';
    } else if (paidAmount > 0 && balanceDue > 0) {
      status = 'partial';
    } else {
      status = 'unpaid';
    }
  }

  return {
    items,
    subtotal,
    taxTotal,
    taxInclusive,
    total,
    paidAmount,
    balanceDue,
    status,
  };
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return getTodayISO();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const day = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function clampStr(val: string, maxLen: number): string {
  return (val ?? '').toString().trim().slice(0, maxLen);
}

export function generateNextDocNumber(
  prefix: 'INV' | 'PYI',
  existingNumbers: string[]
): string {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}/${year}/(\\d+)$`);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = num.match(pattern);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(prefix === 'PYI' ? 4 : 3, '0');
  return `${prefix}/${year}/${nextSeq}`;
}
