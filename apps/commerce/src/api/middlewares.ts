import { authenticate, defineMiddlewares } from '@medusajs/framework/http';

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
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/addresses*',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/orders*',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/ascent/designs*',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
      ],
    },
    {
      matcher: '/store/ascent/carts*',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
      ],
    },
    {
      matcher: '/admin/ascent*',
      middlewares: [authenticate('user', ['session', 'bearer', 'api-key'])],
    },
  ],
});
