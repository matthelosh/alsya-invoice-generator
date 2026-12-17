import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  Eye,
  FilePlus2,
  Pencil,
  ReceiptText,
  Search,
  Trash2,
} from 'lucide-react';
import type { InvoiceRecord, InvoiceStatus, ReceiptRecord } from '../types';
import { formatDateSlash, formatRpCompact } from '../utils/formatters';

interface DashboardViewProps {
  invoices: InvoiceRecord[];
  receipts: ReceiptRecord[];
  loading: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSeedSample: () => void;
  seeding: boolean;
  onCreateInvoice: () => void;
  onCreateReceipt: () => void;
  onEditInvoice: (inv: InvoiceRecord) => void;
  onEditReceipt: (rec: ReceiptRecord) => void;
  onIssueReceiptFromInvoice: (inv: InvoiceRecord) => void;
  onPreviewDocument: (doc: { type: 'invoice'; data: InvoiceRecord } | { type: 'receipt'; data: ReceiptRecord }) => void;
  onExportInvoicePdf: (inv: InvoiceRecord) => void;
  onExportReceiptPdf: (rec: ReceiptRecord) => void;
  onDeleteInvoice: (inv: InvoiceRecord) => void;
  onDeleteReceipt: (rec: ReceiptRecord) => void;
}

type TypeFilter = 'all' | 'invoice' | 'receipt';

interface UnifiedRow {
  id: string;
  kind: 'invoice' | 'receipt';
  number: string;
  date: string;
  party: string;
  summary: string;
  amount: number;
  balanceDue?: number;
  status: string;
  createdAtMs: number;
  rawInvoice?: InvoiceRecord;
  rawReceipt?: ReceiptRecord;
}

function getStatusDisplay(kind: 'invoice' | 'receipt', status: string) {
  if (kind === 'receipt') {
    if (status === 'void') {
      return { label: 'Dibatalkan', colorClass: 'text-rose-700' };
    }
    return { label: 'Terbit', colorClass: 'text-emerald-700' };
  }

  switch (status as InvoiceStatus) {
    case 'paid':
      return { label: 'Lunas', colorClass: 'text-emerald-700' };
    case 'partial':
      return { label: 'Sebagian', colorClass: 'text-amber-700' };
    case 'unpaid':
      return { label: 'Belum Lunas', colorClass: 'text-amber-700' };
    case 'void':
      return { label: 'Dibatalkan', colorClass: 'text-rose-700' };
    default:
      return { label: 'Draf', colorClass: 'text-slate-600' };
  }
}

