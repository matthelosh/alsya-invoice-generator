import React from 'react';
import type { LogoType, ReceiptRecord } from '../types';
import { formatDateMonthDayYear, formatNumberEN } from '../utils/formatters';
import { AlsyaLogo } from './AlsyaLogo';

interface ReceiptPaperProps {
  receipt: ReceiptRecord;
  logoType?: LogoType;
  customLogoDataUrl?: string;
}

export function ReceiptPaper({
  receipt,
  logoType = 'alsya',
  customLogoDataUrl = '',
}: ReceiptPaperProps) {
  return (
    <div className="print-paper bg-white text-slate-900 w-full max-w-[840px] mx-auto px-7 py-6 sm:px-10 sm:py-8 print:py-4 border border-slate-200 shadow-sm relative">
      {receipt.status === 'void' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
          <span className="text-5xl font-bold tracking-widest text-rose-700 border-4 border-rose-700 px-8 py-3 -rotate-12">
            DIBATALKAN
          </span>
        </div>
      )}

      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-5 border-b border-slate-300">
        <div className="flex items-start gap-5">
          <div className="shrink-0">
            <AlsyaLogo
              logoType={logoType}
              customLogoDataUrl={customLogoDataUrl}
              size={108}
            />
          </div>
          <div className="text-[12.5px] leading-snug text-slate-800 pt-0.5">
            <p className="font-bold text-[13.5px] text-slate-950">
              {receipt.companyName}
            </p>
            <div className="mt-0.5 whitespace-pre-line text-slate-700">
              {receipt.companyAddress}
            </div>
            {receipt.companyPhone && (
              <p className="mt-0.5 text-slate-700">Telp: {receipt.companyPhone}</p>
            )}
            {receipt.companyEmail && (
              <p className="text-slate-700">Email: {receipt.companyEmail}</p>
            )}
          </div>
        </div>

        <div className="text-right shrink-0 pt-1">
          <h2 className="text-xl font-bold tracking-wide text-slate-950 mb-2">
            KUITANSI
          </h2>
          <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-1 text-[12.5px] justify-end">
            <dt className="text-slate-600 text-right">Payment No.</dt>
            <dd className="font-mono-num text-slate-900 font-medium text-right">
              {receipt.paymentNo || '-'}
            </dd>
            {receipt.invoiceNo && (
              <>
                <dt className="text-slate-600 text-right">Invoice No.</dt>
                <dd className="font-mono-num text-slate-900 text-right">
                  {receipt.invoiceNo}
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>

      {/* Body Rows */}
      <div className="py-5 space-y-5 text-[13px] border-b border-slate-300">
        {/* Terima Dari */}
        <div className="grid grid-cols-1 sm:grid-cols-[155px_1fr] items-baseline gap-2">
          <span className="font-bold text-slate-900">Terima Dari</span>
          <div className="border-b border-slate-300 pb-2 text-slate-800">
            {receipt.receivedFrom || '-'}
          </div>
        </div>

        {/* Banyaknya Uang */}
        <div className="grid grid-cols-1 sm:grid-cols-[155px_1fr] items-center gap-2">
          <span className="font-bold text-slate-900">Banyaknya Uang</span>
          <div className="border-b border-slate-300 pb-2">
            <div className="kuitansi-stripe-bg kuitansi-slant-box px-4 py-2 w-[94%]">
              <span className="kuitansi-slant-unskew block text-slate-900 font-medium">
                {receipt.amountInWords || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Untuk pembayaran */}
        <div className="grid grid-cols-1 sm:grid-cols-[155px_1fr] items-baseline gap-2">
          <span className="font-bold text-slate-900">Untuk pembayaran</span>
          <div className="border-b border-slate-300 pb-2 text-slate-800 leading-relaxed">
            {receipt.paymentFor || '-'}
          </div>
        </div>
      </div>

      {/* Bottom Total & Signature */}
      <div className="pt-5 pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
        <div className="flex items-center gap-4 pt-2">
          <span className="text-[17px] font-bold text-slate-950 whitespace-nowrap">
            Jumlah Rp
          </span>
          <div className="kuitansi-stripe-bg kuitansi-slant-box px-5 py-2 min-w-[180px]">
            <span className="kuitansi-slant-unskew block font-mono-num text-[16px] font-bold text-slate-950">
              {formatNumberEN(receipt.amount)}
            </span>
          </div>
        </div>

        <div className="text-center min-w-[200px] sm:mr-6">
          <p className="text-[13px] text-slate-800">
            {formatDateMonthDayYear(receipt.receiptDate)}
          </p>
          <div className="h-14" />
          <div className="border-t border-slate-400 pt-1.5">
            <p className="text-[13.5px] font-bold text-slate-950">
              {receipt.companyName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
