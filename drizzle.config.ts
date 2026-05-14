import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'turso',
  dbCredentials: {
    url: 'file:renewal.db',
  },
  verbose: true,
  strict: true,
} satisfies Config;