export function DashboardView({
  invoices,
  receipts,
  loading,
  isSignedIn,
  onSignIn,
  onSeedSample,
  seeding,
  onCreateInvoice,
  onCreateReceipt,
  onEditInvoice,
  onEditReceipt,
  onIssueReceiptFromInvoice,
  onPreviewDocument,
  onExportInvoicePdf,
  onExportReceiptPdf,
  onDeleteInvoice,
  onDeleteReceipt,
}: DashboardViewProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const metrics = useMemo(() => {
    const activeInvoices = invoices.filter((i) => i.status !== 'void');
    const activeReceipts = receipts.filter((r) => r.status !== 'void');
    const totalBilled = activeInvoices.reduce((acc, i) => acc + i.total, 0);
    const totalOutstanding = activeInvoices.reduce((acc, i) => acc + i.balanceDue, 0);
    const totalReceived = activeReceipts.reduce((acc, r) => acc + r.amount, 0);
    const paidFromInvoices = activeInvoices.reduce((acc, i) => acc + i.paidAmount, 0);

    return {
      totalBilled,
      totalReceived: Math.max(totalReceived, paidFromInvoices),
      totalOutstanding,
      invoiceCount: activeInvoices.length,
      receiptCount: activeReceipts.length,
    };
  }, [invoices, receipts]);

  const unifiedRows = useMemo<UnifiedRow[]>(() => {
    const invRows: UnifiedRow[] = invoices.map((inv) => ({
      id: `inv-${inv.id}`,
      kind: 'invoice',
      number: inv.referenceNo,
      date: inv.issueDate,
      party: inv.clientName,
      summary: inv.items[0]?.product || 'Tagihan Invoice',
      amount: inv.total,
      balanceDue: inv.balanceDue,
      status: inv.status,
      createdAtMs: inv.createdAtMs || Date.parse(inv.issueDate) || 0,
      rawInvoice: inv,
    }));

    const recRows: UnifiedRow[] = receipts.map((rec) => ({
      id: `rec-${rec.id}`,
      kind: 'receipt',
      number: rec.paymentNo,
      date: rec.receiptDate,
      party: rec.receivedFrom,
      summary: rec.invoiceNo ? `Ref: ${rec.invoiceNo} · ${rec.paymentFor}` : rec.paymentFor,
      amount: rec.amount,
      status: rec.status,
      createdAtMs: rec.createdAtMs || Date.parse(rec.receiptDate) || 0,
      rawReceipt: rec,
    }));

    return [...invRows, ...recRows].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [invoices, receipts]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (typeFilter !== 'all' && row.kind !== typeFilter) return false;
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.number.toLowerCase().includes(q) ||
        row.party.toLowerCase().includes(q) ||
        row.summary.toLowerCase().includes(q)
      );
    });
  }, [unifiedRows, typeFilter, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Guest Sync Callout when not signed in */}
      {!isSignedIn && (
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Mode Pratinjau Lokal Aktif
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Anda dapat mencoba membuat, mencetak, dan mengekspor PDF sekarang. Masuk dengan Google untuk menyimpan riwayat invoice, kuitansi, dan direktori klien secara permanen di database.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors whitespace-nowrap shrink-0"
          >
            Masuk dengan Google
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip (Single Container with Hairline Dividers) */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Tagihan Invoice</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatRpCompact(metrics.totalBilled)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.invoiceCount} invoice aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Pembayaran Masuk</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono-num">
            {formatRpCompact(metrics.totalReceived)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.receiptCount} kuitansi diterbitkan
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sisa Belum Tertagih</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 font-mono-num">
            {formatRpCompact(metrics.totalOutstanding)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Menunggu pelunasan
          </p>
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Buat Dokumen Cepat</p>
            <p className="mt-1 text-xs text-slate-600">
              Terbitkan invoice baru atau catat kuitansi pembayaran.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCreateInvoice}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Invoice
            </button>
            <button
              type="button"
              onClick={onCreateReceipt}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              Kuitansi
            </button>
          </div>
        </div>
      </div>

      {/* Transaction History Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900 mr-2">
              Riwayat Transaksi
            </h2>

            {/* Segmented Type Filter */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'invoice', label: 'Invoice' },
                  { id: 'receipt', label: 'Kuitansi' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter status transaksi"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            >
              <option value="all">Semua Status</option>
              <option value="paid">Lunas</option>
              <option value="unpaid">Belum Lunas</option>
              <option value="partial">Sebagian</option>
              <option value="draft">Draf</option>
              <option value="issued">Kuitansi Terbit</option>
              <option value="void">Dibatalkan</option>
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor, klien, atau keterangan..."
              className="w-full pl-9 pr-3 py-2 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20 focus:border-[#2E608B]"
            />
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-11 bg-slate-100 rounded-lg animate-pulse"
              />
            ))}
          </div>
        ) : filteredRows.length === 0 ? (
          /* Empty State */
          <div className="px-6 py-14 text-center max-w-md mx-auto space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {unifiedRows.length === 0
                ? 'Belum ada riwayat transaksi tersimpan'
                : 'Tidak ada transaksi yang cocok dengan filter'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {unifiedRows.length === 0
                ? 'Mulai buat invoice atau kuitansi pertama Anda, atau muat data contoh Alsya Sederhana (INV/2018/005 & PYI/2026/0012).'
                : 'Ubah kata kunci pencarian atau pilih status lain untuk melihat transaksi.'}
            </p>
            {unifiedRows.length === 0 && (
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onCreateInvoice}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors whitespace-nowrap"
                >
                  Buat Invoice Pertama
                </button>
                {isSignedIn && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={onSeedSample}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    <Database className="w-3.5 h-3.5" />
                    {seeding ? 'Memuat Contoh...' : 'Muat Data Contoh Alsya'}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-5">Dokumen</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Klien / Pihak</th>
                    <th className="py-3 px-4">Keterangan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredRows.map((row) => {
                    const st = getStatusDisplay(row.kind, row.status);
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50/90 transition-colors"
                      >
                        <td className="py-3 px-5 whitespace-nowrap">
                          <div className="font-mono-num font-semibold text-slate-900">
                            {row.number}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.kind === 'invoice' ? 'Invoice' : 'Kuitansi'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-600 whitespace-nowrap">
                          {formatDateSlash(row.date)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800 max-w-[180px] truncate">
                          {row.party}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-[260px] truncate">
                          {row.summary}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`font-semibold ${st.colorClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {formatRpCompact(row.amount)}
                          {row.kind === 'invoice' &&
                            typeof row.balanceDue === 'number' &&
                            row.balanceDue > 0 &&
                            row.status !== 'void' && (
                              <div className="text-[11px] font-normal text-amber-700">
                                Sisa {formatRpCompact(row.balanceDue)}
                              </div>
                            )}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title="Pratinjau & Cetak"
                              onClick={() =>
                                row.kind === 'invoice' && row.rawInvoice
                                  ? onPreviewDocument({ type: 'invoice', data: row.rawInvoice })
                                  : row.rawReceipt &&
                                    onPreviewDocument({ type: 'receipt', data: row.rawReceipt })
                              }
                              className="p-1.5 text-slate-600 hover:text-[#2E608B] hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Export PDF"
                              onClick={() =>
                                row.kind === 'invoice' && row.rawInvoice
                                  ? onExportInvoicePdf(row.rawInvoice)
                                  : row.rawReceipt && onExportReceiptPdf(row.rawReceipt)
                              }
                              className="p-1.5 text-slate-600 hover:text-[#2E608B] hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            {row.kind === 'invoice' &&
                              row.rawInvoice &&
                              row.rawInvoice.status !== 'paid' &&
                              row.rawInvoice.status !== 'void' && (
                                <button
                                  type="button"
                                  title="Buat Kuitansi Pembayaran"
                                  onClick={() => onIssueReceiptFromInvoice(row.rawInvoice!)}
                                  className="px-2 py-1 text-[11px] font-semibold text-[#2E608B] bg-[#2E608B]/10 hover:bg-[#2E608B]/15 rounded-md transition-colors"
                                >
                                  + Kuitansi
                                </button>
                              )}
                            {row.status !== 'void' && (
                              <button
                                type="button"
                                title="Edit Dokumen"
                                onClick={() =>
                                  row.kind === 'invoice' && row.rawInvoice
                                    ? onEditInvoice(row.rawInvoice)
                                    : row.rawReceipt && onEditReceipt(row.rawReceipt)
                                }
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Hapus Dokumen"
                              onClick={() =>
                                row.kind === 'invoice' && row.rawInvoice
                                  ? onDeleteInvoice(row.rawInvoice)
                                  : row.rawReceipt && onDeleteReceipt(row.rawReceipt)
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredRows.map((row) => {
                const st = getStatusDisplay(row.kind, row.status);
                return (
                  <div key={row.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono-num font-semibold text-slate-900">
                          {row.number}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {row.kind === 'invoice' ? 'Invoice' : 'Kuitansi'} ·{' '}
                          {formatDateSlash(row.date)} ·{' '}
                          <span className={`font-semibold ${st.colorClass}`}>{st.label}</span>
                        </div>
                      </div>
                      <div className="text-right font-mono-num text-sm font-bold text-slate-900">
                        {formatRpCompact(row.amount)}
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 font-medium">{row.party}</div>
                    <div className="text-xs text-slate-500 line-clamp-2">{row.summary}</div>

                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          row.kind === 'invoice' && row.rawInvoice
                            ? onPreviewDocument({ type: 'invoice', data: row.rawInvoice })
                            : row.rawReceipt &&
                              onPreviewDocument({ type: 'receipt', data: row.rawReceipt })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md"
                      >
                        Lihat & Cetak
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          row.kind === 'invoice' && row.rawInvoice
                            ? onExportInvoicePdf(row.rawInvoice)
                            : row.rawReceipt && onExportReceiptPdf(row.rawReceipt)
                        }
                        className="px-2.5 py-1.5 text-xs font-medium text-[#2E608B] bg-[#2E608B]/10 rounded-md"
                      >
                        PDF
                      </button>
                      {row.kind === 'invoice' &&
                        row.rawInvoice &&
                        row.rawInvoice.status !== 'paid' &&
                        row.rawInvoice.status !== 'void' && (
                          <button
                            type="button"
                            onClick={() => onIssueReceiptFromInvoice(row.rawInvoice!)}
                            className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-md"
                          >
                            + Kuitansi
                          </button>
                        )}
                      {row.status !== 'void' && (
                        <button
                          type="button"
                          onClick={() =>
                            row.kind === 'invoice' && row.rawInvoice
                              ? onEditInvoice(row.rawInvoice)
                              : row.rawReceipt && onEditReceipt(row.rawReceipt)
                          }
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-md"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
