import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Building2,
  Download,
  FilePlus2,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  ReceiptText,
  X,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  addAllowedUser,
  checkUserAuthorized,
  fetchAllowedUsers,
  fetchBusinessProfile,
  fetchClients,
  fetchInvoices,
  fetchReceipts,
  importClientsBatch,
  isBootstrappedAdminEmail,
  removeAllowedUser,
  removeClient,
  removeInvoice,
  removeReceipt,
  saveBulkDocumentsBatch,
  saveBusinessProfile,
  saveClient,
  saveInvoice,
  saveReceipt,
  seedSampleAlsyaData,
} from './services/firestoreService';
import type { ParsedClientInput } from './utils/clientImporter';
import {
  ADMIN_EMAIL,
  AllowedUserRecord,
  BusinessProfile,
  ClientRecord,
  DEFAULT_BUSINESS_PROFILE,
  InvoiceRecord,
  ReceiptRecord,
} from './types';
import {
  addDaysISO,
  generateNextDocNumber,
  getTodayISO,
  terbilangRupiah,
} from './utils/formatters';
import {
  exportBulkInvoicesToPdf,
  exportBulkReceiptsToPdf,
  exportInvoiceToPdf,
  exportReceiptToPdf,
} from './utils/pdfExporter';
import { AlsyaLogo } from './components/AlsyaLogo';
import { DashboardView } from './components/DashboardView';
import { InvoiceGenerator } from './components/InvoiceGenerator';
import { ReceiptGenerator } from './components/ReceiptGenerator';
import { BulkGeneratorView } from './components/BulkGeneratorView';
import { ClientsAndProfileView } from './components/ClientsAndProfileView';
import { InvoicePaper } from './components/InvoicePaper';
import { ReceiptPaper } from './components/ReceiptPaper';
import { LoginView } from './components/LoginView';

type NavTab = 'dashboard' | 'invoice' | 'receipt' | 'bulk' | 'settings';

