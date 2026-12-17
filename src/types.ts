export const ADMIN_EMAIL = 'matthelosh@gmail.com';

export interface AllowedUserRecord {
  id: string;
  email: string;
  label: string;
  addedByUid: string;
  createdAtMs?: number;
}

export type LogoType = 'alsya' | 'custom';

export interface BusinessProfile {
  id?: string;
  ownerId: string;
  companyName: string;
  address: string;
  phone: string;
  email: string;
  logoType: LogoType;
  customLogoDataUrl: string;
}

export interface ClientRecord {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface InvoiceItem {
  product: string;
  description: string;
  qty: number;
  unit: string;
  price: number;
  discount: number; // percentage 0..100
  taxRate: number; // percentage 0..100
  amount: number;
}

export type InvoiceStatus = 'draft' | 'unpaid' | 'partial' | 'paid' | 'void';

export interface InvoiceRecord {
  id: string;
  ownerId: string;
  referenceNo: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  paymentDate: string; // YYYY-MM-DD or ''
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  clientEmail: string;
  items: InvoiceItem[];
  subtotal: number;
  taxTotal: number;
  taxInclusive: number;
  total: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type ReceiptStatus = 'issued' | 'void';

export interface ReceiptRecord {
  id: string;
  ownerId: string;
  paymentNo: string;
  invoiceNo: string;
  invoiceId: string;
  receiptDate: string; // YYYY-MM-DD
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  receivedFrom: string;
  amount: number;
  amountInWords: string;
  paymentFor: string;
  status: ReceiptStatus;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export const DEFAULT_BUSINESS_PROFILE: Omit<BusinessProfile, 'ownerId'> = {
  companyName: 'Alsya Sederhana',
  address: 'Petungsewu RT. 14 RW. 04 Kec. Wagir,\nMalang,\nJawa Timur, 65158\nIndonesia',
  phone: '085173303784',
  email: 'matthelosh@gmail.com',
  logoType: 'alsya',
  customLogoDataUrl: '',
};

export const SAMPLE_CLIENT: Omit<ClientRecord, 'id' | 'ownerId'> = {
  name: 'SD Negeri 1 Bedalisodo',
  address: 'Jl.Raya Sengon No. 293,\nSengon, Dalisodo, Kec. Wagir, Malang,\nJawa Timur, 65158\nIndonesia',
  phone: '08585858585',
  email: 'tu@sdn1-bedalisodo.sch.id',
};

export const SAMPLE_INVOICE: Omit<InvoiceRecord, 'id' | 'ownerId'> = {
  referenceNo: 'INV/2018/005',
  issueDate: '2026-10-10',
  dueDate: '2026-10-20',
  paymentDate: '2026-11-05',
  companyName: DEFAULT_BUSINESS_PROFILE.companyName,
  companyAddress: DEFAULT_BUSINESS_PROFILE.address,
  companyPhone: DEFAULT_BUSINESS_PROFILE.phone,
  companyEmail: DEFAULT_BUSINESS_PROFILE.email,
  clientName: SAMPLE_CLIENT.name,
  clientAddress: SAMPLE_CLIENT.address,
  clientPhone: SAMPLE_CLIENT.phone,
  clientEmail: SAMPLE_CLIENT.email,
  items: [
    {
      product: 'Biaya Sewa hosting dan maintenance web app SD Negeri 1 Bedalisodo',
      description: 'Biaya Sewa hosting dan maintenance web app SD Negeri 1 Bedalisodo',
      qty: 1,
      unit: 'PC',
      price: 300000,
      discount: 0,
      taxRate: 0,
      amount: 300000,
    },
  ],
  subtotal: 300000,
  taxTotal: 0,
  taxInclusive: 0,
  total: 300000,
  paidAmount: 300000,
  balanceDue: 0,
  status: 'paid',
  notes: '',
};

export const SAMPLE_RECEIPT: Omit<ReceiptRecord, 'id' | 'ownerId'> = {
  paymentNo: 'PYI/2026/0012',
  invoiceNo: 'INV/2018/005',
  invoiceId: '',
  receiptDate: '2026-10-12',
  companyName: DEFAULT_BUSINESS_PROFILE.companyName,
  companyAddress: DEFAULT_BUSINESS_PROFILE.address,
  companyPhone: DEFAULT_BUSINESS_PROFILE.phone,
  companyEmail: DEFAULT_BUSINESS_PROFILE.email,
  receivedFrom: 'SD Negeri 1 Bedalisodo',
  amount: 300000,
  amountInWords: 'Tiga Ratus Ribu Rupiah',
  paymentFor: 'Pembayaran biaya hosting dan maintenance web app Bulan Oktober 2026',
  status: 'issued',
};
