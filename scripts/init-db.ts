import { createClient } from '@libsql/client';
import fs from 'fs';

const client = createClient({ url: 'file:renewal.db' });

async function initDatabase() {
  try {
    const sql = fs.readFileSync('./drizzle/0000_handy_jack_flag.sql', 'utf8');
    const statements = sql.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean);

    for (const stmt of statements) {
      await client.execute(stmt);
    }

    console.log('✅ Database tables created');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to create tables:', error);
    process.exit(1);
  }
}

initDatabase();
