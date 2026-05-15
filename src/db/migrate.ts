import { db } from './index';
import { sql } from 'drizzle-orm';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../../data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

async function createTables() {
  console.log('开始创建数据库表...');

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('APPLICANT', 'REVIEWER', 'ADMIN', 'AUDITOR')),
      permissions TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      application_no TEXT UNIQUE NOT NULL,
      device_name TEXT NOT NULL,
      device_type TEXT NOT NULL,
      applicant TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT', 'SUBMITTED', 'SCREENING', 'PENDING_REVIEW', 'UNDER_REVIEW', 'REJECTED', 'APPROVED', 'RE_SUBMITTED')),
      priority INTEGER DEFAULT 0,
      risk_level TEXT DEFAULT 'MEDIUM' CHECK(risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      submitted_at INTEGER,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      updated_at INTEGER DEFAULT (strftime('%s', 'now')),
      created_by TEXT NOT NULL,
      assigned_to TEXT,
      idempotency_key TEXT UNIQUE
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id),
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_url TEXT NOT NULL,
      category TEXT NOT NULL,
      uploaded_at INTEGER DEFAULT (strftime('%s', 'now')),
      uploaded_by TEXT NOT NULL
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS screening_rules (
      id TEXT PRIMARY KEY,
      rule_name TEXT UNIQUE NOT NULL,
      rule_description TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      condition TEXT NOT NULL,
      action TEXT NOT NULL,
      priority INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1 CHECK(is_active IN (0, 1)),
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS risk_tags (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id),
      tag_name TEXT NOT NULL,
      tag_category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      rule_id TEXT NOT NULL,
      matched_field TEXT,
      matched_value TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS review_comments (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id),
      reviewer_id TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      comment_type TEXT NOT NULL CHECK(comment_type IN ('REQUEST_INFO', 'REJECTION', 'APPROVAL', 'NOTE', 'CORRECTION')),
      content TEXT NOT NULL,
      status TEXT DEFAULT 'OPEN' CHECK(status IN ('OPEN', 'ADDRESSED', 'CLOSED')),
      parent_id TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      addressed_at INTEGER
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS status_history (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id),
      from_status TEXT,
      to_status TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      changed_at INTEGER DEFAULT (strftime('%s', 'now')),
      reason TEXT
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  await db.run(sql`
    CREATE TABLE IF NOT EXISTS queue_items (
      id TEXT PRIMARY KEY,
      application_id TEXT UNIQUE NOT NULL REFERENCES applications(id),
      queue_name TEXT NOT NULL,
      status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'CLAIMED', 'PROCESSING', 'COMPLETED')),
      claimed_by TEXT,
      claimed_at INTEGER,
      completed_at INTEGER,
      priority INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    )
  `);

  console.log('✅ 数据库表创建完成！');
}

createTables().catch((error) => {
  console.error('❌ 创建数据库表失败:', error);
  process.exit(1);
});
