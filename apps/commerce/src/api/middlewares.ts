import { authenticate, defineMiddlewares, type MedusaRequestHandler } from '@medusajs/framework/http';

// Medusa types `authenticate` as a plain Express handler, which its own route config rejects.
const requireAuth = (...args: Parameters<typeof authenticate>) =>
  authenticate(...args) as unknown as MedusaRequestHandler;

/**
 * Medusa v2 route-level authentication guards for Phase 3 Ascent endpoints (P3-01, P3-05).
 * - Authenticated customer endpoints enforce valid Medusa customer JWT/session.
 * - Guest-capable design & cart endpoints attach `auth_context` when present and fall back to
 *   explicit `x-ascent-guest-token` ownership checks inside each handler.
 * - Admin inventory & ops endpoints require an authenticated Medusa admin user.
 */
export default defineMiddlewares({
  routes: [
    {
      matcher: '/store/ascent/me',
      middlewares: [requireAuth('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/addresses*',
      middlewares: [requireAuth('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/orders*',
      middlewares: [requireAuth('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/designs*',
      middlewares: [
        requireAuth('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
      ],
    },
    {
      matcher: '/store/ascent/carts*',
      middlewares: [
        requireAuth('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
      ],
    },
    {
      matcher: '/admin/ascent*',
      middlewares: [requireAuth('user', ['session', 'bearer', 'api-key'])],
    },
  ],
});
