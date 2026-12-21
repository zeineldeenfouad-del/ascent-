import { loadEnv, defineConfig } from '@medusajs/framework/utils';

loadEnv(process.env.NODE_ENV || 'development', process.cwd());

const isProduction = process.env.NODE_ENV === 'production';
const localSecret = 'ascent-local-development-secret-change-before-deploy';

function requiredSecret(name: 'JWT_SECRET' | 'COOKIE_SECRET') {
  const value = process.env[name];
  if (value) return value;
  if (isProduction) {
    throw new Error(`${name} must be configured in production.`);
  }
  return localSecret;
}

const rawDatabaseUrl = process.env.DATABASE_URL;
const isLocalDb =
  !rawDatabaseUrl ||
  rawDatabaseUrl.includes('localhost') ||
  rawDatabaseUrl.includes('127.0.0.1');
const normalizedDatabaseUrl = (() => {
  if (!rawDatabaseUrl || isLocalDb) return rawDatabaseUrl;
  try {
    const u = new URL(rawDatabaseUrl);
    u.searchParams.delete('sslmode');
    return u.toString();
  } catch {
    return rawDatabaseUrl;
  }
})();

export default defineConfig({
  projectConfig: {
    databaseUrl: normalizedDatabaseUrl,
    databaseDriverOptions: isLocalDb
      ? undefined
      : {
          connection: {
            ssl: { rejectUnauthorized: false },
          },
        },
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS ?? 'http://localhost:3001',
      adminCors: process.env.ADMIN_CORS ?? 'http://localhost:9000',
      authCors: process.env.AUTH_CORS ?? 'http://localhost:3001,http://localhost:9000',
      jwtSecret: requiredSecret('JWT_SECRET'),
      cookieSecret: requiredSecret('COOKIE_SECRET'),
    },
  },
  modules: process.env.REDIS_URL
    ? [
        {
          resolve: '@medusajs/medusa/caching',
          options: {
            providers: [
              {
                resolve: '@medusajs/caching-redis',
                id: 'caching-redis',
                is_default: true,
                options: { redisUrl: process.env.REDIS_URL },
              },
            ],
          },
        },
        {
          resolve: '@medusajs/medusa/event-bus-redis',
          options: {
            redisUrl: process.env.REDIS_URL,
            jobOptions: {
              removeOnComplete: { age: 3600, count: 1000 },
              removeOnFail: { age: 3600, count: 1000 },
            },
          },
        },
        {
          resolve: '@medusajs/medusa/workflow-engine-redis',
          options: {
            redis: { redisUrl: process.env.REDIS_URL },
          },
        },
        {
          resolve: '@medusajs/medusa/locking',
          options: {
            providers: [
              {
                resolve: '@medusajs/medusa/locking-redis',
                id: 'locking-redis',
                is_default: true,
                options: { redisUrl: process.env.REDIS_URL },
              },
            ],
          },
        },
      ]
    : [],
});
