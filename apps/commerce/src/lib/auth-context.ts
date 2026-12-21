import crypto from 'node:crypto';
import type { MedusaRequest } from '@medusajs/framework/http';

export interface StoreActorContext {
  customerId: string | null;
  guestToken: string | null;
}

const GUEST_TOKEN_REGEX = /^[a-zA-Z0-9_-]{16,128}$/;

export function isValidUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

export function sanitizeGuestToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return GUEST_TOKEN_REGEX.test(trimmed) ? trimmed : null;
}

export function extractStoreActor(req: MedusaRequest): StoreActorContext {
  const authCtx = (req as MedusaRequest & {
    auth_context?: { actor_id?: string; actor_type?: string };
  }).auth_context;

  const customerId =
    authCtx?.actor_type === 'customer' && typeof authCtx.actor_id === 'string' && authCtx.actor_id
      ? authCtx.actor_id
      : null;

  const headerToken = req.headers['x-ascent-guest-token'];
  const rawToken = Array.isArray(headerToken) ? headerToken[0] : headerToken;
  const guestToken = sanitizeGuestToken(rawToken);

  return { customerId, guestToken };
}

export function safeTokenEquals(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function canAccessOwnedRecord(
  actor: StoreActorContext,
  owner: { customer_id: string | null; guest_token: string | null },
): boolean {
  if (actor.customerId && owner.customer_id && actor.customerId === owner.customer_id) {
    return true;
  }
  if (!owner.customer_id && actor.guestToken && safeTokenEquals(actor.guestToken, owner.guest_token)) {
    return true;
  }
  return false;
}
