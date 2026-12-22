import type { OrderLineInput, ShippingMethod } from './orderPricing';
import type { CountryCode } from '../types/marketplace';
import { getCurrentIdToken } from './firebase';
import type {
  CartItem,
  GarmentColor,
  GarmentSize,
  GarmentType,
  OrderRecord,
  OrderStatus,
  OwnerMessage,
  SavedLookRecord,
  StudioConfig,
} from '../types/studio';
import type { PromoValidationResult } from './pricing';

async function getAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  try {
    const token = await getCurrentIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Proceed without token when signed in locally or unauthenticated
  }
  return headers;
}

export async function validatePromoCodeApi(
  code: string,
  subtotal: number,
): Promise<PromoValidationResult> {
  const res = await fetch('/api/promo/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, subtotal }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<PromoValidationResult> & {
    error?: string;
  };
  if (!res.ok) {
    return {
      valid: false,
      code: code.trim().toUpperCase(),
      discountRate: 0,
      discountAmount: 0,
      message: data.error || data.message || 'Unable to validate promo code.',
    };
  }
  return {
    valid: Boolean(data.valid),
    code: data.code ?? code.trim().toUpperCase(),
    discountRate: data.discountRate ?? 0,
    discountAmount: data.discountAmount ?? 0,
    label: data.label,
    message: data.message,
  };
}

/** Saves the order on the server, which prices it. Throws if it was not saved. */
export async function persistOrderToBackend(
  order: OrderRecord,
  checkout: { cartItems: OrderLineInput[]; country: CountryCode; shippingMethod: ShippingMethod },
): Promise<OrderRecord> {
  const failed = 'Your order was not placed. Check your connection and try again.';
  let res: Response;
  try {
    res = await fetch('/api/orders', {
      method: 'POST',
      headers: await getAuthHeaders(true),
      body: JSON.stringify({ ...order, ...checkout }),
    });
  } catch {
    throw new Error(failed);
  }
  const payload = (await res.json().catch(() => null)) as { order?: OrderRecord; error?: string } | null;
  if (!res.ok || !payload?.order) throw new Error(payload?.error || failed);
  return payload.order;
}

export async function fetchOrdersFromBackend(params: {
  email?: string;
  owner?: boolean;
}): Promise<OrderRecord[] | null> {
  try {
    const headers = await getAuthHeaders(false);
    if (!headers.Authorization) return null;
    const qs = new URLSearchParams();
    if (params.owner) qs.set('owner', '1');
    else if (params.email) qs.set('email', params.email);
    const res = await fetch(`/api/orders?${qs.toString()}`, { headers });
    if (!res.ok) return null;
    const payload = (await res.json()) as { orders?: OrderRecord[] };
    return Array.isArray(payload.orders) ? payload.orders : null;
  } catch {
    return null;
  }
}

export async function updateOrderStatusOnBackend(
  orderId: string,
  status: OrderStatus,
): Promise<boolean> {
  try {
    const headers = await getAuthHeaders(true);
    if (!headers.Authorization) return false;
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function trackOrderByNumberApi(
  orderNumber: string,
): Promise<OrderRecord | null> {
  const cleaned = orderNumber.trim().toUpperCase();
  if (!cleaned) return null;
  const res = await fetch(`/api/orders/track/${encodeURIComponent(cleaned)}`);
  if (!res.ok) return null;
  const payload = (await res.json().catch(() => null)) as { order?: OrderRecord } | null;
  return payload?.order ?? null;
}

export async function fetchSavedLooksApi(email?: string): Promise<SavedLookRecord[]> {
  try {
    const qs = email ? `?email=${encodeURIComponent(email)}` : '';
    const res = await fetch(`/api/looks${qs}`);
    if (!res.ok) return [];
    const payload = (await res.json()) as { looks?: SavedLookRecord[] };
    return Array.isArray(payload.looks) ? payload.looks : [];
  } catch {
    return [];
  }
}

export async function saveLookToBackendApi(input: {
  name: string;
  config: StudioConfig;
  thumbnailDataUrl: string;
  ownerUid?: string;
  ownerEmail?: string;
}): Promise<SavedLookRecord> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/looks', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: input.name,
      garment: input.config.garment satisfies GarmentType,
      color: input.config.color satisfies GarmentColor,
      fabricToneHex: input.config.fabricToneHex,
      size: input.config.size satisfies GarmentSize,
      layers: input.config.layers,
      thumbnailDataUrl: input.thumbnailDataUrl,
      ownerUid: input.ownerUid,
      ownerEmail: input.ownerEmail,
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    look?: SavedLookRecord;
    error?: string;
  };
  if (!res.ok || !payload.look) {
    throw new Error(payload.error || 'Failed to save look to studio locker.');
  }
  return payload.look;
}

export async function deleteSavedLookApi(lookId: string): Promise<boolean> {
  try {
    const headers = await getAuthHeaders(false);
    const res = await fetch(`/api/looks/${encodeURIComponent(lookId)}`, {
      method: 'DELETE',
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function submitOwnerMessageApi(msg: {
  senderEmail: string;
  senderName: string;
  senderUid?: string;
  message: string;
}): Promise<OwnerMessage | null> {
  try {
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify(msg),
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { message?: OwnerMessage };
    return payload.message ?? null;
  } catch {
    return null;
  }
}

export async function fetchOwnerMessagesApi(): Promise<OwnerMessage[] | null> {
  try {
    const headers = await getAuthHeaders(false);
    if (!headers.Authorization) return null;
    const res = await fetch('/api/messages', { headers });
    if (!res.ok) return null;
    const payload = (await res.json()) as { messages?: OwnerMessage[] };
    return Array.isArray(payload.messages) ? payload.messages : null;
  } catch {
    return null;
  }
}
