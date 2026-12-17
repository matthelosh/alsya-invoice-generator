import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  AllowedUserRecord,
  BusinessProfile,
  ClientRecord,
  DEFAULT_BUSINESS_PROFILE,
  InvoiceItem,
  InvoiceRecord,
  ReceiptRecord,
  SAMPLE_CLIENT,
  SAMPLE_INVOICE,
  SAMPLE_RECEIPT,
} from '../types';
import { calculateInvoiceTotals, clampStr } from '../utils/formatters';

export function emailToDocKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]/g, '_')
    .slice(0, 128);
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

export async function checkUserAuthorized(email?: string | null): Promise<boolean> {
  if (!email) return false;
  if (isBootstrappedAdminEmail(email)) return true;
  const key = emailToDocKey(email);
  if (!key) return false;
  const path = `allowedUsers/${key}`;
  try {
    const snap = await getDoc(doc(db, 'allowedUsers', key));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllowedUsers(): Promise<AllowedUserRecord[]> {
  const path = 'allowedUsers';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: data.email || '',
          label: data.label || '',
          addedByUid: data.addedByUid || '',
          createdAtMs: tsToMs(data.createdAt),
        } as AllowedUserRecord;
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAllowedUser(
  adminUid: string,
  email: string,
  label: string
): Promise<AllowedUserRecord> {
  const cleanEmail = clampStr(email.toLowerCase(), 150);
  const key = emailToDocKey(cleanEmail);
  const path = `allowedUsers/${key}`;
  const cleanLabel = clampStr(label, 100);

  try {
    await setDoc(doc(db, 'allowedUsers', key), {
      email: cleanEmail,
      label: cleanLabel,
      addedByUid: adminUid,
      createdAt: serverTimestamp(),
    });
    return {
      id: key,
      email: cleanEmail,
      label: cleanLabel,
      addedByUid: adminUid,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAllowedUser(allowedId: string): Promise<void> {
  const path = `allowedUsers/${allowedId}`;
  try {
    await deleteDoc(doc(db, 'allowedUsers', allowedId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function sanitizeItems(items: InvoiceItem[]): InvoiceItem[] {
  const safe = (items.length > 0 ? items : SAMPLE_INVOICE.items).slice(0, 20);
  return safe.map((it) => ({
    product: clampStr(it.product || 'Produk / Jasa', 200) || 'Produk / Jasa',
    description: clampStr(it.description || '', 500),
    qty: Math.min(1_000_000, Math.max(0.01, Number(it.qty) || 1)),
    unit: clampStr(it.unit || 'PC', 30) || 'PC',
    price: Math.min(1_000_000_000_000, Math.max(0, Number(it.price) || 0)),
    discount: Math.min(100, Math.max(0, Number(it.discount) || 0)),
    taxRate: Math.min(100, Math.max(0, Number(it.taxRate) || 0)),
    amount: Math.min(1_000_000_000_000, Math.max(0, Number(it.amount) || 0)),
  }));
}

// --- Business Profile ---

export async function fetchBusinessProfile(uid: string): Promise<BusinessProfile | null> {
  const path = `businessProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'businessProfiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      ownerId: d.ownerId,
      companyName: d.companyName,
      address: d.address,
      phone: d.phone,
      email: d.email,
      logoType: d.logoType === 'custom' ? 'custom' : 'alsya',
      customLogoDataUrl: d.customLogoDataUrl || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBusinessProfile(
  uid: string,
  profile: Omit<BusinessProfile, 'id' | 'ownerId'>
): Promise<BusinessProfile> {
  const path = `businessProfiles/${uid}`;
  const docRef = doc(db, 'businessProfiles', uid);
  const payload = {
    ownerId: uid,
    companyName: clampStr(profile.companyName, 150) || DEFAULT_BUSINESS_PROFILE.companyName,
    address: clampStr(profile.address, 500),
    phone: clampStr(profile.phone, 50),
    email: clampStr(profile.email, 150),
    logoType: profile.logoType === 'custom' && profile.customLogoDataUrl ? 'custom' : 'alsya',
    customLogoDataUrl: clampStr(profile.customLogoDataUrl || '', 250_000),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        companyName: payload.companyName,
        address: payload.address,
        phone: payload.phone,
        email: payload.email,
        logoType: payload.logoType,
        customLogoDataUrl: payload.customLogoDataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id: uid, ...payload, logoType: payload.logoType as 'alsya' | 'custom' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Clients ---

export async function fetchClients(uid: string): Promise<ClientRecord[]> {
  const path = 'clients';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          name: data.name,
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        } as ClientRecord;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveClient(
  uid: string,
  client: Omit<ClientRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
  existingId?: string
): Promise<ClientRecord> {
  const colRef = collection(db, 'clients');
  const targetRef = existingId ? doc(colRef, existingId) : doc(colRef);
  const path = `clients/${targetRef.id}`;

  const clean = {
    ownerId: uid,
    name: clampStr(client.name, 150) || 'Klien Baru',
    address: clampStr(client.address, 500),
    phone: clampStr(client.phone, 50),
    email: clampStr(client.email, 150),
  };

  try {
    if (existingId) {
      await updateDoc(targetRef, {
        name: clean.name,
        address: clean.address,
        phone: clean.phone,
        email: clean.email,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(targetRef, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: targetRef.id,
      ...clean,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeClient(clientId: string): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importClientsBatch(
  uid: string,
  clientsInput: Array<Omit<ClientRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>>
): Promise<ClientRecord[]> {
  if (clientsInput.length === 0) return [];
  const colRef = collection(db, 'clients');
  const createdRecords: ClientRecord[] = [];
  const CHUNK_SIZE = 400;

  try {
    for (let i = 0; i < clientsInput.length; i += CHUNK_SIZE) {
      const chunk = clientsInput.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);

      for (const client of chunk) {
        const targetRef = doc(colRef);
        const clean = {
          ownerId: uid,
          name: clampStr(client.name, 150) || 'Klien Baru',
          address: clampStr(client.address, 500),
          phone: clampStr(client.phone, 50),
          email: clampStr(client.email, 150),
        };
        batch.set(targetRef, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdRecords.push({
          id: targetRef.id,
          ...clean,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
      }

      await batch.commit();
    }
    return createdRecords;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clients');
  }
}

// --- Invoices ---

export async function fetchInvoices(uid: string): Promise<InvoiceRecord[]> {
  const path = 'invoices';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          referenceNo: data.referenceNo,
          issueDate: data.issueDate,
          dueDate: data.dueDate,
          paymentDate: data.paymentDate || '',
          companyName: data.companyName,
          companyAddress: data.companyAddress || '',
          companyPhone: data.companyPhone || '',
          companyEmail: data.companyEmail || '',
          clientName: data.clientName,
          clientAddress: data.clientAddress || '',
          clientPhone: data.clientPhone || '',
          clientEmail: data.clientEmail || '',
          items: Array.isArray(data.items) ? data.items : [],
          subtotal: Number(data.subtotal) || 0,
          taxTotal: Number(data.taxTotal) || 0,
          taxInclusive: Number(data.taxInclusive) || 0,
          total: Number(data.total) || 0,
          paidAmount: Number(data.paidAmount) || 0,
          balanceDue: Number(data.balanceDue) || 0,
          status: data.status || 'unpaid',
          notes: data.notes || '',
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        } as InvoiceRecord;
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveInvoice(
  uid: string,
  draft: Omit<InvoiceRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
  existingId?: string
): Promise<InvoiceRecord> {
  const colRef = collection(db, 'invoices');
  const targetRef = existingId ? doc(colRef, existingId) : doc(colRef);
  const path = `invoices/${targetRef.id}`;

  const sanitizedItems = sanitizeItems(draft.items);
  const calc = calculateInvoiceTotals(sanitizedItems, draft.paidAmount, draft.status);

  const payload = {
    ownerId: uid,
    referenceNo: clampStr(draft.referenceNo, 60) || 'INV/2026/001',
    issueDate: clampStr(draft.issueDate, 20),
    dueDate: clampStr(draft.dueDate, 20),
    paymentDate: clampStr(draft.paymentDate || '', 20),
    companyName: clampStr(draft.companyName, 150) || DEFAULT_BUSINESS_PROFILE.companyName,
    companyAddress: clampStr(draft.companyAddress, 500),
    companyPhone: clampStr(draft.companyPhone, 50),
    companyEmail: clampStr(draft.companyEmail, 150),
    clientName: clampStr(draft.clientName, 150) || 'Pelanggan',
    clientAddress: clampStr(draft.clientAddress, 500),
    clientPhone: clampStr(draft.clientPhone, 50),
    clientEmail: clampStr(draft.clientEmail, 150),
    items: calc.items,
    subtotal: calc.subtotal,
    taxTotal: calc.taxTotal,
    taxInclusive: calc.taxInclusive,
    total: calc.total,
    paidAmount: calc.paidAmount,
    balanceDue: calc.balanceDue,
    status: calc.status,
    notes: clampStr(draft.notes || '', 1000),
  };

  try {
    if (existingId) {
      await updateDoc(targetRef, {
        referenceNo: payload.referenceNo,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paymentDate: payload.paymentDate,
        companyName: payload.companyName,
        companyAddress: payload.companyAddress,
        companyPhone: payload.companyPhone,
        companyEmail: payload.companyEmail,
        clientName: payload.clientName,
        clientAddress: payload.clientAddress,
        clientPhone: payload.clientPhone,
        clientEmail: payload.clientEmail,
        items: payload.items,
        subtotal: payload.subtotal,
        taxTotal: payload.taxTotal,
        taxInclusive: payload.taxInclusive,
        total: payload.total,
        paidAmount: payload.paidAmount,
        balanceDue: payload.balanceDue,
        status: payload.status,
        notes: payload.notes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(targetRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: targetRef.id,
      ...payload,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function voidInvoice(invoiceId: string): Promise<void> {
  const path = `invoices/${invoiceId}`;
  try {
    await updateDoc(doc(db, 'invoices', invoiceId), {
      status: 'void',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeInvoice(invoiceId: string): Promise<void> {
  const path = `invoices/${invoiceId}`;
  try {
    await deleteDoc(doc(db, 'invoices', invoiceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Receipts (Kuitansi) ---

export async function fetchReceipts(uid: string): Promise<ReceiptRecord[]> {
  const path = 'receipts';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          paymentNo: data.paymentNo,
          invoiceNo: data.invoiceNo || '',
          invoiceId: data.invoiceId || '',
          receiptDate: data.receiptDate,
          companyName: data.companyName,
          companyAddress: data.companyAddress || '',
          companyPhone: data.companyPhone || '',
          companyEmail: data.companyEmail || '',
          receivedFrom: data.receivedFrom,
          amount: Number(data.amount) || 0,
          amountInWords: data.amountInWords,
          paymentFor: data.paymentFor,
          status: data.status || 'issued',
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        } as ReceiptRecord;
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveReceipt(
  uid: string,
  draft: Omit<ReceiptRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>,
  existingId?: string,
  linkedInvoice?: InvoiceRecord | null
): Promise<{ receipt: ReceiptRecord; updatedInvoice?: InvoiceRecord }> {
  const colRef = collection(db, 'receipts');
  const targetRef = existingId ? doc(colRef, existingId) : doc(colRef);
  const path = `receipts/${targetRef.id}`;

  const clean = {
    ownerId: uid,
    paymentNo: clampStr(draft.paymentNo, 60) || 'PYI/2026/0001',
    invoiceNo: clampStr(draft.invoiceNo || '', 60),
    invoiceId: clampStr(draft.invoiceId || '', 128),
    receiptDate: clampStr(draft.receiptDate, 20),
    companyName: clampStr(draft.companyName, 150) || DEFAULT_BUSINESS_PROFILE.companyName,
    companyAddress: clampStr(draft.companyAddress, 500),
    companyPhone: clampStr(draft.companyPhone, 50),
    companyEmail: clampStr(draft.companyEmail, 150),
    receivedFrom: clampStr(draft.receivedFrom, 150) || 'Pelanggan',
    amount: Math.min(1_000_000_000_000, Math.max(1, Number(draft.amount) || 1)),
    amountInWords: clampStr(draft.amountInWords, 400) || 'Satu Rupiah',
    paymentFor: clampStr(draft.paymentFor, 500) || 'Pembayaran tagihan',
    status: draft.status === 'void' ? 'void' : 'issued',
  } as const;

  try {
    let updatedInvoice: InvoiceRecord | undefined;

    if (!existingId && linkedInvoice && linkedInvoice.status !== 'void') {
      // Atomic batch write: create receipt + update invoice payment progress
      const batch = writeBatch(db);
      batch.set(targetRef, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const newPaid = Math.min(
        linkedInvoice.total,
        Math.round((linkedInvoice.paidAmount + clean.amount) * 100) / 100
      );
      const newBalance = Math.max(
        0,
        Math.round((linkedInvoice.total - newPaid) * 100) / 100
      );
      const newStatus = newBalance === 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

      const invRef = doc(db, 'invoices', linkedInvoice.id);
      batch.update(invRef, {
        paidAmount: newPaid,
        balanceDue: newBalance,
        paymentDate: clean.receiptDate,
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      updatedInvoice = {
        ...linkedInvoice,
        paidAmount: newPaid,
        balanceDue: newBalance,
        paymentDate: clean.receiptDate,
        status: newStatus,
        updatedAtMs: Date.now(),
      };
    } else if (existingId) {
      await updateDoc(targetRef, {
        paymentNo: clean.paymentNo,
        invoiceNo: clean.invoiceNo,
        invoiceId: clean.invoiceId,
        receiptDate: clean.receiptDate,
        companyName: clean.companyName,
        companyAddress: clean.companyAddress,
        companyPhone: clean.companyPhone,
        companyEmail: clean.companyEmail,
        receivedFrom: clean.receivedFrom,
        amount: clean.amount,
        amountInWords: clean.amountInWords,
        paymentFor: clean.paymentFor,
        status: clean.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(targetRef, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      receipt: {
        id: targetRef.id,
        ...clean,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      },
      updatedInvoice,
    };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function voidReceipt(receiptId: string): Promise<void> {
  const path = `receipts/${receiptId}`;
  try {
    await updateDoc(doc(db, 'receipts', receiptId), {
      status: 'void',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReceipt(receiptId: string): Promise<void> {
  const path = `receipts/${receiptId}`;
  try {
    await deleteDoc(doc(db, 'receipts', receiptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Explicit User-Triggered Sample Seeding ---

export async function seedSampleAlsyaData(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const profileRef = doc(db, 'businessProfiles', uid);
  const clientRef = doc(collection(db, 'clients'));
  const invoiceRef = doc(collection(db, 'invoices'));
  const receiptRef = doc(collection(db, 'receipts'));

  batch.set(profileRef, {
    ownerId: uid,
    ...DEFAULT_BUSINESS_PROFILE,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(clientRef, {
    ownerId: uid,
    ...SAMPLE_CLIENT,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(invoiceRef, {
    ownerId: uid,
    ...SAMPLE_INVOICE,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(receiptRef, {
    ownerId: uid,
    ...SAMPLE_RECEIPT,
    invoiceId: invoiceRef.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_sample');
  }
}

export interface BulkPairInput {
  invoice?: Omit<InvoiceRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>;
  receipt?: Omit<ReceiptRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>;
}

export async function saveBulkDocumentsBatch(
  uid: string,
  pairs: BulkPairInput[]
): Promise<{ invoices: InvoiceRecord[]; receipts: ReceiptRecord[] }> {
  if (pairs.length === 0) return { invoices: [], receipts: [] };

  const invCol = collection(db, 'invoices');
  const recCol = collection(db, 'receipts');
  const createdInvoices: InvoiceRecord[] = [];
  const createdReceipts: ReceiptRecord[] = [];
  const MAX_OPS_PER_BATCH = 400;

  try {
    let batch = writeBatch(db);
    let opCount = 0;

    for (const pair of pairs) {
      const neededOps = (pair.invoice ? 1 : 0) + (pair.receipt ? 1 : 0);
      if (opCount + neededOps > MAX_OPS_PER_BATCH) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }

      let createdInvoiceId = '';
      if (pair.invoice) {
        const invRef = doc(invCol);
        createdInvoiceId = invRef.id;
        const sanitizedItems = sanitizeItems(pair.invoice.items);
        const calc = calculateInvoiceTotals(
          sanitizedItems,
          pair.invoice.paidAmount,
          pair.invoice.status
        );
        const invPayload = {
          ownerId: uid,
          referenceNo: clampStr(pair.invoice.referenceNo, 60) || 'INV/2026/001',
          issueDate: clampStr(pair.invoice.issueDate, 20),
          dueDate: clampStr(pair.invoice.dueDate, 20),
          paymentDate: clampStr(pair.invoice.paymentDate || '', 20),
          companyName:
            clampStr(pair.invoice.companyName, 150) || DEFAULT_BUSINESS_PROFILE.companyName,
          companyAddress: clampStr(pair.invoice.companyAddress, 500),
          companyPhone: clampStr(pair.invoice.companyPhone, 50),
          companyEmail: clampStr(pair.invoice.companyEmail, 150),
          clientName: clampStr(pair.invoice.clientName, 150) || 'Pelanggan',
          clientAddress: clampStr(pair.invoice.clientAddress, 500),
          clientPhone: clampStr(pair.invoice.clientPhone, 50),
          clientEmail: clampStr(pair.invoice.clientEmail, 150),
          items: calc.items,
          subtotal: calc.subtotal,
          taxTotal: calc.taxTotal,
          taxInclusive: calc.taxInclusive,
          total: calc.total,
          paidAmount: calc.paidAmount,
          balanceDue: calc.balanceDue,
          status: calc.status,
          notes: clampStr(pair.invoice.notes || '', 1000),
        };
        batch.set(invRef, {
          ...invPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdInvoices.push({
          id: invRef.id,
          ...invPayload,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
        opCount++;
      }

      if (pair.receipt) {
        const recRef = doc(recCol);
        const recPayload = {
          ownerId: uid,
          paymentNo: clampStr(pair.receipt.paymentNo, 60) || 'PYI/2026/0001',
          invoiceNo: clampStr(pair.receipt.invoiceNo || '', 60),
          invoiceId: clampStr(createdInvoiceId || pair.receipt.invoiceId || '', 128),
          receiptDate: clampStr(pair.receipt.receiptDate, 20),
          companyName:
            clampStr(pair.receipt.companyName, 150) || DEFAULT_BUSINESS_PROFILE.companyName,
          companyAddress: clampStr(pair.receipt.companyAddress, 500),
          companyPhone: clampStr(pair.receipt.companyPhone, 50),
          companyEmail: clampStr(pair.receipt.companyEmail, 150),
          receivedFrom: clampStr(pair.receipt.receivedFrom, 150) || 'Pelanggan',
          amount: Math.min(1_000_000_000_000, Math.max(1, Number(pair.receipt.amount) || 1)),
          amountInWords: clampStr(pair.receipt.amountInWords, 400) || 'Satu Rupiah',
          paymentFor: clampStr(pair.receipt.paymentFor, 500) || 'Pembayaran tagihan',
          status: 'issued' as const,
        };
        batch.set(recRef, {
          ...recPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdReceipts.push({
          id: recRef.id,
          ...recPayload,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
        opCount++;
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }

    return { invoices: createdInvoices, receipts: createdReceipts };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bulk_generate_batch');
  }
}
