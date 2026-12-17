import { jsPDF } from 'jspdf';
import type { InvoiceRecord, LogoType, ReceiptRecord } from '../types';
import { getLogoPngDataUrl } from '../components/AlsyaLogo';
import {
  formatDateDayMonthYear,
  formatDateMonthDayYear,
  formatDateSlash,
  formatNumberEN,
  formatRp,
} from './formatters';

function renderInvoiceOntoPdf(
  doc: jsPDF,
  invoice: InvoiceRecord,
  logoData: string
): void {
  const pageW = 210;
  const margin = 15;
  const contentW = pageW - margin * 2;

  // 1. Logo (top-left)
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, 14, 34, 34);
  }

  // 2. Title "Invoice" (top-right) & Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(46, 96, 139);
  doc.text('Invoice', pageW - margin, 26, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  const metaLabelX = pageW - margin - 48;
  const metaValX = pageW - margin;

  doc.text('Referensi', metaLabelX, 34);
  doc.text(invoice.referenceNo, metaValX, 34, { align: 'right' });

  doc.text('Tanggal', metaLabelX, 39.5);
  doc.text(formatDateSlash(invoice.issueDate), metaValX, 39.5, { align: 'right' });

  doc.text('Tgl. Jatuh Tempo', metaLabelX, 45);
  doc.text(formatDateSlash(invoice.dueDate), metaValX, 45, { align: 'right' });

  // 3. Info Perusahaan & Tagihan Untuk (2 columns)
  let y = 58;
  const colGap = 14;
  const colW = (contentW - colGap) / 2;
  const rightColX = margin + colW + colGap;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 48, 56);
  doc.text('Info Perusahaan', margin, y);
  doc.text('Tagihan Untuk', rightColX, y);

  y += 2.5;
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.35);
  doc.line(margin, y, margin + colW, y);
  doc.line(rightColX, y, rightColX + colW, y);

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(46, 96, 139);
  doc.text(invoice.companyName, margin, y);
  doc.text(invoice.clientName, rightColX, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(68, 76, 86);

  const compLines = [
    ...doc.splitTextToSize(invoice.companyAddress || '', colW),
    ...(invoice.companyPhone ? [`Telp: ${invoice.companyPhone}`] : []),
    ...(invoice.companyEmail ? [`Email: ${invoice.companyEmail}`] : []),
  ];
  const clientLines = [
    ...doc.splitTextToSize(invoice.clientAddress || '', colW),
    ...(invoice.clientPhone ? [`Telp: ${invoice.clientPhone}`] : []),
    ...(invoice.clientEmail ? [`Email: ${invoice.clientEmail}`] : []),
  ];

  compLines.forEach((line: string, idx: number) => {
    doc.text(line, margin, y + idx * 4.3);
  });
  clientLines.forEach((line: string, idx: number) => {
    doc.text(line, rightColX, y + idx * 4.3);
  });

  const infoHeight = Math.max(compLines.length, clientLines.length) * 4.3;
  y += infoHeight + 10;

  // 4. Line Items Table
  const colWidths = [34, 42, 12, 15, 24, 14, 14, 25];
  const headers = ['Produk', 'Deskripsi', 'Qty', 'Satuan', 'Harga', 'Disc', 'Pajak', 'Jumlah'];
  const headerH = 9;

  doc.setFillColor(45, 59, 69);
  doc.rect(margin, y, contentW, headerH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(255, 255, 255);

  let cx = margin;
  headers.forEach((h, i) => {
    const alignRight = i === 2 || i === 4 || i === 5 || i === 6 || i === 7;
    const alignCenter = i === 2 || i === 3 || i === 5 || i === 6;
    if (alignCenter) {
      doc.text(h, cx + colWidths[i] / 2, y + 5.8, { align: 'center' });
    } else if (alignRight) {
      doc.text(h, cx + colWidths[i] - 2.5, y + 5.8, { align: 'right' });
    } else {
      doc.text(h, cx + 2.5, y + 5.8);
    }
    cx += colWidths[i];
  });

  y += headerH;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);

  invoice.items.forEach((item, idx) => {
    const prodLines = doc.splitTextToSize(item.product || '', colWidths[0] - 4);
    const descLines = doc.splitTextToSize(item.description || '', colWidths[1] - 4);
    const maxLines = Math.max(prodLines.length, descLines.length, 1);
    const rowH = Math.max(10, maxLines * 4.2 + 5);

    if (y + rowH > 260) {
      doc.addPage('a4', 'portrait');
      y = 20;
    }

    doc.setFillColor(
      idx % 2 === 0 ? 245 : 255,
      idx % 2 === 0 ? 246 : 255,
      idx % 2 === 0 ? 248 : 255
    );
    doc.rect(margin, y, contentW, rowH, 'F');

    doc.setTextColor(68, 76, 86);
    const textStartY = y + 5;
    const midY = y + rowH / 2 + 1.2;

    doc.text(prodLines, margin + 2.5, textStartY);
    doc.text(descLines, margin + colWidths[0] + 2.5, textStartY);

    let rx = margin + colWidths[0] + colWidths[1];
    doc.text(String(item.qty), rx + colWidths[2] / 2, midY, { align: 'center' });
    rx += colWidths[2];
    doc.text(item.unit || 'PC', rx + colWidths[3] / 2, midY, { align: 'center' });
    rx += colWidths[3];
    doc.text(formatNumberEN(item.price), rx + colWidths[4] - 2.5, midY, { align: 'right' });
    rx += colWidths[4];
    doc.text(String(item.discount || 0), rx + colWidths[5] / 2, midY, { align: 'center' });
    rx += colWidths[5];
    doc.text(item.taxRate > 0 ? `${item.taxRate}%` : '-', rx + colWidths[6] / 2, midY, {
      align: 'center',
    });
    rx += colWidths[6];
    doc.text(formatNumberEN(item.amount), rx + colWidths[7] - 2.5, midY, { align: 'right' });

    y += rowH;
  });

  // 5. Totals section
  y += 9;
  const labelX = pageW - margin - 52;
  const valX = pageW - margin;

  const drawTotalRow = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(bold ? 28 : 55, bold ? 36 : 65, bold ? 44 : 81);
    doc.text(label, labelX, y, { align: 'right' });
    doc.text(value, valX, y, { align: 'right' });
    y += 5.5;
  };

  drawTotalRow('Subtotal', formatRp(invoice.subtotal));
  drawTotalRow('Pajak', formatRp(invoice.taxTotal));
  drawTotalRow('Total', formatRp(invoice.total));
  drawTotalRow('Pajak Inclusive', formatRp(invoice.taxInclusive));
  if (invoice.paidAmount > 0) {
    drawTotalRow('Lunas', `Rp (${formatNumberEN(invoice.paidAmount)})`);
  }

  doc.setDrawColor(40, 48, 56);
  doc.setLineWidth(0.4);
  doc.line(margin + contentW * 0.45, y - 3, pageW - margin, y - 3);
  y += 1.5;

  drawTotalRow('Jumlah Tertagih:', formatRp(invoice.balanceDue), true);

  if (invoice.paymentDate) {
    y += 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(40, 48, 56);
    doc.text(formatDateDayMonthYear(invoice.paymentDate), labelX + 18, y, {
      align: 'center',
    });
  }

  // 6. Notes & Signature Footer
  y += 10;
  if (y + 38 > 280) {
    doc.addPage('a4', 'portrait');
    y = 22;
  }

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 7;

  if (invoice.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Catatan:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(invoice.notes, contentW - 68), margin, y + 4.5);
  }

  const sigCenterX = pageW - margin - 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text('Hormat kami,', sigCenterX, y, { align: 'center' });

  const sigLineY = y + 22;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(sigCenterX - 26, sigLineY, sigCenterX + 26, sigLineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(invoice.companyName, sigCenterX, sigLineY + 5, { align: 'center' });
}

