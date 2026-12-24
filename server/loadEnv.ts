import fs from 'node:fs';

// Load local .env into process.env without overriding existing env vars (replaces dotenv/config).
if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Ignore malformed optional .env files so startup behaves like dotenv/config.
  }
}
