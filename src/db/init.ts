import Database from 'better-sqlite3';

const dbPath = process.env.DB_PATH || './elderly_care.db';

const tables = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS elders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    gender TEXT NOT NULL,
    birth_date INTEGER,
    id_card TEXT UNIQUE,
    room_number TEXT,
    bed_number TEXT,
    health_status TEXT,
    emergency_contact TEXT,
    emergency_phone TEXT,
    status TEXT DEFAULT 'active',
    notes TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS family_members (
    id TEXT PRIMARY KEY,
    elder_id TEXT NOT NULL,
    name TEXT NOT NULL,
    relation TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    is_primary_contact INTEGER DEFAULT 0,
    notification_preference TEXT DEFAULT 'sms',
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (elder_id) REFERENCES elders(id)
  )`,
  `CREATE TABLE IF NOT EXISTS visit_appointments (
    id TEXT PRIMARY KEY,
    elder_id TEXT NOT NULL,
    family_member_id TEXT NOT NULL,
    planned_date INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    visitor_count INTEGER DEFAULT 1,
    visit_type TEXT DEFAULT 'in_person',
    status TEXT DEFAULT 'pending',
    check_in_time INTEGER,
    check_out_time INTEGER,
    notes TEXT,
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (elder_id) REFERENCES elders(id),
    FOREIGN KEY (family_member_id) REFERENCES family_members(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS appointment_elder_idx ON visit_appointments(elder_id)`,
  `CREATE INDEX IF NOT EXISTS appointment_date_idx ON visit_appointments(planned_date)`,
  `CREATE TABLE IF NOT EXISTS time_windows (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    day_of_week INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    max_visitors INTEGER DEFAULT 10,
    is_active INTEGER DEFAULT 1,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS follow_up_plans (
    id TEXT PRIMARY KEY,
    elder_id TEXT NOT NULL,
    template_id TEXT,
    plan_type TEXT NOT NULL,
    frequency TEXT NOT NULL,
    start_date INTEGER NOT NULL,
    end_date INTEGER,
    next_run_time INTEGER NOT NULL,
    status TEXT DEFAULT 'active',
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (elder_id) REFERENCES elders(id),
    FOREIGN KEY (template_id) REFERENCES notification_templates(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS notification_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    channel TEXT NOT NULL,
    version INTEGER DEFAULT 1,
    subject TEXT,
    content TEXT NOT NULL,
    variables TEXT,
    is_active INTEGER DEFAULT 1,
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS template_type_idx ON notification_templates(type)`,
  `CREATE TABLE IF NOT EXISTS notification_logs (
    id TEXT PRIMARY KEY,
    idempotency_key TEXT UNIQUE,
    template_id TEXT,
    appointment_id TEXT,
    elder_id TEXT,
    family_member_id TEXT,
    channel TEXT NOT NULL,
    recipient TEXT NOT NULL,
    subject TEXT,
    content TEXT NOT NULL,
    rendered_content TEXT,
    status TEXT DEFAULT 'pending',
    scheduled_at INTEGER,
    sent_at INTEGER,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    error_message TEXT,
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (template_id) REFERENCES notification_templates(id),
    FOREIGN KEY (appointment_id) REFERENCES visit_appointments(id),
    FOREIGN KEY (elder_id) REFERENCES elders(id),
    FOREIGN KEY (family_member_id) REFERENCES family_members(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idempotency_idx ON notification_logs(idempotency_key)`,
  `CREATE INDEX IF NOT EXISTS notification_status_idx ON notification_logs(status)`,
  `CREATE TABLE IF NOT EXISTS delivery_receipts (
    id TEXT PRIMARY KEY,
    notification_id TEXT NOT NULL,
    status TEXT NOT NULL,
    provider_response TEXT,
    received_at INTEGER DEFAULT (strftime('%s', 'now')),
    metadata TEXT,
    FOREIGN KEY (notification_id) REFERENCES notification_logs(id)
  )`,
  `CREATE TABLE IF NOT EXISTS retry_queue (
    id TEXT PRIMARY KEY,
    notification_id TEXT NOT NULL,
    scheduled_at INTEGER NOT NULL,
    retry_number INTEGER DEFAULT 1,
    status TEXT DEFAULT 'pending',
    processed_at INTEGER,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (notification_id) REFERENCES notification_logs(id)
  )`,
  `CREATE TABLE IF NOT EXISTS silence_rules (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    family_member_id TEXT,
    elder_id TEXT,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    days_of_week TEXT,
    is_active INTEGER DEFAULT 1,
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (family_member_id) REFERENCES family_members(id),
    FOREIGN KEY (elder_id) REFERENCES elders(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    user_id TEXT,
    ip_address TEXT,
    old_value TEXT,
    new_value TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS audit_user_idx ON audit_logs(user_id)`,
  `CREATE INDEX IF NOT EXISTS audit_action_idx ON audit_logs(action)`,
  `CREATE TABLE IF NOT EXISTS frequency_policies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    channel TEXT NOT NULL,
    max_per_hour INTEGER,
    max_per_day INTEGER DEFAULT 10,
    max_per_week INTEGER,
    is_active INTEGER DEFAULT 1,
    created_by TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
];

function initDb() {
  console.log('Initializing database...');
  
  const db = new Database(dbPath);
  
  for (const tableSql of tables) {
    db.exec(tableSql);
  }
  
  db.close();
  console.log('Database initialized successfully!');
}

initDb();
