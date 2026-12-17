import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Printer,
  RefreshCw,
  Save,
} from 'lucide-react';
import type {
  BusinessProfile,
  ClientRecord,
  InvoiceRecord,
  ReceiptRecord,
  ReceiptStatus,
} from '../types';
import { terbilangRupiah } from '../utils/formatters';
import { ReceiptPaper } from './ReceiptPaper';

interface ReceiptGeneratorProps {
  initialReceipt: ReceiptRecord;
  isEditingExisting: boolean;
  invoices: InvoiceRecord[];
  clients: ClientRecord[];
  businessProfile: BusinessProfile;
  isSignedIn: boolean;
  saving: boolean;
  onSave: (draft: ReceiptRecord, linkedInvoice: InvoiceRecord | null) => Promise<void>;
  onExportPdf: (receipt: ReceiptRecord) => Promise<void>;
  onPrint: (receipt: ReceiptRecord) => void;
  onBack: () => void;
}

export function ReceiptGenerator({
  initialReceipt,
  isEditingExisting,
  invoices,
  clients,
  businessProfile,
  isSignedIn,
  saving,
  onSave,
  onExportPdf,
  onPrint,
  onBack,
}: ReceiptGeneratorProps) {
  const [draft, setDraft] = useState<ReceiptRecord>(initialReceipt);
  const [autoTerbilang, setAutoTerbilang] = useState(true);
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');

  const availableInvoices = invoices.filter((i) => i.status !== 'void');
  const linkedInvoice =
    availableInvoices.find((i) => i.id === draft.invoiceId) || null;

  const updateField = <K extends keyof ReceiptRecord>(
    key: K,
    value: ReceiptRecord[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleAmountChange = (val: number) => {
    const clean = Math.max(0, val);
    setDraft((prev) => ({
      ...prev,
      amount: clean,
      amountInWords: autoTerbilang ? terbilangRupiah(clean) : prev.amountInWords,
    }));
  };

  const handleLinkInvoice = (invoiceId: string) => {
    if (!invoiceId) {
      setDraft((prev) => ({ ...prev, invoiceId: '', invoiceNo: '' }));
      return;
    }
    const inv = availableInvoices.find((i) => i.id === invoiceId);
    if (!inv) return;
    const payAmount = inv.balanceDue > 0 ? inv.balanceDue : inv.total;
    const itemDesc = inv.items[0]?.product || '';
    setDraft((prev) => ({
      ...prev,
      invoiceId: inv.id,
      invoiceNo: inv.referenceNo,
      receivedFrom: inv.clientName,
      amount: payAmount,
      amountInWords: terbilangRupiah(payAmount),
      paymentFor: itemDesc
        ? `Pembayaran ${itemDesc}`
        : `Pembayaran Invoice ${inv.referenceNo}`,
    }));
    setAutoTerbilang(true);
  };

  const handleSelectClient = (clientId: string) => {
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    updateField('receivedFrom', found.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(draft, isEditingExisting ? null : linkedInvoice);
  };

  const isVoid = draft.status === 'void';

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali
          </button>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {isEditingExisting
                ? `Edit Kuitansi ${draft.paymentNo}`
                : 'Buat Kuitansi Pembayaran'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex xl:hidden items-center gap-1 p-1 bg-slate-100 rounded-lg mr-1">
            <button
              type="button"
              onClick={() => setMobileTab('editor')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${
                mobileTab === 'editor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Form
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('preview')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${
                mobileTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pratinjau
            </button>
          </div>

          <button
            type="button"
            onClick={() => onPrint(draft)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Langsung
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(draft)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2E608B] bg-[#2E608B]/10 rounded-lg hover:bg-[#2E608B]/15 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          {isSignedIn && !isVoid && (
            <button
              type="submit"
              form="receipt-editor-form"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Kuitansi'}
            </button>
          )}
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(380px,460px)_1fr] gap-6 items-start">
        <form
          id="receipt-editor-form"
          onSubmit={handleSubmit}
          className={`bg-white border border-slate-200 rounded-xl p-5 space-y-4 ${
            mobileTab === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Link to Invoice */}
          {!isEditingExisting && availableInvoices.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hubungkan ke Invoice (Opsional)
              </label>
              <select
                value={draft.invoiceId}
                onChange={(e) => handleLinkInvoice(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              >
                <option value="">-- Kuitansi Mandiri (Tanpa Link Invoice) --</option>
                {availableInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.referenceNo} · {inv.clientName} (
                    {inv.balanceDue > 0 ? `Sisa Rp ${inv.balanceDue.toLocaleString('id-ID')}` : 'Lunas'})
                  </option>
                ))}
              </select>
              {linkedInvoice && (
                <p className="mt-1 text-[11px] text-emerald-700">
                  Menyimpan kuitansi ini otomatis memperbarui status pembayaran {linkedInvoice.referenceNo}.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment No.
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={draft.paymentNo}
                onChange={(e) => updateField('paymentNo', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Invoice No.
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.invoiceNo}
                onChange={(e) => updateField('invoiceNo', e.target.value)}
                placeholder="INV/2026/001"
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Kuitansi
              </label>
              <input
                type="date"
                required
                value={draft.receiptDate}
                onChange={(e) => updateField('receiptDate', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={draft.status}
                disabled={isVoid}
                onChange={(e) => updateField('status', e.target.value as ReceiptStatus)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              >
                <option value="issued">Terbit</option>
                {isEditingExisting && <option value="void">Dibatalkan</option>}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Terima Dari
              </label>
              {clients.length > 0 && (
                <select
                  aria-label="Pilih dari klien tersimpan"
                  defaultValue=""
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className="text-[11px] font-medium text-[#2E608B] bg-transparent focus:outline-none max-w-[160px]"
                >
                  <option value="" disabled>
                    Isi dari Klien...
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input
              type="text"
              required
              maxLength={150}
              value={draft.receivedFrom}
              onChange={(e) => updateField('receivedFrom', e.target.value)}
              placeholder="Nama penyetor / instansi"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Jumlah Nominal (Rp)
            </label>
            <input
              type="number"
              required
              min={1}
              step="any"
              value={draft.amount}
              onChange={(e) => handleAmountChange(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-xs font-mono-num font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Banyaknya Uang (Terbilang)
              </label>
              <button
                type="button"
                onClick={() => {
                  setAutoTerbilang(true);
                  updateField('amountInWords', terbilangRupiah(draft.amount));
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E608B] hover:underline"
              >
                <RefreshCw className="w-3 h-3" />
                Otomatis
              </button>
            </div>
            <input
              type="text"
              required
              maxLength={400}
              value={draft.amountInWords}
              onChange={(e) => {
                setAutoTerbilang(false);
                updateField('amountInWords', e.target.value);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Untuk Pembayaran
            </label>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={draft.paymentFor}
              onChange={(e) => updateField('paymentFor', e.target.value)}
              placeholder="Contoh: Pembayaran biaya hosting dan maintenance web app Bulan Oktober 2026"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>

          {!isSignedIn && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Masuk dengan Google di pojok kanan atas untuk menyimpan kuitansi ke database. Export PDF dan cetak langsung sudah tersedia.
            </p>
          )}
        </form>

        {/* Live Landscape Receipt Preview */}
        <div
          className={`bg-slate-200/70 border border-slate-200 rounded-xl p-3 sm:p-6 overflow-x-auto ${
            mobileTab === 'editor' ? 'hidden xl:block' : 'block'
          }`}
        >
          <ReceiptPaper
            receipt={draft}
            logoType={businessProfile.logoType}
            customLogoDataUrl={businessProfile.customLogoDataUrl}
          />
        </div>
      </div>
    </div>
  );
}
