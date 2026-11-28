// Undo buffer for destructive deletes.
//
// Deletion stays a real DELETE — every existing query keeps working untouched, and a
// deleted contact can never be emailed by accident. Instead we snapshot the row and
// everything that hangs off it first, then re-insert on undo.
//
// Rows are restored with their ORIGINAL ids. That matters: send_recipients.contact_id
// has no foreign key, so send history survives a contact deletion as orphan rows and
// re-attaches itself the moment the contact comes back under the same id.
const db = require('./db');

const RETAIN_DAYS = 30;

// ── Snapshots ────────────────────────────────────────────────────────────────
function snapshotContact(id) {
  const row = db.get('SELECT * FROM contacts WHERE id=?', id);
  if (!row) return null;
  return {
    label: row.email,
    data: {
      contact: row,
      contact_tags: db.all('SELECT * FROM contact_tags WHERE contact_id=?', id),
      automation_contacts: db.all('SELECT * FROM automation_contacts WHERE contact_id=?', id),
    },
  };
}

function snapshotCampaign(id) {
  const row = db.get('SELECT * FROM campaigns WHERE id=?', id);
  if (!row) return null;
  const sends = db.all('SELECT * FROM sends WHERE campaign_id=?', id);
  const sendIds = sends.map(s => s.id);
  const recips = sendIds.length
    ? db.all(`SELECT * FROM send_recipients WHERE send_id IN (${sendIds.map(() => '?').join(',')})`, ...sendIds)
    : [];
  const recipIds = recips.map(r => r.id);
  const inRecips = (table) => recipIds.length
    ? db.all(`SELECT * FROM ${table} WHERE send_recipient_id IN (${recipIds.map(() => '?').join(',')})`, ...recipIds)
    : [];
  return {
    label: row.subject || '(untitled campaign)',
    data: {
      campaign: row,
      sends,
      send_recipients: recips,
      email_opens: inRecips('email_opens'),
      email_clicks: inRecips('email_clicks'),
      staggered_sends: db.all('SELECT * FROM staggered_sends WHERE campaign_id=?', id),
    },
  };
}

function snapshotAudience(id) {
  const row = db.get('SELECT * FROM audiences WHERE id=?', id);
  if (!row) return null;
  const contacts = db.all('SELECT * FROM contacts WHERE audience_id=?', id);
  const cIds = contacts.map(c => c.id);
  return {
    label: row.name,
    data: {
      audience: row,
      contacts,
      tags: db.all('SELECT * FROM tags WHERE audience_id=?', id),
      contact_tags: cIds.length
        ? db.all(`SELECT * FROM contact_tags WHERE contact_id IN (${cIds.map(() => '?').join(',')})`, ...cIds)
        : [],
      segments: db.all('SELECT * FROM segments WHERE audience_id=?', id),
      signup_forms: db.all('SELECT * FROM signup_forms WHERE audience_id=?', id),
      // campaigns aren't deleted (audience_id is ON DELETE SET NULL) — remember which
      // ones pointed here so the link can be put back.
      campaign_ids: db.all('SELECT id FROM campaigns WHERE audience_id=?', id).map(c => c.id),
    },
  };
}

const SNAPSHOT = { contact: snapshotContact, campaign: snapshotCampaign, audience: snapshotAudience };

// ── Restore ──────────────────────────────────────────────────────────────────
const insertAll = (table, rows) => {
  if (!rows || !rows.length) return;
  const cols = Object.keys(rows[0]);
  const stmt = db.open().prepare(
    `INSERT OR IGNORE INTO ${table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`);
  rows.forEach(r => stmt.run(...cols.map(c => r[c])));
};

const RESTORE = {
  contact(d) {
    insertAll('contacts', [d.contact]);
    insertAll('contact_tags', d.contact_tags);
    insertAll('automation_contacts', d.automation_contacts);
    return d.contact.email;
  },
  campaign(d) {
    insertAll('campaigns', [d.campaign]);
    insertAll('sends', d.sends);
    insertAll('send_recipients', d.send_recipients);
    insertAll('email_opens', d.email_opens);
    insertAll('email_clicks', d.email_clicks);
    insertAll('staggered_sends', d.staggered_sends);
    return d.campaign.subject || '(untitled campaign)';
  },
  audience(d) {
    insertAll('audiences', [d.audience]);
    insertAll('tags', d.tags);
    insertAll('contacts', d.contacts);
    insertAll('contact_tags', d.contact_tags);
    insertAll('segments', d.segments);
    insertAll('signup_forms', d.signup_forms);
    (d.campaign_ids || []).forEach(cid =>
      db.run('UPDATE campaigns SET audience_id=? WHERE id=? AND audience_id IS NULL', d.audience.id, cid));
    return d.audience.name;
  },
};

// ── Public API ───────────────────────────────────────────────────────────────
// Snapshot first, then run the caller's delete. Returns a trash id for the Undo button.
function remove(kind, id, doDelete) {
  const snap = (SNAPSHOT[kind] || (() => null))(id);
  if (!snap) { doDelete(); return null; }
  const trashId = db.run(
    'INSERT INTO trash(kind,label,payload_json) VALUES(?,?,?)',
    kind, snap.label, JSON.stringify(snap.data)).lastInsertRowid;
  doDelete();
  db.run("DELETE FROM trash WHERE deleted_at < datetime('now', ?)", `-${RETAIN_DAYS} days`);
  return { trashId: Number(trashId), kind, label: snap.label };
}

function restore(trashId) {
  const row = db.get('SELECT * FROM trash WHERE id=?', trashId);
  if (!row) return { ok: false, error: 'Nothing left to undo — it may have expired.' };
  let label;
  db.open().transaction(() => {
    label = RESTORE[row.kind](JSON.parse(row.payload_json));
    db.run('DELETE FROM trash WHERE id=?', trashId);
  })();
  return { ok: true, kind: row.kind, label };
}

const list = () => db.all('SELECT id, kind, label, deleted_at FROM trash ORDER BY id DESC LIMIT 50');

module.exports = { remove, restore, list };
