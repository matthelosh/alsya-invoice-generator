import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  Layers,
  Printer,
  Save,
  Search,
  Square,
  Upload,
} from 'lucide-react';
import type {
  BusinessProfile,
  ClientRecord,
  InvoiceRecord,
  InvoiceStatus,
  ReceiptRecord,
} from '../types';
import {
  addDaysISO,
  formatRpCompact,
  generateNextDocNumber,
  getTodayISO,
} from '../utils/formatters';
import {
  buildBulkDocuments,
  downloadBulkCsvTemplate,
  parseBulkCsvRows,
  type BulkMode,
  type BulkRowDraft,
  type BulkTargetDoc,
} from '../utils/bulkGenerator';

interface BulkGeneratorViewProps {
  clients: ClientRecord[];
  existingInvoices: InvoiceRecord[];
  existingReceipts: ReceiptRecord[];
  businessProfile: BusinessProfile;
  ownerId: string;
  isSignedIn: boolean;
  saving: boolean;
  onSaveBulk: (items: {
    invoices: InvoiceRecord[];
    receipts: ReceiptRecord[];
  }) => Promise<void>;
  onExportBulkInvoicesPdf: (invoices: InvoiceRecord[]) => Promise<void>;
  onExportBulkReceiptsPdf: (receipts: ReceiptRecord[]) => Promise<void>;
  onPrintBulkInvoices: (invoices: InvoiceRecord[]) => void;
  onPrintBulkReceipts: (receipts: ReceiptRecord[]) => void;
  onGoToClients: () => void;
}

