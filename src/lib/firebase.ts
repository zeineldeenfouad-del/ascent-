import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  MAX_USER_DESIGNS_PER_ACCOUNT,
  buildStorageKey,
  clampBgTolerance,
  normalizeBgMode,
  sanitizeDesignName,
  sanitizeOriginalFileName,
  type UserDesignMetadata,
} from './userDesigns';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  APP_OWNER_EMAIL,
  type CartItem,
  type EmailLookupResult,
  type EmailMessage,
  type Gender,
  type OrderRecord,
  type OrderStatus,
  type OwnerMessage,
  type PaymentMethod,
  type SavedLookRecord,
  type UserAccount,
} from '../types/studio';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const LOCAL_USERS_REGISTRY_KEY = 'ascent_shop_local_users_v1';
const LOCAL_OWNER_MESSAGES_KEY = 'ascent_shop_owner_messages_v1';
const LOCAL_ALL_ORDERS_KEY = 'ascent_shop_all_orders_v1';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item_1';
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const NON_EXISTENT_PHONE_MSG = 'The phone number does not exist.';

function isFictionalOrDummyDigits(nationalDigits: string, country?: string): boolean {
  if (!nationalDigits || nationalDigits.length < 7) return true;
  if (/^(\d)\1+$/.test(nationalDigits)) return true;
  if (/(\d)\1{6,}$/.test(nationalDigits)) return true;
  if (
    nationalDigits === '1234567' ||
    nationalDigits === '12345678' ||
    nationalDigits === '123456789' ||
    nationalDigits === '1234567890' ||
    nationalDigits === '987654321' ||
    nationalDigits === '0123456789'
  ) {
    return true;
  }
  // North America reserved fiction block 555-0100 through 555-0199
  if ((country === 'US' || country === 'CA') && /^\d{3}55501\d{2}$/.test(nationalDigits)) {
    return true;
  }
  return false;
}

/**
 * Validates whether an entered phone number corresponds to a real, valid
 * carrier/national numbering plan entry without SMS OTP verification.
 */
export function validatePhoneNumber(raw: string): {
  valid: boolean;
  normalized: string;
  formatted?: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Please enter your phone number.' };
  }
  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: NON_EXISTENT_PHONE_MSG,
    };
  }

  let candidate = trimmed.replace(/[\s().-]/g, '');
  if (candidate.startsWith('00')) {
    candidate = `+${candidate.slice(2)}`;
  }

  const digitsOnly = candidate.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return {
      valid: false,
      normalized: '',
      error: NON_EXISTENT_PHONE_MSG,
    };
  }

  let parsed = candidate.startsWith('+')
    ? parsePhoneNumberFromString(candidate)
    : undefined;

  if (!parsed && /^0?7\d{9}$/.test(digitsOnly)) {
    parsed = parsePhoneNumberFromString(digitsOnly, 'IQ');
  }
  if (!parsed) {
    const intlAttempt = parsePhoneNumberFromString(`+${digitsOnly}`);
    if (intlAttempt && intlAttempt.isValid()) {
      parsed = intlAttempt;
    }
  }
  if (!parsed) {
    for (const region of ['IQ', 'US', 'GB', 'AE', 'TR'] as const) {
      const localAttempt = parsePhoneNumberFromString(digitsOnly, region);
      if (localAttempt && localAttempt.isValid()) {
        parsed = localAttempt;
        break;
      }
    }
  }

  if (!parsed || !parsed.isValid() || isFictionalOrDummyDigits(parsed.nationalNumber, parsed.country)) {
    return {
      valid: false,
      normalized: '',
      error: NON_EXISTENT_PHONE_MSG,
    };
  }

  return {
    valid: true,
    normalized: parsed.number,
    formatted: parsed.formatInternational(),
  };
}

export async function hashTextSha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface StoredLocalCredential {
  uid: string;
  email: string;
  displayName: string;
  gender: Gender;
  passwordHash: string;
  phone?: string;
  phoneVerified?: boolean;
  createdAt: number;
}

function readLocalUsers(): StoredLocalCredential[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_REGISTRY_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalCredential[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: StoredLocalCredential[]) {
  try {
    localStorage.setItem(LOCAL_USERS_REGISTRY_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors
  }
}

export async function registerLocalCredential(params: {
  email: string;
  password: string;
  displayName: string;
  gender: Gender;
  phone?: string;
  phoneVerified?: boolean;
}): Promise<UserAccount> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const users = readLocalUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    throw new Error('(auth/email-already-in-use) Email already exists.');
  }
  const passwordHash = await hashTextSha256(`${normalizedEmail}:${params.password}`);
  const uid = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const entry: StoredLocalCredential = {
    uid,
    email: normalizedEmail,
    displayName: params.displayName.trim(),
    gender: params.gender,
    passwordHash,
    phone: params.phone,
    phoneVerified: params.phoneVerified,
    createdAt: Date.now(),
  };
  writeLocalUsers([entry, ...users]);
  return {
    uid,
    email: normalizedEmail,
    displayName: entry.displayName,
    gender: entry.gender,
    phone: entry.phone,
    phoneVerified: entry.phoneVerified,
    emailVerified: false,
    isLocalFallback: true,
  };
}

