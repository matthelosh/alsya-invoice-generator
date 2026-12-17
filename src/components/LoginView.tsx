import React from 'react';
import { FileCheck2, Lock, Printer, ShieldAlert } from 'lucide-react';
import { ADMIN_EMAIL } from '../types';
import { AlsyaLogo } from './AlsyaLogo';

interface LoginViewProps {
  signingIn: boolean;
  authError: string;
  onGoogleSignIn: () => void;
}

export function LoginView({
  signingIn,
  authError,
  onGoogleSignIn,
}: LoginViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Brand & Value Summary */}
        <div className="p-8 sm:p-10 bg-slate-900 text-white flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-3.5">
              <div className="p-1.5 bg-white rounded-lg shrink-0">
                <AlsyaLogo size={42} />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold tracking-tight text-white">
                  Alsya Billing
                </h1>
                <p className="text-xs text-slate-300">
                  Alsya Sederhana · Invoice &amp; Kuitansi
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-2xl font-bold leading-snug text-balance">
                Kelola tagihan invoice dan kuitansi dalam satu ruang kerja.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Buat dokumen tunggal maupun massal, ekspor PDF siap kirim, cetak langsung, dan simpan seluruh riwayat transaksi secara aman di cloud.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-800 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Template resmi Invoice &amp; Kuitansi terbilang otomatis</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Printer className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Export PDF &amp; cetak langsung A4 / A5 landscape</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Akses terbatas hanya untuk akun Google terdaftar</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form Card */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Masuk ke Akun Terdaftar
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Aplikasi ini dibatasi hanya untuk akun Google yang diizinkan oleh administrator ({ADMIN_EMAIL}).
              </p>
            </div>

            {authError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={onGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 hover:border-slate-400 transition-colors disabled:opacity-60 shadow-2xs"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              {signingIn ? 'Memverifikasi Akses...' : 'Masuk dengan Google'}
            </button>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Akun yang belum didaftarkan pada daftar pengguna diizinkan akan otomatis ditolak oleh sistem keamanan database.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