export function BulkGeneratorView({
  clients,
  existingInvoices,
  existingReceipts,
  businessProfile,
  ownerId,
  isSignedIn,
  saving,
  onSaveBulk,
  onExportBulkInvoicesPdf,
  onExportBulkReceiptsPdf,
  onPrintBulkInvoices,
  onPrintBulkReceipts,
  onGoToClients,
}: BulkGeneratorViewProps) {
  const [mode, setMode] = useState<BulkMode>('clients');
  const [targetDoc, setTargetDoc] = useState<BulkTargetDoc>('both');

  const today = getTodayISO();
  const [startInvoiceNo, setStartInvoiceNo] = useState(() =>
    generateNextDocNumber(
      'INV',
      existingInvoices.map((i) => i.referenceNo)
    )
  );
  const [startReceiptNo, setStartReceiptNo] = useState(() =>
    generateNextDocNumber(
      'PYI',
      existingReceipts.map((r) => r.paymentNo)
    )
  );
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(() => addDaysISO(today, 10));
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('unpaid');
  const [notes, setNotes] = useState('');

  // Shared template for "clients" mode
  const [productTemplate, setProductTemplate] = useState(
    'Biaya Sewa hosting dan maintenance web app {klien}'
  );
  const [descTemplate, setDescTemplate] = useState(
    'Biaya Sewa hosting dan maintenance web app {klien}'
  );
  const [receiptForTemplate, setReceiptForTemplate] = useState(
    'Pembayaran biaya hosting dan maintenance web app {klien}'
  );
  const [defaultQty, setDefaultQty] = useState(1);
  const [defaultUnit, setDefaultUnit] = useState('PC');
  const [defaultPrice, setDefaultPrice] = useState(300000);
  const [defaultDisc, setDefaultDisc] = useState(0);
  const [defaultTax, setDefaultTax] = useState(0);

  // Client selection & per-client price overrides
  const [clientSearch, setClientSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    clients.forEach((c) => {
      init[c.id] = true;
    });
    return init;
  });
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});

  // CSV mode state
  const [csvRawText, setCsvRawText] = useState('');
  const [csvOverrides, setCsvOverrides] = useState<
    Record<string, { selected?: boolean; price?: number }>
  >({});

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const csvParsedRows = useMemo(
    () => parseBulkCsvRows(csvRawText, clients),
    [csvRawText, clients]
  );

  const activeDraftRows: BulkRowDraft[] = useMemo(() => {
    if (mode === 'csv') {
      return csvParsedRows.map((row) => ({
        ...row,
        selected: csvOverrides[row.key]?.selected ?? row.selected,
        price: csvOverrides[row.key]?.price ?? row.price,
      }));
    }

    return clients.map((c) => ({
      key: c.id,
      selected: Boolean(selectedIds[c.id]),
      clientName: c.name,
      clientAddress: c.address,
      clientPhone: c.phone,
      clientEmail: c.email,
      product: productTemplate,
      description: descTemplate,
      qty: defaultQty,
      unit: defaultUnit,
      price: priceOverrides[c.id] ?? defaultPrice,
      discount: defaultDisc,
      taxRate: defaultTax,
      receiptNote: receiptForTemplate,
    }));
  }, [
    mode,
    csvParsedRows,
    csvOverrides,
    clients,
    selectedIds,
    productTemplate,
    descTemplate,
    defaultQty,
    defaultUnit,
    priceOverrides,
    defaultPrice,
    defaultDisc,
    defaultTax,
    receiptForTemplate,
  ]);

  const generated = useMemo(
    () =>
      buildBulkDocuments({
        rows: activeDraftRows,
        targetDoc,
        ownerId,
        businessProfile,
        startInvoiceNo,
        startReceiptNo,
        issueDate,
        dueDate,
        invoiceStatus,
        notes,
      }),
    [
      activeDraftRows,
      targetDoc,
      ownerId,
      businessProfile,
      startInvoiceNo,
      startReceiptNo,
      issueDate,
      dueDate,
      invoiceStatus,
      notes,
    ]
  );

  const generatedInvoices = useMemo(
    () =>
      generated
        .map((g) => g.invoice)
        .filter((inv): inv is InvoiceRecord => Boolean(inv)),
    [generated]
  );

  const generatedReceipts = useMemo(
    () =>
      generated
        .map((g) => g.receipt)
        .filter((rec): rec is ReceiptRecord => Boolean(rec)),
    [generated]
  );

  const totalBatchNominal = useMemo(() => {
    if (generatedInvoices.length > 0) {
      return generatedInvoices.reduce((acc, inv) => acc + inv.total, 0);
    }
    return generatedReceipts.reduce((acc, rec) => acc + rec.amount, 0);
  }, [generatedInvoices, generatedReceipts]);

  const toggleAllClients = (checked: boolean) => {
    const next: Record<string, boolean> = { ...selectedIds };
    filteredClients.forEach((c) => {
      next[c.id] = checked;
    });
    setSelectedIds(next);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvRawText(String(reader.result || ''));
      setCsvOverrides({});
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleSaveAll = async () => {
    if (generated.length === 0) return;
    await onSaveBulk({
      invoices: generatedInvoices,
      receipts: generatedReceipts,
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Source Mode */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('clients')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'clients'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dari Direktori Klien
            </button>
            <button
              type="button"
              onClick={() => setMode('csv')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'csv'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dari CSV / Excel
            </button>
          </div>

          {/* Target Document Kind */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'both', label: 'Invoice + Kuitansi' },
                { id: 'invoice', label: 'Invoice Saja' },
                { id: 'receipt', label: 'Kuitansi Saja' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTargetDoc(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  targetDoc === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {generatedInvoices.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onPrintBulkInvoices(generatedInvoices)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Invoice ({generatedInvoices.length})
              </button>
              <button
                type="button"
                onClick={() => onExportBulkInvoicesPdf(generatedInvoices)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2E608B] bg-[#2E608B]/10 rounded-lg hover:bg-[#2E608B]/15 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                PDF Invoice
              </button>
            </>
          )}
          {generatedReceipts.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onPrintBulkReceipts(generatedReceipts)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Kuitansi ({generatedReceipts.length})
              </button>
              <button
                type="button"
                onClick={() => onExportBulkReceiptsPdf(generatedReceipts)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                PDF Kuitansi
              </button>
            </>
          )}
          <button
            type="button"
            disabled={generated.length === 0 || saving}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving
              ? 'Menyimpan...'
              : isSignedIn
              ? `Simpan Semua (${generated.length})`
              : `Tambahkan ke Sesi (${generated.length})`}
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[440px_1fr] gap-6 items-start">
        {/* Left Configuration Column */}
        <div className="space-y-5">
          {/* Numbering & Dates */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 border-b border-slate-100 pb-2">
              Penomoran Otomatis & Tanggal
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {(targetDoc === 'invoice' || targetDoc === 'both') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Awal No. Invoice
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={startInvoiceNo}
                    onChange={(e) => setStartInvoiceNo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                  />
                </div>
              )}
              {(targetDoc === 'receipt' || targetDoc === 'both') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Awal No. Kuitansi
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={startReceiptNo}
                    onChange={(e) => setStartReceiptNo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Terbit
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg"
                />
              </div>
              {(targetDoc === 'invoice' || targetDoc === 'both') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tgl. Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num border border-slate-200 rounded-lg"
                  />
                </div>
              )}
              {targetDoc === 'invoice' && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Awal Invoice
                  </label>
                  <select
                    value={invoiceStatus}
                    onChange={(e) => setInvoiceStatus(e.target.value as InvoiceStatus)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="unpaid">Belum Lunas</option>
                    <option value="paid">Lunas</option>
                    <option value="draft">Draf</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {mode === 'clients' ? (
            <>
              {/* Shared Item Template */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-semibold text-slate-500">
                    Template Item & Nominal
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Gunakan <span className="font-mono-num font-semibold text-slate-700">{'{klien}'}</span> untuk menyisipkan nama klien otomatis.
                  </p>
                </div>

                {(targetDoc === 'invoice' || targetDoc === 'both') && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Produk / Tagihan
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={productTemplate}
                        onChange={(e) => setProductTemplate(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Deskripsi Invoice
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={descTemplate}
                        onChange={(e) => setDescTemplate(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                      />
                    </div>
                  </>
                )}

                {(targetDoc === 'receipt' || targetDoc === 'both') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Keterangan Kuitansi (Untuk pembayaran)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={receiptForTemplate}
                      onChange={(e) => setReceiptForTemplate(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Qty</label>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      value={defaultQty}
                      onChange={(e) => setDefaultQty(parseFloat(e.target.value) || 1)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Satuan</label>
                    <input
                      type="text"
                      maxLength={30}
                      value={defaultUnit}
                      onChange={(e) => setDefaultUnit(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Harga (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={defaultPrice}
                      onChange={(e) => setDefaultPrice(parseFloat(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                {(targetDoc === 'invoice' || targetDoc === 'both') && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Disc (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={defaultDisc}
                        onChange={(e) => setDefaultDisc(parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Pajak (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={defaultTax}
                        onChange={(e) => setDefaultTax(parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {(targetDoc === 'invoice' || targetDoc === 'both') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Catatan Invoice (Opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={1000}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Info rekening / keterangan tambahan"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Client Checklist */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-semibold text-slate-500">
                    Pilih Klien ({clients.filter((c) => selectedIds[c.id]).length}/{clients.length})
                  </h3>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => toggleAllClients(true)}
                      className="text-[#2E608B] font-medium hover:underline"
                    >
                      Pilih Semua
                    </button>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => toggleAllClients(false)}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                {clients.length === 0 ? (
                  <div className="py-4 text-center space-y-2">
                    <p className="text-xs text-slate-500">
                      Direktori klien masih kosong. Tambahkan atau impor klien terlebih dahulu.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToClients}
                      className="px-3 py-1.5 text-xs font-semibold text-[#2E608B] bg-[#2E608B]/10 rounded-lg"
                    >
                      Buka Direktori & Impor Klien
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        placeholder="Cari klien..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {filteredClients.map((c) => {
                        const checked = Boolean(selectedIds[c.id]);
                        return (
                          <label
                            key={c.id}
                            className="py-2 flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 px-1 rounded"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedIds((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.checked,
                                }))
                              }
                              className="sr-only"
                            />
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[#2E608B] shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-slate-900 truncate">
                                {c.name}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {c.email || c.phone || 'Tanpa kontak'}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            /* CSV / Excel Import & Generate Mode */
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h3 className="text-xs font-semibold text-slate-500">
                  Data Tagihan CSV / Excel
                </h3>
                <button
                  type="button"
                  onClick={downloadBulkCsvTemplate}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2E608B] hover:underline"
                >
                  <Download className="w-3 h-3" />
                  Template CSV
                </button>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Unggah File CSV / TXT
                <input
                  type="file"
                  accept=".csv,.txt,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Atau Tempel Tabel (Klien, Produk, Deskripsi, Qty, Satuan, Harga)
                </label>
                <textarea
                  rows={8}
                  value={csvRawText}
                  onChange={(e) => {
                    setCsvRawText(e.target.value);
                    setCsvOverrides({});
                  }}
                  placeholder={`Klien,Produk,Deskripsi,Qty,Satuan,Harga\n"SD Negeri 1 Bedalisodo","Biaya Hosting Oktober 2026","Sewa hosting & maintenance",1,PC,300000`}
                  className="w-full px-3 py-2 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Batch Preview Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-[#2E608B]" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Antrean Generate Massal
                </h2>
                <p className="text-xs text-slate-500">
                  {generated.length} baris terpilih · Estimasi total{' '}
                  <span className="font-mono-num font-semibold text-slate-800">
                    {formatRpCompact(totalBatchNominal)}
                  </span>
                </p>
              </div>
            </div>

            {!isSignedIn && (
              <span className="text-[11px] text-slate-500">
                Mode lokal · Masuk Google untuk menyimpan permanen
              </span>
            )}
          </div>

          {activeDraftRows.length === 0 ? (
            <div className="px-6 py-16 text-center max-w-md mx-auto space-y-2">
              <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-900">
                Belum ada baris tagihan siap diproses
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {mode === 'clients'
                  ? 'Tambahkan klien di Direktori Klien atau pilih klien dari daftar di sebelah kiri.'
                  : 'Unggah file CSV atau tempel data tabel dari Excel untuk melihat pratinjau batch.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4 w-10">Pilih</th>
                    {(targetDoc === 'invoice' || targetDoc === 'both') && (
                      <th className="py-3 px-3">No. Invoice</th>
                    )}
                    {(targetDoc === 'receipt' || targetDoc === 'both') && (
                      <th className="py-3 px-3">No. Kuitansi</th>
                    )}
                    <th className="py-3 px-3">Klien</th>
                    <th className="py-3 px-3">Keterangan</th>
                    <th className="py-3 px-3 text-right">Harga Satuan (Rp)</th>
                    <th className="py-3 px-4 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeDraftRows.map((row) => {
                    const matchGen = generated.find((g) => g.rowKey === row.key);
                    const rowTotal =
                      matchGen?.invoice?.total ?? matchGen?.receipt?.amount ?? 0;

                    return (
                      <tr
                        key={row.key}
                        className={row.selected ? 'bg-white' : 'bg-slate-50/70 opacity-60'}
                      >
                        <td className="py-2.5 px-4">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) => {
                              if (mode === 'clients') {
                                setSelectedIds((prev) => ({
                                  ...prev,
                                  [row.key]: e.target.checked,
                                }));
                              } else {
                                setCsvOverrides((prev) => ({
                                  ...prev,
                                  [row.key]: {
                                    ...prev[row.key],
                                    selected: e.target.checked,
                                  },
                                }));
                              }
                            }}
                            className="rounded border-slate-300 text-[#2E608B]"
                          />
                        </td>

                        {(targetDoc === 'invoice' || targetDoc === 'both') && (
                          <td className="py-2.5 px-3 font-mono-num font-medium text-slate-900 whitespace-nowrap">
                            {matchGen?.invoice?.referenceNo || '-'}
                          </td>
                        )}

                        {(targetDoc === 'receipt' || targetDoc === 'both') && (
                          <td className="py-2.5 px-3 font-mono-num font-medium text-emerald-700 whitespace-nowrap">
                            {matchGen?.receipt?.paymentNo || '-'}
                          </td>
                        )}

                        <td className="py-2.5 px-3 font-medium text-slate-900 max-w-[160px] truncate">
                          {row.clientName}
                        </td>

                        <td className="py-2.5 px-3 text-slate-600 max-w-[220px] truncate">
                          {matchGen?.invoice?.items[0]?.product ||
                            matchGen?.receipt?.paymentFor ||
                            row.product}
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            disabled={!row.selected}
                            value={row.price}
                            onChange={(e) => {
                              const nextPrice = parseFloat(e.target.value) || 0;
                              if (mode === 'clients') {
                                setPriceOverrides((prev) => ({
                                  ...prev,
                                  [row.key]: nextPrice,
                                }));
                              } else {
                                setCsvOverrides((prev) => ({
                                  ...prev,
                                  [row.key]: {
                                    ...prev[row.key],
                                    price: nextPrice,
                                  },
                                }));
                              }
                            }}
                            className="w-28 px-2 py-1 text-right text-xs font-mono-num border border-slate-200 rounded bg-white disabled:bg-slate-100"
                          />
                        </td>

                        <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {row.selected ? formatRpCompact(rowTotal) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
