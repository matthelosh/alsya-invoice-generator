import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Plus,
  Printer,
  ReceiptText,
  Save,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  BusinessProfile,
  ClientRecord,
  InvoiceItem,
  InvoiceRecord,
  InvoiceStatus,
} from '../types';
import {
  calculateInvoiceItemAmount,
  calculateInvoiceTotals,
  formatRp,
  getTodayISO,
} from '../utils/formatters';
import { InvoicePaper } from './InvoicePaper';

interface InvoiceGeneratorProps {
  initialInvoice: InvoiceRecord;
  isEditingExisting: boolean;
  clients: ClientRecord[];
  businessProfile: BusinessProfile;
  isSignedIn: boolean;
  saving: boolean;
  onSave: (draft: InvoiceRecord) => Promise<void>;
  onSaveNewClient: (client: Omit<ClientRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>) => Promise<void>;
  onExportPdf: (invoice: InvoiceRecord) => Promise<void>;
  onPrint: (invoice: InvoiceRecord) => void;
  onIssueReceipt: (invoice: InvoiceRecord) => void;
  onBack: () => void;
}

export function InvoiceGenerator({
  initialInvoice,
  isEditingExisting,
  clients,
  businessProfile,
  isSignedIn,
  saving,
  onSave,
  onSaveNewClient,
  onExportPdf,
  onPrint,
  onIssueReceipt,
  onBack,
}: InvoiceGeneratorProps) {
  const [draft, setDraft] = useState<InvoiceRecord>(initialInvoice);
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');
  const [clientSavedFeedback, setClientSavedFeedback] = useState('');

  const computed = useMemo(() => {
    const calc = calculateInvoiceTotals(draft.items, draft.paidAmount, draft.status);
    return {
      ...draft,
      ...calc,
    };
  }, [draft]);

  const updateField = <K extends keyof InvoiceRecord>(
    key: K,
    value: InvoiceRecord[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleStatusChange = (nextStatus: InvoiceStatus) => {
    setDraft((prev) => {
      const currentTotals = calculateInvoiceTotals(prev.items, prev.paidAmount, prev.status);
      if (nextStatus === 'paid') {
        return {
          ...prev,
          status: 'paid',
          paidAmount: currentTotals.total,
          paymentDate: prev.paymentDate || getTodayISO(),
        };
      }
      if (nextStatus === 'unpaid') {
        return {
          ...prev,
          status: 'unpaid',
          paidAmount: 0,
          paymentDate: '',
        };
      }
      return { ...prev, status: nextStatus };
    });
  };

  const handleMarkPaid = () => {
    handleStatusChange('paid');
  };

  const handleSelectClient = (clientId: string) => {
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      clientName: found.name,
      clientAddress: found.address,
      clientPhone: found.phone,
      clientEmail: found.email,
    }));
  };

  const handleItemChange = (
    idx: number,
    field: keyof InvoiceItem,
    value: string | number
  ) => {
    setDraft((prev) => {
      const nextItems = prev.items.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, [field]: value };
        updated.amount = calculateInvoiceItemAmount(updated);
        return updated;
      });
      return { ...prev, items: nextItems };
    });
  };

  const addItem = () => {
    if (draft.items.length >= 20) return;
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          product: '',
          description: '',
          qty: 1,
          unit: 'PC',
          price: 0,
          discount: 0,
          taxRate: 0,
          amount: 0,
        },
      ],
    }));
  };

  const removeItem = (idx: number) => {
    if (draft.items.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleQuickSaveClient = async () => {
    if (!draft.clientName.trim()) return;
    await onSaveNewClient({
      name: draft.clientName,
      address: draft.clientAddress,
      phone: draft.clientPhone,
      email: draft.clientEmail,
    });
    setClientSavedFeedback('Klien disimpan ke direktori');
    setTimeout(() => setClientSavedFeedback(''), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(computed);
  };

  const isVoid = computed.status === 'void';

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
              {isEditingExisting ? `Edit Invoice ${computed.referenceNo}` : 'Buat Invoice Baru'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile Editor/Preview Switcher */}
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
            onClick={() => onIssueReceipt(computed)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
          >
            <ReceiptText className="w-3.5 h-3.5" />
            Terbitkan Kuitansi
          </button>
          <button
            type="button"
            onClick={() => onPrint(computed)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Langsung
          </button>
          <button
            type="button"
            onClick={() => onExportPdf(computed)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2E608B] bg-[#2E608B]/10 rounded-lg hover:bg-[#2E608B]/15 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          {isSignedIn && !isVoid && (
            <button
              type="submit"
              form="invoice-editor-form"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Invoice'}
            </button>
          )}
        </div>
      </div>

      {/* Split Workspace: Form Left + Live A4 Preview Right */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(420px,500px)_1fr] gap-6 items-start">
        {/* Form Editor */}
        <form
          id="invoice-editor-form"
          onSubmit={handleSubmit}
          className={`bg-white border border-slate-200 rounded-xl p-5 space-y-5 ${
            mobileTab === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Metadata */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              Informasi Dokumen
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  No. Referensi
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.referenceNo}
                  onChange={(e) => updateField('referenceNo', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20 focus:border-[#2E608B]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Dokumen
                </label>
                <select
                  value={computed.status}
                  disabled={isVoid}
                  onChange={(e) => handleStatusChange(e.target.value as InvoiceStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20 focus:border-[#2E608B]"
                >
                  <option value="unpaid">Belum Lunas</option>
                  <option value="partial">Sebagian</option>
                  <option value="paid">Lunas</option>
                  <option value="draft">Draf</option>
                  {isEditingExisting && <option value="void">Dibatalkan</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Invoice
                </label>
                <input
                  type="date"
                  required
                  value={draft.issueDate}
                  onChange={(e) => updateField('issueDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tgl. Jatuh Tempo
                </label>
                <input
                  type="date"
                  required
                  value={draft.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
            </div>
          </div>

          {/* Client Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-semibold text-slate-500">
                Tagihan Untuk (Klien)
              </h3>
              {clients.length > 0 && (
                <select
                  aria-label="Pilih klien tersimpan"
                  defaultValue=""
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className="px-2 py-1 text-[11px] font-medium text-[#2E608B] bg-[#2E608B]/10 rounded-md focus:outline-none max-w-[180px]"
                >
                  <option value="" disabled>
                    Pilih Klien Tersimpan...
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Klien / Instansi
              </label>
              <input
                type="text"
                required
                maxLength={150}
                value={draft.clientName}
                onChange={(e) => updateField('clientName', e.target.value)}
                placeholder="Contoh: SD Negeri 1 Bedalisodo"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20 focus:border-[#2E608B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Klien
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={draft.clientAddress}
                onChange={(e) => updateField('clientAddress', e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20 focus:border-[#2E608B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Telepon Klien
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={draft.clientPhone}
                  onChange={(e) => updateField('clientPhone', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Klien
                </label>
                <input
                  type="email"
                  maxLength={150}
                  value={draft.clientEmail}
                  onChange={(e) => updateField('clientEmail', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
            </div>

            {isSignedIn && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleQuickSaveClient}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2E608B] hover:underline"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Simpan ke Direktori Klien
                </button>
                {clientSavedFeedback && (
                  <span className="text-[11px] font-medium text-emerald-700">
                    {clientSavedFeedback}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-semibold text-slate-500">
                Rincian Item ({draft.items.length}/20)
              </h3>
              <button
                type="button"
                disabled={draft.items.length >= 20}
                onClick={addItem}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E608B] hover:text-[#234B6E] disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Baris
              </button>
            </div>

            <div className="space-y-4">
              {draft.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Item #{idx + 1}
                    </span>
                    {draft.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="text-slate-400 hover:text-rose-700 p-1"
                        title="Hapus baris"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      placeholder="Nama Produk / Layanan"
                      value={item.product}
                      onChange={(e) => handleItemChange(idx, 'product', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#2E608B]"
                    />
                  </div>
                  <div>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder="Deskripsi detail layanan"
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#2E608B]"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={item.qty}
                        onChange={(e) =>
                          handleItemChange(idx, 'qty', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Satuan</label>
                      <input
                        type="text"
                        maxLength={30}
                        value={item.unit}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Harga (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.price}
                        onChange={(e) =>
                          handleItemChange(idx, 'price', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 items-end">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Disc (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={item.discount}
                        onChange={(e) =>
                          handleItemChange(idx, 'discount', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Pajak (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={item.taxRate}
                        onChange={(e) =>
                          handleItemChange(idx, 'taxRate', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="text-right pb-1">
                      <span className="block text-[10px] text-slate-500">Jumlah</span>
                      <span className="text-xs font-mono-num font-semibold text-slate-900">
                        {formatRp(item.amount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payment & Totals */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              Pembayaran & Catatan
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Sudah Dibayar / Lunas (Rp)
                  </label>
                  {!isVoid && computed.total > 0 && computed.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={handleMarkPaid}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline whitespace-nowrap"
                    >
                      Tandai Lunas
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.paidAmount}
                  onChange={(e) =>
                    updateField('paidAmount', parseFloat(e.target.value) || 0)
                  }
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Pelunasan / Stempel
                </label>
                <input
                  type="date"
                  value={draft.paymentDate}
                  onChange={(e) => updateField('paymentDate', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs py-2 border-y border-slate-100">
              <span className="font-medium text-slate-600">Jumlah Tertagih</span>
              <span className="font-mono-num font-bold text-slate-900">
                {formatRp(computed.balanceDue)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                value={draft.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Nomor rekening pembayaran atau instruksi khusus..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
          </div>

          {!isSignedIn && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Masuk dengan Google di pojok kanan atas untuk menyimpan invoice ini ke riwayat database. Export PDF dan cetak langsung sudah aktif.
            </p>
          )}
        </form>

        {/* Live Paper Preview */}
        <div
          className={`bg-slate-200/70 border border-slate-200 rounded-xl p-3 sm:p-6 overflow-x-auto ${
            mobileTab === 'editor' ? 'hidden xl:block' : 'block'
          }`}
        >
          <InvoicePaper
            invoice={computed}
            logoType={businessProfile.logoType}
            customLogoDataUrl={businessProfile.customLogoDataUrl}
          />
        </div>
      </div>
    </div>
  );
}