function renderReceiptOntoPdf(
  doc: jsPDF,
  receipt: ReceiptRecord,
  logoData: string
): void {
  const pageW = 210;
  const margin = 12;
  const contentW = pageW - margin * 2;

  // 1. Logo
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, 10, 30, 30);
  }

  // 2. Company info center-left
  const infoX = margin + 35;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(receipt.companyName, infoX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(31, 41, 55);
  const compLines = [
    ...doc.splitTextToSize(receipt.companyAddress || '', 68),
    ...(receipt.companyPhone ? [`Telp: ${receipt.companyPhone}`] : []),
    ...(receipt.companyEmail ? [`Email: ${receipt.companyEmail}`] : []),
  ];
  compLines.forEach((line: string, idx: number) => {
    doc.text(line, infoX, 18.5 + idx * 3.9);
  });

  // 3. Right Title KUITANSI & Numbers
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 24, 39);
  doc.text('KUITANSI', pageW - margin, 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const numLabelX = pageW - margin - 26;
  const numValX = pageW - margin;
  doc.text('Payment No.', numLabelX, 24, { align: 'right' });
  doc.text(receipt.paymentNo, numValX, 24, { align: 'right' });

  if (receipt.invoiceNo) {
    doc.text('Invoice No.', numLabelX, 29, { align: 'right' });
    doc.text(receipt.invoiceNo, numValX, 29, { align: 'right' });
  }

  let y = 45;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);

  // 4. Rows
  const valColX = margin + 40;
  const valColW = contentW - 40;

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Terima Dari', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(receipt.receivedFrom, valColX + 2, y);
  doc.setDrawColor(180, 188, 196);
  doc.setLineWidth(0.25);
  doc.line(valColX, y + 3.5, pageW - margin, y + 3.5);

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.text('Banyaknya Uang', margin, y);

  const wordsLines = doc.splitTextToSize(receipt.amountInWords, valColW - 8);
  const stripeH = Math.max(9, wordsLines.length * 4.5 + 4);
  const stripeTop = y - 5.2;
  doc.setDrawColor(210, 214, 220);
  doc.setLineWidth(0.35);
  for (let sy = stripeTop; sy <= stripeTop + stripeH; sy += 1.1) {
    doc.line(valColX, sy, pageW - margin - 6, sy);
  }
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(17, 24, 39);
  doc.text(wordsLines, valColX + 2, y);

  doc.setDrawColor(180, 188, 196);
  doc.setLineWidth(0.25);
  doc.line(valColX, stripeTop + stripeH + 2, pageW - margin, stripeTop + stripeH + 2);

  y = stripeTop + stripeH + 9;
  doc.setFont('helvetica', 'bold');
  doc.text('Untuk pembayaran', margin, y);
  doc.setFont('helvetica', 'normal');
  const forLines = doc.splitTextToSize(receipt.paymentFor, valColW - 4);
  doc.text(forLines, valColX + 2, y);

  const forEndY = y + Math.max(1, forLines.length) * 4.5 + 2;
  doc.setDrawColor(180, 188, 196);
  doc.line(valColX, forEndY, pageW - margin, forEndY);

  const bottomDividerY = Math.min(Math.max(forEndY + 6, 90), 106);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(margin, bottomDividerY, pageW - margin, bottomDividerY);

  const bottomY = bottomDividerY + 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(17, 24, 39);
  doc.text('Jumlah Rp', margin, bottomY);

  const boxX = margin + 32;
  const boxY = bottomY - 6.5;
  const boxW = 48;
  const boxH = 10;
  doc.setDrawColor(205, 210, 216);
  doc.setLineWidth(0.35);
  for (let sy = boxY; sy <= boxY + boxH; sy += 1.05) {
    doc.line(boxX, sy, boxX + boxW, sy);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(formatNumberEN(receipt.amount), boxX + 3, bottomY);

  const sigCenterX = pageW - margin - 34;
  const sigTopY = bottomDividerY + 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(31, 41, 55);
  doc.text(formatDateMonthDayYear(receipt.receiptDate), sigCenterX, sigTopY, {
    align: 'center',
  });

  const sigLineY = sigTopY + 17;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(sigCenterX - 25, sigLineY, sigCenterX + 25, sigLineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(receipt.companyName, sigCenterX, sigLineY + 5, { align: 'center' });
}

export async function exportInvoiceToPdf(
  invoice: InvoiceRecord,
  logoType: LogoType = 'alsya',
  customLogoDataUrl = ''
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const logoData = await getLogoPngDataUrl(logoType, customLogoDataUrl);
  renderInvoiceOntoPdf(doc, invoice, logoData);
  const safeFilename = (invoice.referenceNo || 'Invoice').replace(/[/\\?%*:|"<>]/g, '-');
  doc.save(`Invoice-${safeFilename}.pdf`);
}

export async function exportBulkInvoicesToPdf(
  invoices: InvoiceRecord[],
  logoType: LogoType = 'alsya',
  customLogoDataUrl = ''
): Promise<void> {
  if (invoices.length === 0) return;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const logoData = await getLogoPngDataUrl(logoType, customLogoDataUrl);
  invoices.forEach((inv, idx) => {
    if (idx > 0) doc.addPage('a4', 'portrait');
    renderInvoiceOntoPdf(doc, inv, logoData);
  });
  doc.save(`Bulk-Invoice-${invoices.length}-Dokumen.pdf`);
}

export async function exportReceiptToPdf(
  receipt: ReceiptRecord,
  logoType: LogoType = 'alsya',
  customLogoDataUrl = ''
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [210, 148],
  });
  const logoData = await getLogoPngDataUrl(logoType, customLogoDataUrl);
  renderReceiptOntoPdf(doc, receipt, logoData);
  const safeFilename = (receipt.paymentNo || 'Kuitansi').replace(/[/\\?%*:|"<>]/g, '-');
  doc.save(`Kuitansi-${safeFilename}.pdf`);
}

export async function exportBulkReceiptsToPdf(
  receipts: ReceiptRecord[],
  logoType: LogoType = 'alsya',
  customLogoDataUrl = ''
): Promise<void> {
  if (receipts.length === 0) return;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [210, 148],
  });
  const logoData = await getLogoPngDataUrl(logoType, customLogoDataUrl);
  receipts.forEach((rec, idx) => {
    if (idx > 0) doc.addPage([210, 148], 'landscape');
    renderReceiptOntoPdf(doc, rec, logoData);
  });
  doc.save(`Bulk-Kuitansi-${receipts.length}-Dokumen.pdf`);
}
