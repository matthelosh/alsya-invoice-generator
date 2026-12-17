import React from 'react';
import type { InvoiceRecord, LogoType } from '../types';
import {
  formatDateDayMonthYear,
  formatDateSlash,
  formatNumberEN,
  formatRp,
} from '../utils/formatters';
import { AlsyaLogo } from './AlsyaLogo';

interface InvoicePaperProps {
  invoice: InvoiceRecord;
  logoType?: LogoType;
  customLogoDataUrl?: string;
}

export function InvoicePaper({
  invoice,
  logoType = 'alsya',
  customLogoDataUrl = '',
}: InvoicePaperProps) {
  return (
    <div
      className="print-paper bg-white text-slate-800 w-full max-w-[794px] mx-auto px-8 py-9 sm:px-12 sm:py-12 border border-slate-200 shadow-sm relative"
      style={{ minHeight: '1040px' }}
    >
      {invoice.status === 'void' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
          <span className="text-6xl font-bold tracking-widest text-rose-700 border-4 border-rose-700 px-8 py-3 -rotate-12">
            DIBATALKAN
          </span>
        </div>
      )}

      {/* Header Row: Logo Left, Invoice Title & Meta Right */}
      <div className="flex items-start justify-between gap-6">
        <div className="shrink-0">
          <AlsyaLogo
            logoType={logoType}
            customLogoDataUrl={customLogoDataUrl}
            size={128}
          />
        </div>

        <div className="text-right pt-3 min-w-[230px]">
          <h2 className="text-2xl font-bold text-[#2E608B] tracking-tight mb-4">
            Invoice
          </h2>
          <dl className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-1.5 text-[13px] text-slate-700">
            <dt className="text-left text-slate-600">Referensi</dt>
            <dd className="font-mono-num font-medium text-slate-800 text-right">
              {invoice.referenceNo || '-'}
            </dd>
            <dt className="text-left text-slate-600">Tanggal</dt>
            <dd className="font-mono-num text-slate-800 text-right">
              {formatDateSlash(invoice.issueDate)}
            </dd>
            <dt className="text-left text-slate-600">Tgl. Jatuh Tempo</dt>
            <dd className="font-mono-num text-slate-800 text-right">
              {formatDateSlash(invoice.dueDate)}
            </dd>
          </dl>
        </div>
      </div>

      {/* Info Perusahaan & Tagihan Untuk */}
      <div className="grid grid-cols-2 gap-10 mt-10">
        <div>
          <h3 className="text-[13px] font-bold text-slate-800 pb-2 border-b border-slate-500">
            Info Perusahaan
          </h3>
          <p className="mt-3 text-[13.5px] font-bold text-[#2E608B]">
            {invoice.companyName}
          </p>
          <div className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600 whitespace-pre-line">
            {invoice.companyAddress}
          </div>
          {invoice.companyPhone && (
            <p className="mt-1 text-[12.5px] text-slate-600">
              Telp: {invoice.companyPhone}
            </p>
          )}
          {invoice.companyEmail && (
            <p className="text-[12.5px] text-slate-600">
              Email: {invoice.companyEmail}
            </p>
          )}
        </div>

        <div>
          <h3 className="text-[13px] font-bold text-slate-800 pb-2 border-b border-slate-500">
            Tagihan Untuk
          </h3>
          <p className="mt-3 text-[13.5px] font-bold text-[#2E608B]">
            {invoice.clientName}
          </p>
          <div className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600 whitespace-pre-line">
            {invoice.clientAddress}
          </div>
          {invoice.clientPhone && (
            <p className="mt-1 text-[12.5px] text-slate-600">
              Telp: {invoice.clientPhone}
            </p>
          )}
          {invoice.clientEmail && (
            <p className="text-[12.5px] text-slate-600">
              Email: {invoice.clientEmail}
            </p>
          )}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="mt-9 overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-[#2D3B45] text-white">
              <th className="py-2.5 px-3 text-left font-semibold w-[20%]">Produk</th>
              <th className="py-2.5 px-3 text-left font-semibold w-[24%]">Deskripsi</th>
              <th className="py-2.5 px-2 text-center font-semibold w-[7%]">Qty</th>
              <th className="py-2.5 px-2 text-center font-semibold w-[9%]">Satuan</th>
              <th className="py-2.5 px-3 text-right font-semibold w-[14%]">Harga</th>
              <th className="py-2.5 px-2 text-center font-semibold w-[7%]">Disc</th>
              <th className="py-2.5 px-2 text-center font-semibold w-[7%]">Pajak</th>
              <th className="py-2.5 px-3 text-right font-semibold w-[12%]">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr
                key={idx}
                className={idx % 2 === 0 ? 'bg-[#F3F5F7]' : 'bg-white'}
              >
                <td className="py-3 px-3 align-top text-slate-700 leading-snug">
                  {item.product}
                </td>
                <td className="py-3 px-3 align-top text-slate-600 leading-snug">
                  {item.description}
                </td>
                <td className="py-3 px-2 align-middle text-center font-mono-num text-slate-700">
                  {item.qty}
                </td>
                <td className="py-3 px-2 align-middle text-center text-slate-700">
                  {item.unit || 'PC'}
                </td>
                <td className="py-3 px-3 align-middle text-right font-mono-num text-slate-700 whitespace-nowrap">
                  {formatNumberEN(item.price)}
                </td>
                <td className="py-3 px-2 align-middle text-center font-mono-num text-slate-700">
                  {item.discount || 0}
                </td>
                <td className="py-3 px-2 align-middle text-center font-mono-num text-slate-700">
                  {item.taxRate > 0 ? `${item.taxRate}%` : '-'}
                </td>
                <td className="py-3 px-3 align-middle text-right font-mono-num text-slate-800 whitespace-nowrap">
                  {formatNumberEN(item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals Section */}
      <div className="mt-8 flex justify-end">
        <div className="w-full max-w-[360px] text-[13px]">
          <div className="space-y-2">
            <div className="flex justify-between gap-6">
              <span className="font-semibold text-slate-700 text-right flex-1">
                Subtotal
              </span>
              <span className="font-mono-num text-slate-800 w-36 text-right">
                {formatRp(invoice.subtotal)}
              </span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="font-semibold text-slate-700 text-right flex-1">
                Pajak
              </span>
              <span className="font-mono-num text-slate-800 w-36 text-right">
                {formatRp(invoice.taxTotal)}
              </span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="font-semibold text-slate-700 text-right flex-1">
                Total
              </span>
              <span className="font-mono-num text-slate-800 w-36 text-right">
                {formatRp(invoice.total)}
              </span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="font-semibold text-slate-700 text-right flex-1">
                Pajak Inclusive
              </span>
              <span className="font-mono-num text-slate-800 w-36 text-right">
                {formatRp(invoice.taxInclusive)}
              </span>
            </div>
            {invoice.paidAmount > 0 && (
              <div className="flex justify-between gap-6">
                <span className="font-semibold text-slate-700 text-right flex-1">
                  Lunas
                </span>
                <span className="font-mono-num text-slate-800 w-36 text-right">
                  Rp ({formatNumberEN(invoice.paidAmount)})
                </span>
              </div>
            )}
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-700 flex justify-between gap-6">
            <span className="font-bold text-slate-900 text-right flex-1">
              Jumlah Tertagih:
            </span>
            <span className="font-mono-num font-bold text-slate-900 w-36 text-right">
              {formatRp(invoice.balanceDue)}
            </span>
          </div>

          {invoice.paymentDate && (
            <div className="mt-5 text-center pl-16 text-[13px] font-medium text-slate-700">
              {formatDateDayMonthYear(invoice.paymentDate)}
            </div>
          )}
        </div>
      </div>

      {/* Notes & Signature Footer */}
      <div className="mt-10 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-start justify-between gap-8">
        {invoice.notes ? (
          <div className="flex-1 text-[12px] text-slate-600">
            <p className="font-semibold text-slate-700 mb-1">Catatan:</p>
            <p className="whitespace-pre-line leading-relaxed">{invoice.notes}</p>
          </div>
        ) : (
          <div />
        )}

        <div className="w-56 ml-auto text-center shrink-0 pt-2">
          <p className="text-[12.5px] text-slate-700">Hormat kami,</p>
          <div className="h-20" />
          <div className="border-t border-slate-400 pt-1.5">
            <p className="text-[13px] font-bold text-slate-800">
              {invoice.companyName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