export async function verifyLocalCredential(
  email: string,
  password: string,
): Promise<UserAccount> {
  const normalizedEmail = email.trim().toLowerCase();
  const users = readLocalUsers();
  const found = users.find((u) => u.email === normalizedEmail);
  if (!found) {
    throw new Error('(auth/user-not-found) No account found for this email.');
  }
  const incomingHash = await hashTextSha256(`${normalizedEmail}:${password}`);
  if (incomingHash !== found.passwordHash) {
    throw new Error('(auth/wrong-password) Incorrect password for this email.');
  }
  return {
    uid: found.uid,
    email: found.email,
    displayName: found.displayName,
    gender: found.gender,
    phone: found.phone,
    phoneVerified: found.phoneVerified,
    emailVerified: false,
    isLocalFallback: true,
  };
}

export async function registerEmailInDirectory(params: {
  email: string;
  uid: string;
  displayName: string;
}): Promise<void> {
  const normalized = params.email.trim().toLowerCase();
  const hash = await hashTextSha256(normalized);
  const path = `email_directory/${hash}`;
  try {
    const existingSnap = await getDoc(doc(db, 'email_directory', hash));
    if (!existingSnap.exists()) {
      const firstName = params.displayName.trim().split(/\s+/)[0]?.slice(0, 40) || 'Member';
      await setDoc(doc(db, 'email_directory', hash), {
        hash,
        uid: params.uid,
        exists: true,
        firstName,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Email directory write skipped:', path, error);
  }
}

export async function checkEmailExistsInDirectory(email: string): Promise<EmailLookupResult> {
  const normalized = email.trim().toLowerCase();
  const hash = await hashTextSha256(normalized);
  const localMatch = readLocalUsers().find((u) => u.email === normalized);

  try {
    const snap = await getDoc(doc(db, 'email_directory', hash));
    if (snap.exists()) {
      const data = snap.data();
      return {
        status: 'exists',
        email: normalized,
        firstName: String(data.firstName || localMatch?.displayName || 'Member'),
        isOwnerEmail: normalized === APP_OWNER_EMAIL,
      };
    }
  } catch (error) {
    console.warn('Email directory lookup fallback:', error);
  }

  if (localMatch) {
    return {
      status: 'exists',
      email: normalized,
      firstName: localMatch.displayName.split(/\s+/)[0] || localMatch.displayName,
      isOwnerEmail: normalized === APP_OWNER_EMAIL,
    };
  }

  return {
    status: 'available',
    email: normalized,
    isOwnerEmail: normalized === APP_OWNER_EMAIL,
  };
}

export function readLocalOwnerMessages(): OwnerMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_OWNER_MESSAGES_KEY);
    return raw ? (JSON.parse(raw) as OwnerMessage[]) : [];
  } catch {
    return [];
  }
}

function saveLocalOwnerMessage(msg: OwnerMessage) {
  try {
    const existingList = readLocalOwnerMessages();
    localStorage.setItem(LOCAL_OWNER_MESSAGES_KEY, JSON.stringify([msg, ...existingList]));
  } catch {
    // Ignore storage quota errors
  }
}

