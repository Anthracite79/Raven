const path = require('path');
const Database = require('better-sqlite3');
const { app } = require('electron');
let db;
function open() {
  if (db) return db;
  db = new Database(path.join(app.getPath('userData'), 'raven.db'));
  db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, name TEXT, from_name TEXT, from_email TEXT,
      smtp_host TEXT, smtp_port INTEGER, smtp_secure TEXT, smtp_user TEXT, smtp_pass_enc TEXT);
    CREATE TABLE IF NOT EXISTS audiences(id INTEGER PRIMARY KEY, name TEXT, fields_json TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY,
      audience_id INTEGER NOT NULL REFERENCES audiences(id) ON DELETE CASCADE,
      email TEXT NOT NULL, status TEXT DEFAULT 'subscribed', fields_json TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')), UNIQUE(audience_id, email));
    CREATE TABLE IF NOT EXISTS tags(id INTEGER PRIMARY KEY,
      audience_id INTEGER NOT NULL REFERENCES audiences(id) ON DELETE CASCADE, name TEXT, UNIQUE(audience_id, name));
    CREATE TABLE IF NOT EXISTS contact_tags(contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE, PRIMARY KEY(contact_id, tag_id));
    CREATE TABLE IF NOT EXISTS campaigns(id INTEGER PRIMARY KEY, account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL, audience_id INTEGER REFERENCES audiences(id) ON DELETE SET NULL,
      subject TEXT, preheader TEXT, design_json TEXT, html TEXT, utm_campaign TEXT,
      status TEXT DEFAULT 'draft', created_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS sends(id INTEGER PRIMARY KEY,
      campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE,
      started_at TEXT, finished_at TEXT, status TEXT DEFAULT 'queued');
    CREATE TABLE IF NOT EXISTS send_recipients(id INTEGER PRIMARY KEY,
      send_id INTEGER REFERENCES sends(id) ON DELETE CASCADE,
      contact_id INTEGER, status TEXT DEFAULT 'queued', error TEXT, sent_at TEXT);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS suppressed_emails(
      email TEXT PRIMARY KEY COLLATE NOCASE,
      reason TEXT DEFAULT 'manual',
      added_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS campaign_templates(
      id INTEGER PRIMARY KEY, name TEXT, description TEXT,
      html TEXT, design_json TEXT, created_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS email_opens(
      id INTEGER PRIMARY KEY,
      send_recipient_id INTEGER REFERENCES send_recipients(id) ON DELETE CASCADE,
      opened_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS email_clicks(
      id INTEGER PRIMARY KEY,
      send_recipient_id INTEGER REFERENCES send_recipients(id) ON DELETE CASCADE,
      url TEXT,
      clicked_at TEXT DEFAULT (datetime('now')));
  `);
  // Safe migrations for columns added after initial schema
  ['ALTER TABLE contacts ADD COLUMN notes TEXT',
   'ALTER TABLE campaigns ADD COLUMN description TEXT',
   'ALTER TABLE campaigns ADD COLUMN subject_b TEXT',
   'ALTER TABLE campaigns ADD COLUMN scheduled_at TEXT',
   `ALTER TABLE send_recipients ADD COLUMN variant TEXT DEFAULT 'A'`,
   'ALTER TABLE campaigns ADD COLUMN archived_at TEXT',
   'ALTER TABLE campaigns ADD COLUMN last_sent_at TEXT',
   'ALTER TABLE tags ADD COLUMN color TEXT DEFAULT NULL',
   'CREATE TABLE IF NOT EXISTS segments(id INTEGER PRIMARY KEY, audience_id INTEGER REFERENCES audiences(id) ON DELETE CASCADE, name TEXT NOT NULL, tags_json TEXT DEFAULT "[]", field_rules_json TEXT DEFAULT "[]", created_at TEXT DEFAULT (datetime(\'now\')))',
   'ALTER TABLE campaigns ADD COLUMN trigger_type TEXT DEFAULT NULL',
   'CREATE TABLE IF NOT EXISTS automations(id INTEGER PRIMARY KEY, audience_id INTEGER REFERENCES audiences(id) ON DELETE CASCADE, name TEXT NOT NULL, trigger TEXT DEFAULT "subscribe", status TEXT DEFAULT "active", created_at TEXT DEFAULT (datetime(\'now\')))',
   'CREATE TABLE IF NOT EXISTS automation_steps(id INTEGER PRIMARY KEY, automation_id INTEGER REFERENCES automations(id) ON DELETE CASCADE, campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE, position INTEGER NOT NULL, delay_days INTEGER DEFAULT 0)',
   'CREATE TABLE IF NOT EXISTS automation_contacts(id INTEGER PRIMARY KEY, automation_id INTEGER REFERENCES automations(id) ON DELETE CASCADE, contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE, current_step INTEGER DEFAULT 0, next_send_at TEXT, status TEXT DEFAULT "active", enrolled_at TEXT DEFAULT (datetime(\'now\')), UNIQUE(automation_id, contact_id))',
   'ALTER TABLE campaigns ADD COLUMN rss_url TEXT DEFAULT NULL',
   'ALTER TABLE campaigns ADD COLUMN rss_last_guid TEXT DEFAULT NULL',
   'ALTER TABLE accounts ADD COLUMN reply_to TEXT DEFAULT NULL',
   'ALTER TABLE audiences ADD COLUMN double_optin INTEGER DEFAULT 0',
   'ALTER TABLE campaigns ADD COLUMN ab_send_winner_hours INTEGER DEFAULT 0',
   'ALTER TABLE campaigns ADD COLUMN ab_winner_sent_at TEXT DEFAULT NULL',
   'ALTER TABLE campaigns ADD COLUMN from_name_override TEXT DEFAULT NULL',
   'ALTER TABLE campaigns ADD COLUMN from_email_override TEXT DEFAULT NULL',
   'ALTER TABLE automations ADD COLUMN inactivity_days INTEGER DEFAULT 90',
   'ALTER TABLE automations ADD COLUMN trigger_tag_id INTEGER DEFAULT NULL',
   'CREATE TABLE IF NOT EXISTS signup_forms(id INTEGER PRIMARY KEY, audience_id INTEGER REFERENCES audiences(id) ON DELETE CASCADE, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, tags_json TEXT DEFAULT "[]", fields_json TEXT DEFAULT "[]", heading TEXT, subheading TEXT, button_text TEXT, thanks TEXT, accent TEXT, created_at TEXT DEFAULT (datetime(\'now\')))',
   'CREATE TABLE IF NOT EXISTS staggered_sends(id INTEGER PRIMARY KEY, campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE, tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE, stage INTEGER NOT NULL, run_at TEXT NOT NULL, status TEXT DEFAULT \'pending\', created_at TEXT DEFAULT (datetime(\'now\')))',
   // Undo buffer: a JSON snapshot of a deleted row and everything hanging off it.
   // No FKs on purpose — the rows it describes are gone by the time we store it.
   'CREATE TABLE IF NOT EXISTS trash(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, label TEXT, payload_json TEXT NOT NULL, deleted_at TEXT DEFAULT (datetime(\'now\')))',
  ].forEach(s => { try { db.exec(s); } catch {} });
  return db;
}
const all = (sql, ...p) => open().prepare(sql).all(...p);
const get = (sql, ...p) => open().prepare(sql).get(...p);
const run = (sql, ...p) => open().prepare(sql).run(...p);
module.exports = { open, all, get, run };

