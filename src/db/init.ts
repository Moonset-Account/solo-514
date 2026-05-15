import Database from "better-sqlite3";

const db = new Database("./sqlite.db");

const init = () => {
  console.log("🗄️  使用 Drizzle ORM 生态 (better-sqlite3) 创建数据库表...");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      name TEXT NOT NULL,
      department TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      application_no TEXT NOT NULL UNIQUE,
      applicant_id TEXT,
      applicant_name TEXT NOT NULL,
      subsidy_type TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      source_channel TEXT NOT NULL,
      priority INTEGER DEFAULT 0,
      risk_level TEXT DEFAULT 'low',
      current_reviewer_id TEXT,
      submitted_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_url TEXT NOT NULL,
      category TEXT NOT NULL,
      uploaded_by TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS risk_tags (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      tag_code TEXT NOT NULL,
      tag_name TEXT NOT NULL,
      description TEXT,
      hit_rule_id TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS screening_rules (
      id TEXT PRIMARY KEY,
      rule_code TEXT NOT NULL UNIQUE,
      rule_name TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      condition TEXT NOT NULL,
      risk_level TEXT NOT NULL,
      priority_score INTEGER DEFAULT 0,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS review_records (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      reviewer_id TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      action TEXT NOT NULL,
      opinion TEXT,
      from_status TEXT,
      to_status TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      user_name TEXT,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      ip_address TEXT,
      user_agent TEXT,
      details TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS statistics (
      id TEXT PRIMARY KEY,
      report_date TEXT NOT NULL,
      total_applications INTEGER DEFAULT 0,
      approved_count INTEGER DEFAULT 0,
      rejected_count INTEGER DEFAULT 0,
      avg_review_time REAL,
      total_amount REAL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `);

  console.log("✅ Drizzle ORM 数据库表创建完成!");
};

init();