export async function sendOwnerMessage(params: {
  senderEmail: string;
  senderName: string;
  senderUid?: string;
  message: string;
}): Promise<OwnerMessage> {
  const now = Date.now();
  const id = sanitizeId(`omsg_${now}_${Math.random().toString(36).slice(2, 7)}`);
  const cleanEmail = params.senderEmail.trim().toLowerCase().slice(0, 160);
  const cleanName = (params.senderName.trim() || cleanEmail.split('@')[0] || 'Visitor').slice(0, 80);
  const cleanMsg = params.message.trim().slice(0, 1000);
  const senderUid = auth.currentUser?.uid || '';

  const record: OwnerMessage = {
    id,
    senderEmail: cleanEmail,
    senderName: cleanName,
    senderUid: senderUid || params.senderUid,
    message: cleanMsg,
    status: 'sent',
    createdAt: now,
  };

  saveLocalOwnerMessage(record);

  const path = `owner_messages/${id}`;
  const firestorePayload: Record<string, unknown> = {
    id,
    senderEmail: cleanEmail,
    senderName: cleanName,
    message: cleanMsg,
    status: 'sent',
    createdAt: serverTimestamp(),
  };
  if (senderUid) {
    firestorePayload.senderUid = senderUid;
  }

  try {
    await Promise.race([
      setDoc(doc(db, 'owner_messages', id), firestorePayload),
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch (error) {
    console.warn('Owner message cloud sync skipped (saved locally):', path, error);
  }

  return record;
}

export async function fetchOwnerMessagesForOwner(): Promise<OwnerMessage[]> {
  const localMessages = readLocalOwnerMessages();
  if (!auth.currentUser) {
    return localMessages;
  }
  const path = 'owner_messages';
  try {
    const q = query(collection(db, 'owner_messages'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    const cloudMessages: OwnerMessage[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        senderEmail: String(data.senderEmail || ''),
        senderName: String(data.senderName || ''),
        senderUid: data.senderUid ? String(data.senderUid) : undefined,
        message: String(data.message || ''),
        status: data.status === 'read' ? 'read' : 'sent',
        createdAt:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
    const seen = new Set(cloudMessages.map((m) => m.id));
    const merged = [...cloudMessages, ...localMessages.filter((m) => !seen.has(m.id))];
    return merged.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.warn('Owner message list fallback:', path, error);
    return localMessages;
  }
}

export function readLocalAllOrders(): OrderRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ALL_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as OrderRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalAllOrder(order: OrderRecord) {
  try {
    const existingList = readLocalAllOrders();
    const filtered = existingList.filter((o) => o.id !== order.id);
    localStorage.setItem(LOCAL_ALL_ORDERS_KEY, JSON.stringify([order, ...filtered]));
  } catch {
    // Ignore storage quota errors
  }
}

export async function recordOrderInOwnerDirectory(
  order: OrderRecord,
  uid?: string,
): Promise<void> {
  saveLocalAllOrder(order);
  const currentUid = uid || auth.currentUser?.uid;
  if (!currentUid || !auth.currentUser) return;

  const cleanId = sanitizeId(order.id);
  try {
    await setDoc(doc(db, 'all_orders', cleanId), {
      id: cleanId,
      uid: currentUid,
      orderNumber: order.orderNumber.slice(0, 32),
      customerName: order.customerName.slice(0, 80),
      customerEmail: order.customerEmail.slice(0, 160),
      phone: order.phone.slice(0, 40),
      phoneVerified: Boolean(order.phoneVerified),
      shippingAddress: order.shippingAddress.slice(0, 240),
      city: order.city.slice(0, 80),
      paymentMethod: order.paymentMethod,
      ...(order.cardBrand ? { cardBrand: order.cardBrand.slice(0, 24) } : {}),
      ...(order.cardLast4 && /^\d{4}$/.test(order.cardLast4) ? { cardLast4: order.cardLast4 } : {}),
      ...(order.whatsappNotified !== undefined ? { whatsappNotified: Boolean(order.whatsappNotified) } : {}),
      itemsSummary: order.itemsSummary.slice(0, 1000),
      itemsCount: order.itemsCount,
      ...(order.basePriceTotal !== undefined ? { basePriceTotal: order.basePriceTotal } : {}),
      ...(order.designsTotal !== undefined ? { designsTotal: order.designsTotal } : {}),
      ...(order.namesTotal !== undefined ? { namesTotal: order.namesTotal } : {}),
      ...(order.customizationTotal !== undefined
        ? { customizationTotal: order.customizationTotal }
        : {}),
      ...(Array.isArray(order.customizations)
        ? { customizations: order.customizations.slice(0, 30) }
        : {}),
      ...(order.pricingBreakdownText
        ? { pricingBreakdownText: order.pricingBreakdownText.slice(0, 1400) }
        : {}),
      ...(order.serverVerified !== undefined
        ? { serverVerified: Boolean(order.serverVerified) }
        : {}),
      ...(order.verificationSignature
        ? { verificationSignature: order.verificationSignature.slice(0, 128) }
        : {}),
      ...(order.promoCode ? { promoCode: order.promoCode.slice(0, 24) } : {}),
      ...(order.discountAmount !== undefined
        ? { discountAmount: order.discountAmount }
        : {}),
      ...(order.currencyAtOrder === 'USD' || order.currencyAtOrder === 'IQD'
        ? { currencyAtOrder: order.currencyAtOrder }
        : {}),
      ...(typeof order.lockedUsdToIqdRate === 'number' &&
      order.lockedUsdToIqdRate >= 100 &&
      order.lockedUsdToIqdRate <= 100000
        ? { lockedUsdToIqdRate: order.lockedUsdToIqdRate }
        : {}),
      ...(typeof order.totalIqdAtOrder === 'number' &&
      order.totalIqdAtOrder >= 0 &&
      order.totalIqdAtOrder <= 500000000
        ? { totalIqdAtOrder: order.totalIqdAtOrder }
        : {}),
      ...(order.rateSource === 'live_api' ||
      order.rateSource === 'market_override' ||
      order.rateSource === 'manual_fallback'
        ? { rateSource: order.rateSource }
        : {}),
      totalAmount: order.totalAmount,
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Master order directory cloud sync skipped (saved locally):', error);
  }
}

export async function fetchAllOrdersForOwner(): Promise<OrderRecord[]> {
  const localOrders = readLocalAllOrders();
  if (!auth.currentUser) {
    return localOrders;
  }
  try {
    const q = query(collection(db, 'all_orders'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    const cloudOrders: OrderRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.status || 'confirmed');
      const status: OrderStatus =
        rawStatus === 'in_production' || rawStatus === 'shipped'
          ? rawStatus
          : 'confirmed';
      const paymentMethod: PaymentMethod =
        data.paymentMethod === 'credit_card' ? 'credit_card' : 'cash_whatsapp';
      return {
        id: d.id,
        orderNumber: String(data.orderNumber || ''),
        customerName: String(data.customerName || ''),
        customerEmail: String(data.customerEmail || ''),
        phone: String(data.phone || ''),
        phoneVerified: Boolean(data.phoneVerified),
        shippingAddress: String(data.shippingAddress || ''),
        city: String(data.city || ''),
        paymentMethod,
        cardBrand: data.cardBrand ? String(data.cardBrand) : undefined,
        cardLast4: data.cardLast4 ? String(data.cardLast4) : undefined,
        whatsappNotified: typeof data.whatsappNotified === 'boolean' ? data.whatsappNotified : undefined,
        itemsSummary: String(data.itemsSummary || ''),
        itemsCount: Number(data.itemsCount || 1),
        basePriceTotal: typeof data.basePriceTotal === 'number' ? data.basePriceTotal : undefined,
        designsTotal: typeof data.designsTotal === 'number' ? data.designsTotal : undefined,
        namesTotal: typeof data.namesTotal === 'number' ? data.namesTotal : undefined,
        customizationTotal:
          typeof data.customizationTotal === 'number' ? data.customizationTotal : undefined,
        customizations: Array.isArray(data.customizations)
          ? (data.customizations as OrderRecord['customizations'])
          : undefined,
        pricingBreakdownText: data.pricingBreakdownText
          ? String(data.pricingBreakdownText)
          : undefined,
        serverVerified: typeof data.serverVerified === 'boolean' ? data.serverVerified : undefined,
        verificationSignature: data.verificationSignature
          ? String(data.verificationSignature)
          : undefined,
        promoCode: data.promoCode ? String(data.promoCode) : undefined,
        discountAmount:
          typeof data.discountAmount === 'number' ? data.discountAmount : undefined,
        currencyAtOrder:
          data.currencyAtOrder === 'USD' || data.currencyAtOrder === 'IQD'
            ? data.currencyAtOrder
            : undefined,
        lockedUsdToIqdRate:
          typeof data.lockedUsdToIqdRate === 'number' ? data.lockedUsdToIqdRate : undefined,
        totalIqdAtOrder:
          typeof data.totalIqdAtOrder === 'number' ? data.totalIqdAtOrder : undefined,
        rateSource:
          data.rateSource === 'live_api' ||
          data.rateSource === 'market_override' ||
          data.rateSource === 'manual_fallback'
            ? data.rateSource
            : undefined,
        totalAmount: Number(data.totalAmount || 0),
        status,
        createdAt:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
    const seen = new Set(cloudOrders.map((o) => o.id));
    const merged = [...cloudOrders, ...localOrders.filter((o) => !seen.has(o.id))];
    return merged.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.warn('Owner all_orders fetch fallback:', error);
    return localOrders;
  }
}

export async function updateOrderStatusInOwnerDirectory(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  const localOrders = readLocalAllOrders().map((o) =>
    o.id === orderId ? { ...o, status } : o,
  );
  try {
    localStorage.setItem(LOCAL_ALL_ORDERS_KEY, JSON.stringify(localOrders));
  } catch {
    // ignore
  }

  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'all_orders', sanitizeId(orderId)), { status });
  } catch (error) {
    console.warn('Owner order status cloud update skipped:', error);
  }
}

export async function saveUserProfile(profile: {
  uid: string;
  email: string;
  displayName: string;
  gender: Gender;
  phone?: string;
  phoneVerified?: boolean;
}): Promise<void> {
  const path = `users/${profile.uid}`;
  const ref = doc(db, 'users', profile.uid);
  try {
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      displayName: profile.displayName.slice(0, 80),
      gender: profile.gender,
      email: profile.email.slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    if (profile.phone !== undefined) {
      payload.phone = profile.phone.slice(0, 40);
    }
    if (profile.phoneVerified !== undefined) {
      payload.phoneVerified = profile.phoneVerified;
    }

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid: profile.uid,
        email: profile.email.slice(0, 160),
        displayName: profile.displayName.slice(0, 80),
        gender: profile.gender,
        ...(profile.phone ? { phone: profile.phone.slice(0, 40) } : {}),
        ...(profile.phoneVerified !== undefined
          ? { phoneVerified: profile.phoneVerified }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await registerEmailInDirectory(profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<{
  displayName: string;
  gender: Gender;
  email: string;
  phone?: string;
  phoneVerified?: boolean;
} | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      displayName: String(data.displayName || 'Customer'),
      gender: data.gender === 'female' ? 'female' : 'male',
      email: String(data.email || ''),
      phone: data.phone ? String(data.phone) : undefined,
      phoneVerified: typeof data.phoneVerified === 'boolean' ? data.phoneVerified : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function recordInboxEmail(
  uid: string,
  msg: Omit<EmailMessage, 'createdAt'>,
): Promise<void> {
  const cleanId = sanitizeId(msg.id);
  const path = `users/${uid}/inbox/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'inbox', cleanId), {
      id: cleanId,
      uid,
      toEmail: msg.toEmail.slice(0, 160),
      subject: msg.subject.slice(0, 160),
      body: msg.body.slice(0, 2000),
      type: msg.type,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchInboxEmails(uid: string): Promise<EmailMessage[]> {
  const path = `users/${uid}/inbox`;
  try {
    const q = query(
      collection(db, 'users', uid, 'inbox'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        toEmail: String(data.toEmail || ''),
        subject: String(data.subject || ''),
        body: String(data.body || ''),
        type: data.type === 'order' ? 'order' : 'welcome',
        createdAt:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncCartItemToFirestore(
  uid: string,
  item: CartItem,
): Promise<void> {
  const cleanId = sanitizeId(item.id);
  const path = `users/${uid}/cart/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'cart', cleanId), {
      id: cleanId,
      uid,
      garment: item.config.garment,
      gender: item.config.gender ?? 'male',
      color: item.config.color,
      ...(item.config.fabricToneHex
        ? { fabricToneHex: item.config.fabricToneHex.slice(0, 16) }
        : {}),
      size: item.config.size,
      unitPrice: item.unitPrice,
      ...(item.basePrice !== undefined ? { basePrice: item.basePrice } : {}),
      ...(item.designsTotal !== undefined ? { designsTotal: item.designsTotal } : {}),
      ...(item.namesTotal !== undefined ? { namesTotal: item.namesTotal } : {}),
      ...(item.customizationTotal !== undefined
        ? { customizationTotal: item.customizationTotal }
        : {}),
      quantity: item.quantity,
      frontDesignName: item.frontDesignName.slice(0, 80),
      backDesignName: item.backDesignName.slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCartItemQtyInFirestore(
  uid: string,
  itemId: string,
  quantity: number,
  size: CartItem['config']['size'],
): Promise<void> {
  const cleanId = sanitizeId(itemId);
  const path = `users/${uid}/cart/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'cart', cleanId), {
      quantity,
      size,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCartItemFromFirestore(
  uid: string,
  itemId: string,
): Promise<void> {
  const cleanId = sanitizeId(itemId);
  const path = `users/${uid}/cart/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cart', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderInFirestore(
  uid: string,
  order: Omit<OrderRecord, 'createdAt'>,
): Promise<void> {
  const cleanId = sanitizeId(order.id);
  const path = `users/${uid}/orders/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'orders', cleanId), {
      id: cleanId,
      uid,
      orderNumber: order.orderNumber.slice(0, 32),
      customerName: order.customerName.slice(0, 80),
      customerEmail: order.customerEmail.slice(0, 160),
      phone: order.phone.slice(0, 40),
      phoneVerified: Boolean(order.phoneVerified),
      shippingAddress: order.shippingAddress.slice(0, 240),
      city: order.city.slice(0, 80),
      paymentMethod: order.paymentMethod,
      ...(order.cardBrand ? { cardBrand: order.cardBrand.slice(0, 24) } : {}),
      ...(order.cardLast4 && /^\d{4}$/.test(order.cardLast4) ? { cardLast4: order.cardLast4 } : {}),
      ...(order.whatsappNotified !== undefined ? { whatsappNotified: Boolean(order.whatsappNotified) } : {}),
      itemsSummary: order.itemsSummary.slice(0, 1000),
      itemsCount: order.itemsCount,
      ...(order.basePriceTotal !== undefined ? { basePriceTotal: order.basePriceTotal } : {}),
      ...(order.designsTotal !== undefined ? { designsTotal: order.designsTotal } : {}),
      ...(order.namesTotal !== undefined ? { namesTotal: order.namesTotal } : {}),
      ...(order.customizationTotal !== undefined
        ? { customizationTotal: order.customizationTotal }
        : {}),
      ...(Array.isArray(order.customizations)
        ? { customizations: order.customizations.slice(0, 30) }
        : {}),
      ...(order.pricingBreakdownText
        ? { pricingBreakdownText: order.pricingBreakdownText.slice(0, 1400) }
        : {}),
      ...(order.serverVerified !== undefined
        ? { serverVerified: Boolean(order.serverVerified) }
        : {}),
      ...(order.verificationSignature
        ? { verificationSignature: order.verificationSignature.slice(0, 128) }
        : {}),
      ...(order.promoCode ? { promoCode: order.promoCode.slice(0, 24) } : {}),
      ...(order.discountAmount !== undefined
        ? { discountAmount: order.discountAmount }
        : {}),
      ...(order.currencyAtOrder === 'USD' || order.currencyAtOrder === 'IQD'
        ? { currencyAtOrder: order.currencyAtOrder }
        : {}),
      ...(typeof order.lockedUsdToIqdRate === 'number' &&
      order.lockedUsdToIqdRate >= 100 &&
      order.lockedUsdToIqdRate <= 100000
        ? { lockedUsdToIqdRate: order.lockedUsdToIqdRate }
        : {}),
      ...(typeof order.totalIqdAtOrder === 'number' &&
      order.totalIqdAtOrder >= 0 &&
      order.totalIqdAtOrder <= 500000000
        ? { totalIqdAtOrder: order.totalIqdAtOrder }
        : {}),
      ...(order.rateSource === 'live_api' ||
      order.rateSource === 'market_override' ||
      order.rateSource === 'manual_fallback'
        ? { rateSource: order.rateSource }
        : {}),
      totalAmount: order.totalAmount,
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOrdersFromFirestore(uid: string): Promise<OrderRecord[]> {
  const path = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = String(data.status || 'confirmed');
      const status: OrderStatus =
        rawStatus === 'in_production' || rawStatus === 'shipped'
          ? rawStatus
          : 'confirmed';
      const paymentMethod: PaymentMethod =
        data.paymentMethod === 'credit_card' ? 'credit_card' : 'cash_whatsapp';
      return {
        id: d.id,
        orderNumber: String(data.orderNumber || ''),
        customerName: String(data.customerName || ''),
        customerEmail: String(data.customerEmail || ''),
        phone: String(data.phone || ''),
        phoneVerified: Boolean(data.phoneVerified),
        shippingAddress: String(data.shippingAddress || ''),
        city: String(data.city || ''),
        paymentMethod,
        cardBrand: data.cardBrand ? String(data.cardBrand) : undefined,
        cardLast4: data.cardLast4 ? String(data.cardLast4) : undefined,
        whatsappNotified: typeof data.whatsappNotified === 'boolean' ? data.whatsappNotified : undefined,
        itemsSummary: String(data.itemsSummary || ''),
        itemsCount: Number(data.itemsCount || 1),
        basePriceTotal: typeof data.basePriceTotal === 'number' ? data.basePriceTotal : undefined,
        designsTotal: typeof data.designsTotal === 'number' ? data.designsTotal : undefined,
        namesTotal: typeof data.namesTotal === 'number' ? data.namesTotal : undefined,
        customizationTotal:
          typeof data.customizationTotal === 'number' ? data.customizationTotal : undefined,
        customizations: Array.isArray(data.customizations)
          ? (data.customizations as OrderRecord['customizations'])
          : undefined,
        pricingBreakdownText: data.pricingBreakdownText
          ? String(data.pricingBreakdownText)
          : undefined,
        serverVerified: typeof data.serverVerified === 'boolean' ? data.serverVerified : undefined,
        verificationSignature: data.verificationSignature
          ? String(data.verificationSignature)
          : undefined,
        promoCode: data.promoCode ? String(data.promoCode) : undefined,
        discountAmount:
          typeof data.discountAmount === 'number' ? data.discountAmount : undefined,
        currencyAtOrder:
          data.currencyAtOrder === 'USD' || data.currencyAtOrder === 'IQD'
            ? data.currencyAtOrder
            : undefined,
        lockedUsdToIqdRate:
          typeof data.lockedUsdToIqdRate === 'number' ? data.lockedUsdToIqdRate : undefined,
        totalIqdAtOrder:
          typeof data.totalIqdAtOrder === 'number' ? data.totalIqdAtOrder : undefined,
        rateSource:
          data.rateSource === 'live_api' ||
          data.rateSource === 'market_override' ||
          data.rateSource === 'manual_fallback'
            ? data.rateSource
            : undefined,
        totalAmount: Number(data.totalAmount || 0),
        status,
        createdAt:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerWithEmailPassword(params: {
  email: string;
  password: string;
  displayName: string;
  gender: Gender;
  phone?: string;
  phoneVerified?: boolean;
}): Promise<{ account: UserAccount; verificationSent: boolean }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, params.password);
  await updateProfile(cred.user, { displayName: params.displayName });

  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  await saveUserProfile({
    uid: cred.user.uid,
    email: normalizedEmail,
    displayName: params.displayName,
    gender: params.gender,
    phone: params.phone,
    phoneVerified: params.phoneVerified,
  });

  await recordInboxEmail(cred.user.uid, {
    id: `welcome_${Date.now()}`,
    toEmail: normalizedEmail,
    subject: 'Welcome to Ascent Shop — Account Confirmed',
    body: `Hello ${params.displayName},\n\nWelcome to Ascent Shop! Your custom apparel profile (${params.gender.toUpperCase()} fit) is active.\n\n${
      verificationSent
        ? `We also sent a verification email to ${normalizedEmail}. Please check your inbox or spam folder.`
        : 'Your account is ready to customize garments, upload your own artwork, and pay cash on delivery.'
    }\n\n— Ascent Shop Atelier`,
    type: 'welcome',
  });

  return {
    account: {
      uid: cred.user.uid,
      email: normalizedEmail,
      displayName: params.displayName,
      gender: params.gender,
      phone: params.phone,
      phoneVerified: params.phoneVerified,
      emailVerified: cred.user.emailVerified,
    },
    verificationSent,
  };
}

export async function loginWithEmailPassword(
  email: string,
  password: string,
): Promise<UserAccount> {
  const normalizedEmail = email.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
  let profile: Awaited<ReturnType<typeof fetchUserProfile>> = null;
  try {
    profile = await fetchUserProfile(cred.user.uid);
  } catch (err) {
    console.warn('Profile read after email sign-in skipped (continuing with Firebase session):', err);
  }
  await cred.user.getIdToken(true).catch(() => {});
  return {
    uid: cred.user.uid,
    email: cred.user.email || normalizedEmail,
    displayName: profile?.displayName || cred.user.displayName || 'Customer',
    gender: profile?.gender || 'male',
    phone: profile?.phone,
    phoneVerified: profile?.phoneVerified,
    emailVerified: cred.user.emailVerified,
    isLocalFallback: false,
  };
}

export async function loginWithGoogle(
  preferredGender: Gender,
  opts?: { loginHint?: string },
): Promise<UserAccount> {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  const customParams: Record<string, string> = { prompt: 'select_account' };
  const hint = opts?.loginHint?.trim().toLowerCase();
  if (hint && isValidEmailFormat(hint)) {
    customParams.login_hint = hint;
  }
  provider.setCustomParameters(customParams);

  const cred = await signInWithPopup(auth, provider);
  await cred.user.getIdToken(true).catch(() => {});

  const email = (cred.user.email || '').trim().toLowerCase();
  let existing: Awaited<ReturnType<typeof fetchUserProfile>> = null;
  try {
    existing = await fetchUserProfile(cred.user.uid);
  } catch (err) {
    console.warn('Profile read after Google sign-in skipped (continuing with verified Google session):', err);
  }

  const gender = existing?.gender ?? preferredGender;
  const displayName = existing?.displayName || cred.user.displayName || email.split('@')[0] || 'Ascent Member';

  // Firestore profile & welcome inbox sync must never block a verified Google Sign-In
  if (!existing) {
    try {
      await saveUserProfile({
        uid: cred.user.uid,
        email,
        displayName,
        gender,
      });
    } catch (err) {
      console.warn('Profile creation after Google sign-in skipped:', err);
    }
    try {
      await recordInboxEmail(cred.user.uid, {
        id: `welcome_${Date.now()}`,
        toEmail: email,
        subject: 'Welcome to Ascent Shop — Account Confirmed',
        body: `Hello ${displayName},\n\nWelcome to Ascent Shop! Your profile (${gender.toUpperCase()} fit) is ready.\nYou can customize Black & White apparel with our 40 lookbook prints or upload your own named design and pay cash on delivery.\n\n— Ascent Shop Atelier`,
        type: 'welcome',
      });
    } catch (err) {
      console.warn('Welcome inbox write after Google sign-in skipped:', err);
    }
  } else {
    try {
      await registerEmailInDirectory({ uid: cred.user.uid, email, displayName });
    } catch (err) {
      console.warn('Email directory update after Google sign-in skipped:', err);
    }
  }

  const hasVerifiedGoogle =
    cred.user.emailVerified ||
    cred.user.providerData.some((p) => p.providerId === 'google.com' && Boolean(p.email));

  return {
    uid: cred.user.uid,
    email,
    displayName,
    gender,
    phone: existing?.phone,
    phoneVerified: existing?.phoneVerified,
    emailVerified: hasVerifiedGoogle,
    isLocalFallback: false,
  };
}

export async function saveLookToFirestore(
  uid: string,
  look: SavedLookRecord,
): Promise<void> {
  const cleanId = sanitizeId(look.id);
  const path = `users/${uid}/looks/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'looks', cleanId), {
      id: cleanId,
      uid,
      name: look.name.slice(0, 60),
      garment: look.garment,
      color: look.color,
      ...(look.fabricToneHex ? { fabricToneHex: look.fabricToneHex.slice(0, 16) } : {}),
      size: look.size,
      layerCount: look.layers.length,
      layersJson: JSON.stringify(look.layers).slice(0, 16000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLooksFromFirestore(
  uid: string,
): Promise<SavedLookRecord[]> {
  const path = `users/${uid}/looks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'looks'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      let parsedLayers: SavedLookRecord['layers'] = [];
      try {
        if (typeof data.layersJson === 'string') {
          parsedLayers = JSON.parse(data.layersJson) as SavedLookRecord['layers'];
        }
      } catch {
        parsedLayers = [];
      }
      return {
        id: d.id,
        name: String(data.name || 'Saved Look'),
        garment: String(data.garment || 'tshirt') as SavedLookRecord['garment'],
        color: data.color === 'white' ? 'white' : 'black',
        fabricToneHex: data.fabricToneHex ? String(data.fabricToneHex) : undefined,
        size: String(data.size || 'M') as SavedLookRecord['size'],
        layers: Array.isArray(parsedLayers) ? parsedLayers : [],
        thumbnailDataUrl: '',
        ownerUid: uid,
        createdAt:
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now(),
      };
    });
  } catch (error) {
    console.warn('Firestore saved looks fetch skipped:', path, error);
    return [];
  }
}

export async function deleteLookFromFirestore(
  uid: string,
  lookId: string,
): Promise<void> {
  const cleanId = sanitizeId(lookId);
  const path = `users/${uid}/looks/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'looks', cleanId));
  } catch (error) {
    console.warn('Firestore look delete skipped:', path, error);
  }
}

export async function fetchUserDesignsFromFirestore(
  uid: string,
): Promise<UserDesignMetadata[]> {
  const cleanUid = sanitizeId(uid);
  const path = `users/${cleanUid}/designs`;
  try {
    const q = query(
      collection(db, 'users', cleanUid, 'designs'),
      where('uid', '==', cleanUid),
      limit(MAX_USER_DESIGNS_PER_ACCOUNT),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ext = data.ext === 'jpg' || data.ext === 'webp' || data.ext === 'gif' ? data.ext : 'png';
        const mimeType =
          ext === 'jpg'
            ? 'image/jpeg'
            : ext === 'webp'
              ? 'image/webp'
              : ext === 'gif'
                ? 'image/gif'
                : 'image/png';
        const createdMs =
          data.createdAt && typeof data.createdAt.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Date.now();
        const updatedMs =
          data.updatedAt && typeof data.updatedAt.toMillis === 'function'
            ? data.updatedAt.toMillis()
            : createdMs;
        return {
          id: String(data.id || d.id),
          uid: cleanUid,
          name: sanitizeDesignName(String(data.name || 'My Custom Design')),
          originalFileName: sanitizeOriginalFileName(
            String(data.originalFileName || `design.${ext}`),
            ext,
          ),
          mimeType,
          ext,
          fileSizeBytes: Math.max(1, Math.round(Number(data.fileSizeBytes) || 1)),
          width: Math.max(1, Math.round(Number(data.width) || 512)),
          height: Math.max(1, Math.round(Number(data.height) || 512)),
          storageKey: String(data.storageKey || buildStorageKey(d.id, ext)),
          hasThumb: Boolean(data.hasThumb),
          removeBg: data.removeBg !== false,
          bgMode: normalizeBgMode(data.bgMode),
          bgTolerance: clampBgTolerance(data.bgTolerance, 42),
          createdAt: createdMs,
          updatedAt: updatedMs,
        } satisfies UserDesignMetadata;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserDesignInFirestore(
  uid: string,
  design: Omit<UserDesignMetadata, 'createdAt' | 'updatedAt'>,
  profileFallback?: { email?: string; displayName?: string; gender?: Gender },
): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const cleanId = sanitizeId(design.id);
  const path = `users/${cleanUid}/designs/${cleanId}`;
  try {
    // Rules require parent user profile document to exist on create.
    const userRef = doc(db, 'users', cleanUid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const fbEmail =
        (profileFallback?.email || auth.currentUser?.email || `${cleanUid}@ascent.local`)
          .trim()
          .toLowerCase();
      const fbName =
        (profileFallback?.displayName || auth.currentUser?.displayName || fbEmail.split('@')[0] || 'Customer')
          .trim()
          .slice(0, 80);
      await saveUserProfile({
        uid: cleanUid,
        email: fbEmail,
        displayName: fbName,
        gender: profileFallback?.gender ?? 'male',
      });
    }

    await setDoc(doc(db, 'users', cleanUid, 'designs', cleanId), {
      id: cleanId,
      uid: cleanUid,
      name: sanitizeDesignName(design.name),
      originalFileName: sanitizeOriginalFileName(design.originalFileName, design.ext),
      mimeType: design.mimeType,
      ext: design.ext,
      fileSizeBytes: Math.max(1, Math.min(10_485_760, Math.round(design.fileSizeBytes))),
      width: Math.max(1, Math.min(20_000, Math.round(design.width))),
      height: Math.max(1, Math.min(20_000, Math.round(design.height))),
      storageKey: design.storageKey,
      hasThumb: Boolean(design.hasThumb),
      removeBg: Boolean(design.removeBg),
      bgMode: normalizeBgMode(design.bgMode),
      bgTolerance: clampBgTolerance(design.bgTolerance, 42),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserDesignInFirestore(
  uid: string,
  designId: string,
  patch: Partial<Pick<UserDesignMetadata, 'name' | 'removeBg' | 'bgMode' | 'bgTolerance'>>,
): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const cleanId = sanitizeId(designId);
  const path = `users/${cleanUid}/designs/${cleanId}`;
  try {
    const allowedPatch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.name !== undefined) {
      allowedPatch.name = sanitizeDesignName(patch.name);
    }
    if (patch.removeBg !== undefined) {
      allowedPatch.removeBg = Boolean(patch.removeBg);
    }
    if (patch.bgMode !== undefined) {
      allowedPatch.bgMode = normalizeBgMode(patch.bgMode);
    }
    if (patch.bgTolerance !== undefined) {
      allowedPatch.bgTolerance = clampBgTolerance(patch.bgTolerance, 42);
    }
    await updateDoc(doc(db, 'users', cleanUid, 'designs', cleanId), allowedPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserDesignFromFirestore(
  uid: string,
  designId: string,
): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const cleanId = sanitizeId(designId);
  const path = `users/${cleanUid}/designs/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'designs', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

/**
 * The signed-in user's token for our own server. A token issued before the user clicked the
 * verification link still says "unverified" for up to an hour, so replace it once they have.
 */
export async function getCurrentIdToken(forceRefresh = false): Promise<string | undefined> {
  const user = auth.currentUser;
  if (!user) return undefined;
  const { token, claims } = await user.getIdTokenResult(forceRefresh);
  return user.emailVerified && !claims.email_verified ? user.getIdToken(true) : token;
}
