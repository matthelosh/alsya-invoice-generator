import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Plus, Save, ShieldCheck, Trash2, Upload, UserPlus, X } from 'lucide-react';
import {
  ADMIN_EMAIL,
  type AllowedUserRecord,
  type BusinessProfile,
  type ClientRecord,
} from '../types';
import {
  downloadClientCsvTemplate,
  filterDuplicateClients,
  parseClientImportText,
  type ParsedClientInput,
} from '../utils/clientImporter';
import { AlsyaLogo } from './AlsyaLogo';

interface ClientsAndProfileViewProps {
  businessProfile: BusinessProfile;
  clients: ClientRecord[];
  isSignedIn: boolean;
  isAdmin: boolean;
  allowedUsers: AllowedUserRecord[];
  onSaveProfile: (profile: Omit<BusinessProfile, 'id' | 'ownerId'>) => Promise<void>;
  onSaveClient: (
    client: Omit<ClientRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
    existingId?: string
  ) => Promise<void>;
  onImportClients: (clients: ParsedClientInput[]) => Promise<void>;
  onDeleteClient: (clientId: string) => Promise<void>;
  onAddAllowedUser: (email: string, label: string) => Promise<void>;
  onRemoveAllowedUser: (allowedId: string) => Promise<void>;
}

export function ClientsAndProfileView({
  businessProfile,
  clients,
  isSignedIn,
  isAdmin,
  allowedUsers,
  onSaveProfile,
  onSaveClient,
  onImportClients,
  onDeleteClient,
  onAddAllowedUser,
  onRemoveAllowedUser,
}: ClientsAndProfileViewProps) {
  const [profileForm, setProfileForm] = useState({
    companyName: businessProfile.companyName,
    address: businessProfile.address,
    phone: businessProfile.phone,
    email: businessProfile.email,
    logoType: businessProfile.logoType,
    customLogoDataUrl: businessProfile.customLogoDataUrl,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState('');

  const [editingClientId, setEditingClientId] = useState<string | undefined>(undefined);
  const [clientForm, setClientForm] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
  });
  const [savingClient, setSavingClient] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importingClients, setImportingClients] = useState(false);
  const [importFileError, setImportFileError] = useState('');

  const [allowedEmail, setAllowedEmail] = useState('');
  const [allowedLabel, setAllowedLabel] = useState('');
  const [addingAllowedUser, setAddingAllowedUser] = useState(false);
  const [allowedError, setAllowedError] = useState('');

  const parsedImport = useMemo(
    () => parseClientImportText(importRawText),
    [importRawText]
  );

  const { toImport, skippedCount } = useMemo(
    () => filterDuplicateClients(parsedImport, clients, skipDuplicates),
    [parsedImport, clients, skipDuplicates]
  );

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileError('');
    if (file.size > 2 * 1024 * 1024) {
      setImportFileError('Ukuran file maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImportRawText(String(reader.result || ''));
    };
    reader.onerror = () => {
      setImportFileError('Gagal membaca file. Pastikan format CSV/TXT/JSON.');
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleExecuteImport = async () => {
    if (toImport.length === 0) return;
    setImportingClients(true);
    try {
      await onImportClients(toImport);
      setImportRawText('');
      setImportModalOpen(false);
    } finally {
      setImportingClients(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png', 0.9);
          setProfileForm((prev) => ({
            ...prev,
            logoType: 'custom',
            customLogoDataUrl: dataUrl,
          }));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile(profileForm);
      setProfileSaved('Profil perusahaan tersimpan');
      setTimeout(() => setProfileSaved(''), 2500);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientForm.name.trim()) return;
    setSavingClient(true);
    try {
      await onSaveClient(clientForm, editingClientId);
      setEditingClientId(undefined);
      setClientForm({ name: '', address: '', phone: '', email: '' });
    } finally {
      setSavingClient(false);
    }
  };

  const handleAllowedUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = allowedEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAllowedError('Masukkan alamat email Google yang valid.');
      return;
    }
    if (cleanEmail === ADMIN_EMAIL) {
      setAllowedError('Email administrator utama sudah terdaftar secara permanen.');
      return;
    }
    if (allowedUsers.some((u) => u.email.trim().toLowerCase() === cleanEmail)) {
      setAllowedError('Email ini sudah terdaftar dalam daftar pengguna yang diizinkan.');
      return;
    }
    setAllowedError('');
    setAddingAllowedUser(true);
    try {
      await onAddAllowedUser(cleanEmail, allowedLabel.trim());
      setAllowedEmail('');
      setAllowedLabel('');
    } catch (err) {
      setAllowedError(
        err instanceof Error ? err.message : 'Gagal menambahkan pengguna.'
      );
    } finally {
      setAddingAllowedUser(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* Business Profile Form */}
      <form
        onSubmit={handleProfileSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Profil Perusahaan (Kop Surat)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Otomatis digunakan pada setiap invoice dan kuitansi baru.
          </p>
        </div>

        <div className="flex items-center gap-5 pt-1">
          <div className="p-2 border border-slate-200 rounded-lg bg-white shrink-0">
            <AlsyaLogo
              logoType={profileForm.logoType}
              customLogoDataUrl={profileForm.customLogoDataUrl}
              size={72}
            />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setProfileForm((prev) => ({ ...prev, logoType: 'alsya' }))
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                  profileForm.logoType === 'alsya'
                    ? 'border-[#2E608B] text-[#2E608B] bg-[#2E608B]/10'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Logo Alsya Sederhana
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Unggah Logo Kustom
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              Format PNG/JPG/SVG (otomatis dioptimalkan untuk PDF).
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Nama Perusahaan
          </label>
          <input
            type="text"
            required
            maxLength={150}
            value={profileForm.companyName}
            onChange={(e) =>
              setProfileForm((prev) => ({ ...prev, companyName: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Alamat Lengkap
          </label>
          <textarea
            rows={4}
            maxLength={500}
            value={profileForm.address}
            onChange={(e) =>
              setProfileForm((prev) => ({ ...prev, address: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Telepon
            </label>
            <input
              type="text"
              maxLength={50}
              value={profileForm.phone}
              onChange={(e) =>
                setProfileForm((prev) => ({ ...prev, phone: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              maxLength={150}
              value={profileForm.email}
              onChange={(e) =>
                setProfileForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {savingProfile
              ? 'Menyimpan...'
              : isSignedIn
              ? 'Simpan Profil'
              : 'Terapkan Sementara'}
          </button>
          {profileSaved && (
            <span className="text-xs font-medium text-emerald-700">
              {profileSaved}
            </span>
          )}
        </div>
      </form>

      {/* Client Directory */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Direktori Klien
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simpan daftar klien agar pengisian invoice dan kuitansi lebih cepat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2E608B] bg-[#2E608B]/10 rounded-lg hover:bg-[#2E608B]/15 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Impor Klien (CSV)
          </button>
        </div>

        <form onSubmit={handleClientSubmit} className="space-y-3 bg-slate-50/70 p-4 border border-slate-200 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              {editingClientId ? 'Edit Data Klien' : 'Tambah Klien Baru'}
            </span>
            {editingClientId && (
              <button
                type="button"
                onClick={() => {
                  setEditingClientId(undefined);
                  setClientForm({ name: '', address: '', phone: '', email: '' });
                }}
                className="text-[11px] text-slate-500 hover:text-slate-900"
              >
                Batal Edit
              </button>
            )}
          </div>
          <input
            type="text"
            required
            maxLength={150}
            placeholder="Nama Klien / Instansi"
            value={clientForm.name}
            onChange={(e) =>
              setClientForm((prev) => ({ ...prev, name: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          />
          <textarea
            rows={2}
            maxLength={500}
            placeholder="Alamat lengkap klien"
            value={clientForm.address}
            onChange={(e) =>
              setClientForm((prev) => ({ ...prev, address: e.target.value }))
            }
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={50}
              placeholder="No. Telepon"
              value={clientForm.phone}
              onChange={(e) =>
                setClientForm((prev) => ({ ...prev, phone: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="email"
              maxLength={150}
              placeholder="Email"
              value={clientForm.email}
              onChange={(e) =>
                setClientForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={savingClient || !isSignedIn}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {!isSignedIn
              ? 'Masuk Google untuk Menyimpan'
              : savingClient
              ? 'Menyimpan...'
              : editingClientId
              ? 'Perbarui Klien'
              : 'Tambah Klien'}
          </button>
        </form>

        <div className="divide-y divide-slate-200">
          {clients.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Belum ada klien tersimpan di direktori.
            </p>
          ) : (
            clients.map((c) => (
              <div
                key={c.id}
                className="py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{c.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 whitespace-pre-line">
                    {c.address}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {[c.phone, c.email].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {isSignedIn && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClientId(c.id);
                        setClientForm({
                          name: c.name,
                          address: c.address,
                          phone: c.phone,
                          email: c.email,
                        });
                      }}
                      className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClient(c.id)}
                      className="p-1 text-slate-400 hover:text-rose-700"
                      title="Hapus klien"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Import Clients Modal */}
      {importModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Impor Data Klien Massal
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unggah file CSV/JSON atau tempel data langsung dari Excel dan Google Sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
                aria-label="Tutup modal impor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File CSV / TXT / JSON
                  <input
                    type="file"
                    accept=".csv,.txt,.json,text/csv,application/json"
                    onChange={handleImportFileChange}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={downloadClientCsvTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E608B] hover:underline whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Template CSV
                </button>
              </div>

              {importFileError && (
                <p className="text-xs text-rose-700 font-medium">{importFileError}</p>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Atau Tempel Data (Format: Nama, Alamat, Telepon, Email)
                </label>
                <textarea
                  rows={5}
                  value={importRawText}
                  onChange={(e) => setImportRawText(e.target.value)}
                  placeholder={`Nama,Alamat,Telepon,Email\n"SD Negeri 1 Bedalisodo","Jl. Raya Sengon No. 293, Malang","08585858585","tu@sdn1-bedalisodo.sch.id"`}
                  className="w-full px-3 py-2 text-xs font-mono-num bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-300 text-[#2E608B]"
                  />
                  Lewati nama klien yang sudah ada
                </label>
                <span className="text-slate-600 font-mono-num">
                  Siap impor: <strong>{toImport.length}</strong>
                  {skippedCount > 0 ? ` · Dilewati: ${skippedCount}` : ''}
                </span>
              </div>

              {toImport.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Nama Klien</th>
                          <th className="py-2 px-3">Alamat</th>
                          <th className="py-2 px-3">Telepon</th>
                          <th className="py-2 px-3">Email</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {toImport.slice(0, 50).map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-medium text-slate-900">
                              {row.name}
                            </td>
                            <td className="py-2 px-3 text-slate-600 max-w-[180px] truncate">
                              {row.address || '-'}
                            </td>
                            <td className="py-2 px-3 font-mono-num text-slate-600">
                              {row.phone || '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {row.email || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {toImport.length > 50 && (
                    <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                      Menampilkan 50 baris pertama dari {toImport.length} klien.
                    </div>
                  )}
                </div>
              )}

              {!isSignedIn && (
                <p className="text-[11px] text-slate-500">
                  Masuk dengan Google terlebih dahulu untuk menyimpan hasil impor secara permanen ke database. Tanpa login, klien hanya ditambahkan ke sesi pratinjau lokal.
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={toImport.length === 0 || importingClients}
                onClick={handleExecuteImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {importingClients
                  ? 'Mengimpor...'
                  : `Impor ${toImport.length} Klien`}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Admin-only Authorized Users Management */}
      {isAdmin && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#2E608B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Akses Login (Pengguna Diizinkan)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hanya email Google di bawah ini yang dapat masuk dan mengakses aplikasi.
                </p>
              </div>
            </div>
            <span className="text-xs text-slate-500 font-mono-num">
              {allowedUsers.length + 1} akun diizinkan
            </span>
          </div>

          <form
            onSubmit={handleAllowedUserSubmit}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50/70 p-4 border border-slate-200 rounded-lg items-end"
          >
            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Google
              </label>
              <input
                type="email"
                required
                maxLength={150}
                placeholder="nama@gmail.com"
                value={allowedEmail}
                onChange={(e) => setAllowedEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama / Keterangan (Opsional)
              </label>
              <input
                type="text"
                maxLength={100}
                placeholder="Mis. Staff Keuangan"
                value={allowedLabel}
                onChange={(e) => setAllowedLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E608B]/20"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={addingAllowedUser}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2E608B] rounded-lg hover:bg-[#234B6E] transition-colors disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {addingAllowedUser ? 'Menambahkan...' : 'Izinkan Email'}
              </button>
            </div>
            {allowedError && (
              <p className="md:col-span-12 text-xs font-medium text-rose-700">
                {allowedError}
              </p>
            )}
          </form>

          <div className="divide-y divide-slate-200">
            <div className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {ADMIN_EMAIL}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Administrator Utama · Akses permanen
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#2E608B] shrink-0">
                Admin
              </span>
            </div>

            {allowedUsers.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">
                Belum ada akun Google tambahan yang diizinkan selain administrator utama.
              </p>
            ) : (
              allowedUsers.map((entry) => (
                <div
                  key={entry.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {entry.email}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {entry.label || 'Pengguna Diizinkan'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAllowedUser(entry.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 rounded shrink-0"
                    title="Cabut akses login"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Cabut Akses
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