type PrintOrPreviewDoc =
  | { type: 'invoice'; data: InvoiceRecord }
  | { type: 'receipt'; data: ReceiptRecord };

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [authorizedUid, setAuthorizedUid] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [allowedUsers, setAllowedUsers] = useState<AllowedUserRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>({
    ownerId: 'local',
    ...DEFAULT_BUSINESS_PROFILE,
  });
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);

  const [editingInvoice, setEditingInvoice] = useState<{
    record: InvoiceRecord;
    isExisting: boolean;
  } | null>(null);
  const [editingReceipt, setEditingReceipt] = useState<{
    record: ReceiptRecord;
    isExisting: boolean;
  } | null>(null);

  const [previewDoc, setPreviewDoc] = useState<PrintOrPreviewDoc | null>(null);
  const [printDocs, setPrintDocs] = useState<PrintOrPreviewDoc[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<PrintOrPreviewDoc | null>(null);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  // Test Firestore connection at boot & subscribe to auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadWorkspaceData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [profile, clientList, invoiceList, receiptList] = await Promise.all([
        fetchBusinessProfile(uid),
        fetchClients(uid),
        fetchInvoices(uid),
        fetchReceipts(uid),
      ]);
      if (profile) {
        setBusinessProfile(profile);
      } else {
        setBusinessProfile({ ownerId: uid, ...DEFAULT_BUSINESS_PROFILE });
      }
      setClients(clientList);
      setInvoices(invoiceList);
      setReceipts(receiptList);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    if (!user) {
      setAuthorizedUid(null);
      setCheckingAuth(false);
      setAllowedUsers([]);
      setBusinessProfile({ ownerId: 'local', ...DEFAULT_BUSINESS_PROFILE });
      setClients([]);
      setInvoices([]);
      setReceipts([]);
      return;
    }

    void (async () => {
      setCheckingAuth(true);
      let allowed = false;
      try {
        allowed = await checkUserAuthorized(user.email);
      } catch {
        allowed = false;
      }

      if (cancelled) return;

      if (!allowed) {
        setAuthorizedUid(null);
        setAllowedUsers([]);
        setAuthError(
          `Akses ditolak: akun ${user.email || 'ini'} tidak terdaftar dalam daftar pengguna yang diizinkan. Hubungi administrator (${ADMIN_EMAIL}).`
        );
        await signOut(auth);
        if (!cancelled) {
          setCheckingAuth(false);
        }
        return;
      }

      setAuthError('');
      setAuthorizedUid(user.uid);
      await loadWorkspaceData(user.uid);

      if (!cancelled && isBootstrappedAdminEmail(user.email)) {
        try {
          const list = await fetchAllowedUsers();
          if (!cancelled) setAllowedUsers(list);
        } catch {
          if (!cancelled) setAllowedUsers([]);
        }
      } else if (!cancelled) {
        setAllowedUsers([]);
      }

      if (!cancelled) {
        setCheckingAuth(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, loadWorkspaceData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk';
      setAuthError(
        msg.includes('popup-closed-by-user')
          ? 'Jendela login Google ditutup sebelum selesai.'
          : msg.includes('unauthorized-domain')
          ? 'Domain ini belum didaftarkan di Authorized Domains Firebase Authentication.'
          : `Gagal masuk: ${msg}`
      );
      showToast('Login dibatalkan');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthorizedUid(null);
    setAllowedUsers([]);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
    showToast('Anda telah keluar');
  };

  const handleAddAllowedUser = async (email: string, label: string) => {
    if (!user || !isBootstrappedAdminEmail(user.email)) return;
    const saved = await addAllowedUser(user.uid, email, label);
    setAllowedUsers((prev) => {
      const filtered = prev.filter((item) => item.id !== saved.id);
      return [...filtered, saved].sort((a, b) => a.email.localeCompare(b.email));
    });
    showToast(`Akses login diberikan untuk ${saved.email}`);
  };

  const handleRemoveAllowedUser = async (allowedId: string) => {
    if (!user || !isBootstrappedAdminEmail(user.email)) return;
    await removeAllowedUser(allowedId);
    setAllowedUsers((prev) => prev.filter((item) => item.id !== allowedId));
    showToast('Akses pengguna dicabut');
  };

  const handleSeedSample = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleAlsyaData(user.uid);
      await loadWorkspaceData(user.uid);
      showToast('Data contoh Alsya Sederhana berhasil dimuat');
    } finally {
      setSeeding(false);
    }
  };

  // --- Navigation Builders ---

  const openNewInvoice = () => {
    const today = getTodayISO();
    const nextRef = generateNextDocNumber(
      'INV',
      invoices.map((i) => i.referenceNo)
    );
    const fresh: InvoiceRecord = {
      id: '',
      ownerId: user?.uid || 'local',
      referenceNo: nextRef,
      issueDate: today,
      dueDate: addDaysISO(today, 10),
      paymentDate: '',
      companyName: businessProfile.companyName,
      companyAddress: businessProfile.address,
      companyPhone: businessProfile.phone,
      companyEmail: businessProfile.email,
      clientName: '',
      clientAddress: '',
      clientPhone: '',
      clientEmail: '',
      items: [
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
      subtotal: 0,
      taxTotal: 0,
      taxInclusive: 0,
      total: 0,
      paidAmount: 0,
      balanceDue: 0,
      status: 'unpaid',
      notes: '',
    };
    setEditingInvoice({ record: fresh, isExisting: false });
    setActiveTab('invoice');
    setMobileMenuOpen(false);
  };

  const openEditInvoice = (inv: InvoiceRecord) => {
    setEditingInvoice({ record: inv, isExisting: true });
    setActiveTab('invoice');
    setPreviewDoc(null);
  };

  const openNewReceipt = (fromInvoice?: InvoiceRecord) => {
    const today = getTodayISO();
    const nextPayNo = generateNextDocNumber(
      'PYI',
      receipts.map((r) => r.paymentNo)
    );

    const amount = fromInvoice
      ? fromInvoice.balanceDue > 0
        ? fromInvoice.balanceDue
        : fromInvoice.total
      : 300000;

    const fresh: ReceiptRecord = {
      id: '',
      ownerId: user?.uid || 'local',
      paymentNo: nextPayNo,
      invoiceNo: fromInvoice?.referenceNo || '',
      invoiceId: fromInvoice?.id || '',
      receiptDate: today,
      companyName: fromInvoice?.companyName || businessProfile.companyName,
      companyAddress: fromInvoice?.companyAddress || businessProfile.address,
      companyPhone: fromInvoice?.companyPhone || businessProfile.phone,
      companyEmail: fromInvoice?.companyEmail || businessProfile.email,
      receivedFrom: fromInvoice?.clientName || '',
      amount,
      amountInWords: terbilangRupiah(amount),
      paymentFor: fromInvoice
        ? `Pembayaran ${fromInvoice.items[0]?.product || `Invoice ${fromInvoice.referenceNo}`}`
        : '',
      status: 'issued',
    };
    setEditingReceipt({ record: fresh, isExisting: false });
    setActiveTab('receipt');
    setMobileMenuOpen(false);
    setPreviewDoc(null);
  };

  const openEditReceipt = (rec: ReceiptRecord) => {
    setEditingReceipt({ record: rec, isExisting: true });
    setActiveTab('receipt');
    setPreviewDoc(null);
  };

  // --- Save Handlers ---

  const handleSaveInvoice = async (draft: InvoiceRecord) => {
    if (!user) {
      showToast('Masuk dengan Google untuk menyimpan ke database');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveInvoice(
        user.uid,
        draft,
        editingInvoice?.isExisting ? editingInvoice.record.id : undefined
      );
      setInvoices((prev) => {
        const idx = prev.findIndex((i) => i.id === saved.id);
        if (idx >= 0) {
          return prev.map((i) => (i.id === saved.id ? saved : i));
        }
        return [saved, ...prev];
      });
      setEditingInvoice({ record: saved, isExisting: true });
      showToast(`Invoice ${saved.referenceNo} tersimpan`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReceipt = async (
    draft: ReceiptRecord,
    linkedInvoice: InvoiceRecord | null
  ) => {
    if (!user) {
      showToast('Masuk dengan Google untuk menyimpan ke database');
      return;
    }
    setSaving(true);
    try {
      const result = await saveReceipt(
        user.uid,
        draft,
        editingReceipt?.isExisting ? editingReceipt.record.id : undefined,
        linkedInvoice
      );
      setReceipts((prev) => {
        const idx = prev.findIndex((r) => r.id === result.receipt.id);
        if (idx >= 0) {
          return prev.map((r) => (r.id === result.receipt.id ? result.receipt : r));
        }
        return [result.receipt, ...prev];
      });
      if (result.updatedInvoice) {
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === result.updatedInvoice!.id ? result.updatedInvoice! : inv
          )
        );
      }
      setEditingReceipt({ record: result.receipt, isExisting: true });
      showToast(`Kuitansi ${result.receipt.paymentNo} tersimpan`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClient = async (
    clientData: Omit<ClientRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
    existingId?: string
  ) => {
    if (!user) return;
    const saved = await saveClient(user.uid, clientData, existingId);
    setClients((prev) => {
      const idx = prev.findIndex((c) => c.id === saved.id);
      if (idx >= 0) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [...prev, saved].sort((a, b) => a.name.localeCompare(b.name));
    });
    showToast(`Data klien ${saved.name} disimpan`);
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!user) return;
    await removeClient(clientId);
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    showToast('Klien dihapus');
  };

  const handleImportClients = async (importedInput: ParsedClientInput[]) => {
    if (importedInput.length === 0) return;
    if (!user) {
      const localAdded: ClientRecord[] = importedInput.map((item, idx) => ({
        id: `local-imp-${Date.now()}-${idx}`,
        ownerId: 'local',
        ...item,
      }));
      setClients((prev) =>
        [...prev, ...localAdded].sort((a, b) => a.name.localeCompare(b.name))
      );
      showToast(`${localAdded.length} klien diimpor ke sesi lokal`);
      return;
    }

    const created = await importClientsBatch(user.uid, importedInput);
    setClients((prev) =>
      [...prev, ...created].sort((a, b) => a.name.localeCompare(b.name))
    );
    showToast(`${created.length} klien berhasil diimpor ke database`);
  };

  const handleSaveProfile = async (
    profile: Omit<BusinessProfile, 'id' | 'ownerId'>
  ) => {
    if (!user) {
      setBusinessProfile({ ownerId: 'local', ...profile });
      showToast('Profil diterapkan untuk sesi ini');
      return;
    }
    const saved = await saveBusinessProfile(user.uid, profile);
    setBusinessProfile(saved);
    showToast('Profil perusahaan tersimpan');
  };

  const handleExecuteDelete = async () => {
    if (!confirmDelete) return;
    if (!user) {
      if (confirmDelete.type === 'invoice') {
        setInvoices((prev) => prev.filter((i) => i.id !== confirmDelete.data.id));
      } else {
        setReceipts((prev) => prev.filter((r) => r.id !== confirmDelete.data.id));
      }
      setConfirmDelete(null);
      return;
    }

    if (confirmDelete.type === 'invoice') {
      await removeInvoice(confirmDelete.data.id);
      setInvoices((prev) => prev.filter((i) => i.id !== confirmDelete.data.id));
      showToast(`Invoice ${confirmDelete.data.referenceNo} dihapus`);
    } else {
      await removeReceipt(confirmDelete.data.id);
      setReceipts((prev) => prev.filter((r) => r.id !== confirmDelete.data.id));
      showToast(`Kuitansi ${confirmDelete.data.paymentNo} dihapus`);
    }
    setConfirmDelete(null);
  };

  // --- Print & PDF ---

  const triggerPrintMany = (docsToPrint: PrintOrPreviewDoc[]) => {
    if (docsToPrint.length === 0) return;
    setPrintDocs(docsToPrint);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 60);
    });
  };

  const triggerPrint = (docToPrint: PrintOrPreviewDoc) => {
    triggerPrintMany([docToPrint]);
  };

  const handleSaveBulk = async (items: {
    invoices: InvoiceRecord[];
    receipts: ReceiptRecord[];
  }) => {
    const countTotal = items.invoices.length + items.receipts.length;
    if (countTotal === 0) return;

    if (!user) {
      const stamp = Date.now();
      const localInvs = items.invoices.map((inv, i) => ({
        ...inv,
        id: `local-bulk-inv-${stamp}-${i}`,
      }));
      const localRecs = items.receipts.map((rec, i) => ({
        ...rec,
        id: `local-bulk-rec-${stamp}-${i}`,
      }));
      if (localInvs.length > 0) setInvoices((prev) => [...localInvs, ...prev]);
      if (localRecs.length > 0) setReceipts((prev) => [...localRecs, ...prev]);
      showToast(
        `${localInvs.length} invoice & ${localRecs.length} kuitansi ditambahkan ke sesi lokal`
      );
      setActiveTab('dashboard');
      return;
    }

    setSaving(true);
    try {
      const maxLen = Math.max(items.invoices.length, items.receipts.length);
      const pairs = Array.from({ length: maxLen }, (_, idx) => ({
        invoice: items.invoices[idx],
        receipt: items.receipts[idx],
      }));
      const saved = await saveBulkDocumentsBatch(user.uid, pairs);
      if (saved.invoices.length > 0) {
        setInvoices((prev) => [...saved.invoices, ...prev]);
      }
      if (saved.receipts.length > 0) {
        setReceipts((prev) => [...saved.receipts, ...prev]);
      }
      showToast(
        `${saved.invoices.length} invoice & ${saved.receipts.length} kuitansi disimpan ke database`
      );
      setActiveTab('dashboard');
    } finally {
      setSaving(false);
    }
  };

  const handleExportInvoicePdf = async (inv: InvoiceRecord) => {
    await exportInvoiceToPdf(
      inv,
      businessProfile.logoType,
      businessProfile.customLogoDataUrl
    );
    showToast(`PDF Invoice-${inv.referenceNo} diunduh`);
  };

  const handleExportReceiptPdf = async (rec: ReceiptRecord) => {
    await exportReceiptToPdf(
      rec,
      businessProfile.logoType,
      businessProfile.customLogoDataUrl
    );
    showToast(`PDF Kuitansi-${rec.paymentNo} diunduh`);
  };

  const handleExportBulkInvoicesPdf = async (invs: InvoiceRecord[]) => {
    await exportBulkInvoicesToPdf(
      invs,
      businessProfile.logoType,
      businessProfile.customLogoDataUrl
    );
    showToast(`PDF gabungan ${invs.length} invoice diunduh`);
  };

  const handleExportBulkReceiptsPdf = async (recs: ReceiptRecord[]) => {
    await exportBulkReceiptsToPdf(
      recs,
      businessProfile.logoType,
      businessProfile.customLogoDataUrl
    );
    showToast(`PDF gabungan ${recs.length} kuitansi diunduh`);
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard & Riwayat',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'invoice',
      label: 'Generator Invoice',
      icon: <FilePlus2 className="w-4 h-4" />,
    },
    {
      id: 'receipt',
      label: 'Generator Kuitansi',
      icon: <ReceiptText className="w-4 h-4" />,
    },
    {
      id: 'bulk',
      label: 'Generate Massal',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'Klien & Profil Usaha',
      icon: <Building2 className="w-4 h-4" />,
    },
  ];

  const handleNavClick = (tab: NavTab) => {
    if (tab === 'invoice' && !editingInvoice) {
      openNewInvoice();
      return;
    }
    if (tab === 'receipt' && !editingReceipt) {
      openNewReceipt();
      return;
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#2E608B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600">Memeriksa sesi akun...</p>
        </div>
      </div>
    );
  }

  if (!user || authorizedUid !== user.uid) {
    return (
      <LoginView
        signingIn={signingIn || checkingAuth || Boolean(user && authorizedUid !== user.uid)}
        authError={authError}
        onGoogleSignIn={handleSignIn}
      />
    );
  }

  return (
    <>
      {/* Dynamic @page orientation for direct printing */}
      {printDocs.length > 0 && (
        <style>{`
          @media print {
            @page {
              size: ${printDocs[0].type === 'receipt' ? 'A5 landscape' : 'A4 portrait'};
              margin: ${printDocs[0].type === 'receipt' ? '8mm' : '10mm'};
            }
          }
        `}</style>
      )}

      {/* Printable Output Layer (hidden on screen, sole content on print) */}
      {printDocs.length > 0 && (
        <div className="print-container hidden print:block">
          {printDocs.map((item, idx) => (
            <div key={idx} className="print-page-break">
              {item.type === 'invoice' ? (
                <InvoicePaper
                  invoice={item.data}
                  logoType={businessProfile.logoType}
                  customLogoDataUrl={businessProfile.customLogoDataUrl}
                />
              ) : (
                <ReceiptPaper
                  receipt={item.data}
                  logoType={businessProfile.logoType}
                  customLogoDataUrl={businessProfile.customLogoDataUrl}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Interactive App Shell */}
      <div className="no-print min-h-screen bg-slate-50 flex">
        {/* Desktop Sidebar (fixed) */}
        <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 w-64 bg-white border-r border-slate-200">
          <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3 shrink-0">
            <AlsyaLogo
              logoType={businessProfile.logoType}
              customLogoDataUrl={businessProfile.customLogoDataUrl}
              size={32}
            />
            <span className="font-display font-bold text-base text-slate-900 truncate">
              Alsya Billing
            </span>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2E608B]/10 text-[#1E4E79]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Akun'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#2E608B]/15 text-[#1E4E79] text-xs font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {user.displayName || businessProfile.companyName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-slate-400 hover:text-rose-700 p-1.5 rounded-md hover:bg-slate-100 shrink-0"
                title="Keluar dari akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-64 bg-white h-full flex flex-col border-r border-slate-200">
              <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <AlsyaLogo
                    logoType={businessProfile.logoType}
                    customLogoDataUrl={businessProfile.customLogoDataUrl}
                    size={28}
                  />
                  <span className="font-display font-bold text-sm text-slate-900">
                    Alsya Billing
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-lg ${
                      activeTab === item.id
                        ? 'bg-[#2E608B]/10 text-[#1E4E79]'
                        : 'text-slate-600'
                    }`}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </nav>
              <div className="p-4 border-t border-slate-200 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {user.displayName || businessProfile.companyName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 rounded-md shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Keluar
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
          {/* Top Header Bar (sticky, 3-zone contract) */}
          <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                aria-label="Buka navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {activeTab === 'dashboard' && 'Dashboard & Riwayat Transaksi'}
                {activeTab === 'invoice' && 'Generator Invoice'}
                {activeTab === 'receipt' && 'Generator Kuitansi'}
                {activeTab === 'bulk' && 'Generate Massal Invoice & Kuitansi'}
                {activeTab === 'settings' && 'Klien & Profil Usaha'}
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={openNewInvoice}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Buat Invoice
              </button>
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardView
                invoices={invoices}
                receipts={receipts}
                loading={loadingData}
                isSignedIn={Boolean(user)}
                onSignIn={handleSignIn}
                onSeedSample={handleSeedSample}
                seeding={seeding}
                onCreateInvoice={openNewInvoice}
                onCreateReceipt={() => openNewReceipt()}
                onEditInvoice={openEditInvoice}
                onEditReceipt={openEditReceipt}
                onIssueReceiptFromInvoice={(inv) => openNewReceipt(inv)}
                onPreviewDocument={(doc) => setPreviewDoc(doc)}
                onExportInvoicePdf={handleExportInvoicePdf}
                onExportReceiptPdf={handleExportReceiptPdf}
                onDeleteInvoice={(inv) =>
                  setConfirmDelete({ type: 'invoice', data: inv })
                }
                onDeleteReceipt={(rec) =>
                  setConfirmDelete({ type: 'receipt', data: rec })
                }
              />
            )}

            {activeTab === 'invoice' && editingInvoice && (
              <InvoiceGenerator
                key={editingInvoice.record.id || editingInvoice.record.referenceNo}
                initialInvoice={editingInvoice.record}
                isEditingExisting={editingInvoice.isExisting}
                clients={clients}
                businessProfile={businessProfile}
                isSignedIn={Boolean(user)}
                saving={saving}
                onSave={handleSaveInvoice}
                onSaveNewClient={(c) => handleSaveClient(c)}
                onExportPdf={handleExportInvoicePdf}
                onPrint={(inv) => triggerPrint({ type: 'invoice', data: inv })}
                onIssueReceipt={(inv) => openNewReceipt(inv)}
                onBack={() => setActiveTab('dashboard')}
              />
            )}

            {activeTab === 'receipt' && editingReceipt && (
              <ReceiptGenerator
                key={editingReceipt.record.id || editingReceipt.record.paymentNo}
                initialReceipt={editingReceipt.record}
                isEditingExisting={editingReceipt.isExisting}
                invoices={invoices}
                clients={clients}
                businessProfile={businessProfile}
                isSignedIn={Boolean(user)}
                saving={saving}
                onSave={handleSaveReceipt}
                onExportPdf={handleExportReceiptPdf}
                onPrint={(rec) => triggerPrint({ type: 'receipt', data: rec })}
                onBack={() => setActiveTab('dashboard')}
              />
            )}

            {activeTab === 'bulk' && (
              <BulkGeneratorView
                clients={clients}
                existingInvoices={invoices}
                existingReceipts={receipts}
                businessProfile={businessProfile}
                ownerId={user?.uid || 'local'}
                isSignedIn={Boolean(user)}
                saving={saving}
                onSaveBulk={handleSaveBulk}
                onExportBulkInvoicesPdf={handleExportBulkInvoicesPdf}
                onExportBulkReceiptsPdf={handleExportBulkReceiptsPdf}
                onPrintBulkInvoices={(invs) =>
                  triggerPrintMany(
                    invs.map((data) => ({ type: 'invoice', data }))
                  )
                }
                onPrintBulkReceipts={(recs) =>
                  triggerPrintMany(
                    recs.map((data) => ({ type: 'receipt', data }))
                  )
                }
                onGoToClients={() => setActiveTab('settings')}
              />
            )}

            {activeTab === 'settings' && (
              <ClientsAndProfileView
                key={businessProfile.ownerId}
                businessProfile={businessProfile}
                clients={clients}
                isSignedIn={Boolean(user)}
                isAdmin={isBootstrappedAdminEmail(user.email)}
                allowedUsers={allowedUsers}
                onSaveProfile={handleSaveProfile}
                onSaveClient={handleSaveClient}
                onImportClients={handleImportClients}
                onDeleteClient={handleDeleteClient}
                onAddAllowedUser={handleAddAllowedUser}
                onRemoveAllowedUser={handleRemoveAllowedUser}
              />
            )}
          </main>
        </div>
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-100 border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900">
                {previewDoc.type === 'invoice'
                  ? `Pratinjau Invoice · ${previewDoc.data.referenceNo}`
                  : `Pratinjau Kuitansi · ${previewDoc.data.paymentNo}`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerPrint(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Langsung
                </button>
                <button
                  type="button"
                  onClick={() =>
                    previewDoc.type === 'invoice'
                      ? handleExportInvoicePdf(previewDoc.data)
                      : handleExportReceiptPdf(previewDoc.data)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto">
              {previewDoc.type === 'invoice' ? (
                <InvoicePaper
                  invoice={previewDoc.data}
                  logoType={businessProfile.logoType}
                  customLogoDataUrl={businessProfile.customLogoDataUrl}
                />
              ) : (
                <ReceiptPaper
                  receipt={previewDoc.data}
                  logoType={businessProfile.logoType}
                  customLogoDataUrl={businessProfile.customLogoDataUrl}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Hapus{' '}
              {confirmDelete.type === 'invoice'
                ? `Invoice ${confirmDelete.data.referenceNo}`
                : `Kuitansi ${confirmDelete.data.paymentNo}`}
              ?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tindakan ini menghapus dokumen secara permanen dari riwayat transaksi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-md">
          {toast}
        </div>
      )}
    </>
  );
}
