import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as fs from 'fs';
import * as schema from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../../data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DATABASE_URL || path.join(dataDir, 'medical-device.db');
const client = createClient({ url: `file:${dbPath}` });

export const db = drizzle(client, { schema });
export { schema };
