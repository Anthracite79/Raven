const { ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const db = require('./db');
const mailer = require('./mailer');
const unsubServer = require('./unsub-server');
const { encrypt } = require('./crypto');
const { renderTemplate } = require('./merge');
const signup = require('./signup');
const trash = require('./trash');

// Resolve the field list a signup form should collect (email always first), pulling labels/types
// from the audience so the hosted form matches the audience's custom fields.
function signupFieldDefs(form) {
  const aud = db.get('SELECT fields_json FROM audiences WHERE id=?', form.audience_id);
  const custom = JSON.parse(aud?.fields_json || '[]');
  const meta = k => custom.find(c => c.key === k) || {};
  const label = k => k === 'first_name' ? 'First name' : k === 'surname' ? 'Surname' : (meta(k).label || k);
  const defs = [{ key: 'email', label: 'Email address', required: true, type: 'email' }];
  JSON.parse(form.fields_json || '[]').forEach(k => {
    if (k === 'email') return;
    defs.push({ key: k, label: label(k), type: meta(k).type || 'text', required: k === 'first_name' });
  });
  return defs;
}

// Queue new contacts into a welcome send (status='queued') so startScheduled() picks them up
function queueWelcomeSend(campaignId, contactIds) {
  try {
    const existing = db.get("SELECT id FROM sends WHERE campaign_id=? AND status='queued' ORDER BY id DESC", campaignId);
    const sendId = existing
      ? existing.id
      : db.run("INSERT INTO sends(campaign_id, started_at, status) VALUES(?, datetime('now'), 'queued')", campaignId).lastInsertRowid;
    const ins = db.open().prepare('INSERT OR IGNORE INTO send_recipients(send_id, contact_id) VALUES(?,?)');
    db.open().transaction(() => contactIds.forEach(id => ins.run(sendId, id)))();
  } catch {}
}

// Fire-and-forget webhook for contact events
function fireWebhook(settingKey, payload) {
  try {
    const url = db.get('SELECT value FROM settings WHERE key=?', settingKey)?.value;
    if (!url || !url.startsWith('http')) return;
    const body = JSON.stringify(payload);
    const mod = url.startsWith('https') ? require('https') : require('http');
    const u = new URL(url);
    const req = mod.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, () => {});
    req.on('error', () => {});
    req.write(body); req.end();
  } catch {}
}

function registerIpc(getWindow) {
  const emit = (data) => { const w = getWindow && getWindow(); if (w) w.webContents.send('send:progress', data); };

  ipcMain.handle('accounts:list', () => db.all(`
    SELECT a.id, a.name, a.from_name, a.from_email, a.reply_to, a.smtp_host, a.smtp_port, a.smtp_secure, a.smtp_user,
      (SELECT COUNT(*) FROM campaigns c WHERE c.account_id=a.id) AS campaign_count,
      (SELECT MAX(s.finished_at) FROM sends s JOIN campaigns c ON c.id=s.campaign_id WHERE c.account_id=a.id AND s.status='done') AS last_used_at
    FROM accounts a ORDER BY a.name`));
  ipcMain.handle('accounts:save', (_e, a) => {
    try {
      const v = s => (s == null ? '' : String(s));               // coerce so SQLite never sees undefined
      const port = Number.isFinite(Number(a.smtp_port)) ? Number(a.smtp_port) : 587;
      const pass = a.smtp_pass ? encrypt(a.smtp_pass) : null;
      if (a.id) {
        db.run('UPDATE accounts SET name=?,from_name=?,from_email=?,reply_to=?,smtp_host=?,smtp_port=?,smtp_secure=?,smtp_user=?,smtp_pass_enc=COALESCE(?,smtp_pass_enc) WHERE id=?',
          v(a.name), v(a.from_name), v(a.from_email), v(a.reply_to)||null, v(a.smtp_host), port, v(a.smtp_secure), v(a.smtp_user), pass, a.id);
        return { ok: true, id: a.id };
      }
      const id = db.run('INSERT INTO accounts(name,from_name,from_email,reply_to,smtp_host,smtp_port,smtp_secure,smtp_user,smtp_pass_enc) VALUES(?,?,?,?,?,?,?,?,?)',
        v(a.name), v(a.from_name), v(a.from_email), v(a.reply_to)||null, v(a.smtp_host), port, v(a.smtp_secure), v(a.smtp_user), pass).lastInsertRowid;
      return { ok: true, id: Number(id) };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });
  ipcMain.handle('accounts:delete', (_e, id) => db.run('DELETE FROM accounts WHERE id=?', id));
  ipcMain.handle('accounts:test', async (_e, id) => { try { await mailer.verify(id); return { ok: true }; } catch (e) { return { ok: false, error: String(e.message || e) }; } });

  ipcMain.handle('audiences:list', () => db.all(`
    SELECT a.*,
      (SELECT COUNT(*) FROM contacts c WHERE c.audience_id=a.id AND c.status='subscribed') AS subscriber_count,
      (SELECT COUNT(*) FROM contacts c WHERE c.audience_id=a.id AND c.status='bounced') AS bounced_count,
      (SELECT COUNT(*) FROM send_recipients sr JOIN sends s ON s.id=sr.send_id JOIN campaigns c ON c.id=s.campaign_id WHERE c.audience_id=a.id AND sr.status='sent') AS total_sent,
      (SELECT COUNT(DISTINCT eo.send_recipient_id) FROM email_opens eo JOIN send_recipients sr2 ON sr2.id=eo.send_recipient_id JOIN sends s2 ON s2.id=sr2.send_id JOIN campaigns c2 ON c2.id=s2.campaign_id WHERE c2.audience_id=a.id) AS total_opens
    FROM audiences a ORDER BY a.name`));
  ipcMain.handle('audiences:save', (_e, a) => a.id
    ? (db.run('UPDATE audiences SET name=?, fields_json=?, double_optin=? WHERE id=?', a.name, JSON.stringify(a.fields || []), a.double_optin ? 1 : 0, a.id), a.id)
    : db.run('INSERT INTO audiences(name, fields_json, double_optin) VALUES(?,?,?)', a.name, JSON.stringify(a.fields || []), a.double_optin ? 1 : 0).lastInsertRowid);
  ipcMain.handle('audiences:delete', (_e, id) =>
    trash.remove('audience', id, () => db.run('DELETE FROM audiences WHERE id=?', id)));

  // Returns { contactId: { opens, clicks } } for contacts with any engagement
  ipcMain.handle('contacts:engagement-scores', (_e, audienceId) => {
    const rows = db.all(`
      SELECT sr.contact_id,
        COUNT(DISTINCT eo.id) AS opens,
        COUNT(DISTINCT ec.id) AS clicks
      FROM send_recipients sr
      JOIN contacts c ON c.id=sr.contact_id
      LEFT JOIN email_opens eo ON eo.send_recipient_id=sr.id
      LEFT JOIN email_clicks ec ON ec.send_recipient_id=sr.id
      WHERE c.audience_id=? AND sr.status='sent'
      GROUP BY sr.contact_id
      HAVING opens > 0 OR clicks > 0`, audienceId);
    return Object.fromEntries(rows.map(r => [r.contact_id, { opens: r.opens || 0, clicks: r.clicks || 0 }]));
  });

  ipcMain.handle('contacts:list', (_e, q) => {
    const rows = db.all(`SELECT c.*,
      (SELECT COUNT(DISTINCT s.campaign_id) FROM send_recipients sr JOIN sends s ON s.id=sr.send_id WHERE sr.contact_id=c.id AND sr.status='sent') AS send_count
      FROM contacts c WHERE audience_id=? ORDER BY email`, q.audienceId);
    const tagMap = {};
    db.all('SELECT ct.contact_id, ct.tag_id FROM contact_tags ct JOIN contacts c ON c.id=ct.contact_id WHERE c.audience_id=?', q.audienceId)
      .forEach(r => (tagMap[r.contact_id] ||= []).push(r.tag_id));
    return rows.map(r => ({ ...r, fields: JSON.parse(r.fields_json || '{}'), tagIds: tagMap[r.id] || [] }));
  });
  ipcMain.handle('contacts:save', (_e, c) => {
    if (c.id) {
      const prev = db.get('SELECT email FROM contacts WHERE id=?', c.id);
      const emailChanged = !!(prev && prev.email && c.email &&
        prev.email.trim().toLowerCase() !== String(c.email).trim().toLowerCase());
      // A corrected email means past sends went to the wrong address. If they'd bounced on the bad
      // address, re-subscribe them so they're eligible to be sent to again.
      let status = c.status || 'subscribed';
      if (emailChanged && status === 'bounced') status = 'subscribed';
      try {
        db.run('UPDATE contacts SET email=?, status=?, fields_json=?, notes=? WHERE id=?',
          c.email, status, JSON.stringify(c.fields || {}), c.notes || null, c.id);
      } catch (err) {
        if (String(err.message || err).includes('UNIQUE')) throw new Error('Another contact in this audience already uses that email address.');
        throw err;
      }
      let resentFrom = 0;
      if (emailChanged) {
        // Clear this contact's delivery history so they count as "not yet received" and are
        // included again on the next send of any campaign that previously reached the wrong address.
        resentFrom = db.run('DELETE FROM send_recipients WHERE contact_id=?', c.id).changes || 0;
      }
      return { id: c.id, emailChanged, resentFrom };
    }
    let contactId;
    try {
      contactId = db.run('INSERT INTO contacts(audience_id,email,status,fields_json,notes) VALUES(?,?,?,?,?)',
        c.audienceId, c.email, c.status || 'subscribed', JSON.stringify(c.fields || {}), c.notes || null).lastInsertRowid;
    } catch (err) {
      if (String(err.message || err).includes('UNIQUE')) throw new Error('A contact with that email already exists in this audience.');
      throw err;
    }
    // Queue welcome email if a welcome campaign is set up
    if (c.status !== 'unsubscribed' && c.status !== 'bounced') {
      const welcome = db.get("SELECT id FROM campaigns WHERE audience_id=? AND trigger_type='welcome' AND status='draft' LIMIT 1", c.audienceId);
      if (welcome) queueWelcomeSend(welcome.id, [contactId]);
      const aud = db.get('SELECT name FROM audiences WHERE id=?', c.audienceId);
      fireWebhook('webhook_subscribe', { event: 'subscribe', email: c.email, audience_id: c.audienceId, audience_name: aud?.name, timestamp: new Date().toISOString() });
    }
    return { id: contactId, emailChanged: false, resentFrom: 0 };
  });
  ipcMain.handle('contacts:delete', (_e, id) =>
    trash.remove('contact', id, () => db.run('DELETE FROM contacts WHERE id=?', id)));
  // Bulk delete (used by the duplicate cleaner) — one undo entry per contact
  ipcMain.handle('contacts:delete-many', (_e, ids) => {
    const undo = (ids || []).map(id => trash.remove('contact', Number(id), () => db.run('DELETE FROM contacts WHERE id=?', Number(id)))).filter(Boolean);
    return { deleted: undo.length, trashIds: undo.map(u => u.trashId) };
  });
  ipcMain.handle('trash:restore', (_e, trashId) => trash.restore(Number(trashId)));
  ipcMain.handle('trash:restore-many', (_e, ids) => {
    const done = (ids || []).map(id => trash.restore(Number(id))).filter(r => r.ok);
    return { restored: done.length };
  });
  ipcMain.handle('trash:list', () => trash.list());
  ipcMain.handle('contacts:import', (_e, { audienceId, rows, mapping, options = {} }) => {
    const status = options.status || 'subscribed';
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const ins = db.open().prepare('INSERT OR IGNORE INTO contacts(audience_id,email,status,fields_json) VALUES(?,?,?,?)');
    const updStatus = db.open().prepare('UPDATE contacts SET status=? WHERE audience_id=? AND email=?');
    const supIns = options.suppress ? db.open().prepare("INSERT OR IGNORE INTO suppressed_emails(email,reason) VALUES(?,'import')") : null;
    let n = 0, skipped = 0, duplicates = 0, invalid = 0, suppressed = 0;
    const insertedIds = [];
    db.open().transaction(() => rows.forEach(row => {
      const email = String(row[mapping.email] ?? '').trim().toLowerCase();
      const f = {}; for (const k in mapping) if (k !== 'email' && mapping[k] != null) f[k] = String(row[mapping[k]] ?? '').trim();
      if (!email || !f.first_name) { skipped++; return; }
      if (!emailRe.test(email)) { invalid++; return; }
      const result = ins.run(audienceId, email, status, JSON.stringify(f));
      if (result.changes > 0) {
        n++;
        insertedIds.push(result.lastInsertRowid);
      } else {
        duplicates++;
        if (status !== 'subscribed') {
          updStatus.run(status, audienceId, email);
          const existing = db.get('SELECT id FROM contacts WHERE audience_id=? AND email=?', audienceId, email);
          if (existing) insertedIds.push(existing.id);
        }
      }
      if (supIns) { supIns.run(email); suppressed++; }
    }))();
    if (options.tagId && insertedIds.length) {
      const tagIns = db.open().prepare('INSERT OR IGNORE INTO contact_tags(contact_id,tag_id) VALUES(?,?)');
      db.open().transaction(() => insertedIds.forEach(id => tagIns.run(id, options.tagId)))();
    }
    // Queue welcome emails if a welcome campaign is set up
    if (status === 'subscribed' && insertedIds.length > 0) {
      const welcome = db.get("SELECT id FROM campaigns WHERE audience_id=? AND trigger_type='welcome' AND status='draft' LIMIT 1", audienceId);
      if (welcome) queueWelcomeSend(welcome.id, insertedIds);
    }
    return { imported: n, skipped, duplicates, invalid, suppressed };
  });

  ipcMain.handle('segments:list', (_e, audienceId) => db.all('SELECT * FROM segments WHERE audience_id=? ORDER BY name', audienceId));
  ipcMain.handle('segments:save', (_e, { audienceId, name, tagIds, fieldRules }) => {
    const id = db.run('INSERT INTO segments(audience_id,name,tags_json,field_rules_json) VALUES(?,?,?,?)',
      audienceId, name, JSON.stringify(tagIds||[]), JSON.stringify(fieldRules||[])).lastInsertRowid;
    return db.get('SELECT * FROM segments WHERE id=?', id);
  });
  ipcMain.handle('segments:delete', (_e, id) => db.run('DELETE FROM segments WHERE id=?', id));
  ipcMain.handle('tags:list', (_e, audienceId) => db.all('SELECT * FROM tags WHERE audience_id=? ORDER BY name', audienceId));
  ipcMain.handle('tags:save', (_e, { audienceId, name }) => db.run('INSERT OR IGNORE INTO tags(audience_id,name) VALUES(?,?)', audienceId, name).lastInsertRowid);
  ipcMain.handle('tags:delete', (_e, id) => db.run('DELETE FROM tags WHERE id=?', id)); // contact_tags cascade
  ipcMain.handle('tags:rename', (_e, { id, name }) => db.run('UPDATE tags SET name=? WHERE id=?', name, id));
  ipcMain.handle('tags:set-color', (_e, { id, color }) => db.run('UPDATE tags SET color=? WHERE id=?', color || null, id));
  ipcMain.handle('contacts:setTags', (_e, { contactId, tagIds }) => {
    db.run('DELETE FROM contact_tags WHERE contact_id=?', contactId);
    const ins = db.open().prepare('INSERT INTO contact_tags(contact_id,tag_id) VALUES(?,?)'); tagIds.forEach(t => ins.run(contactId, t));
    return true;
  });

  // Bulk re-subscribe: mark bounced contacts as subscribed
  ipcMain.handle('contacts:resubscribe', (_e, contactIds) => {
    const up = db.open().prepare("UPDATE contacts SET status='subscribed' WHERE id=?");
    db.open().transaction(() => contactIds.forEach(id => up.run(id)))();
    return true;
  });

  ipcMain.handle('contacts:export', (_e, contactId) => {
    const contact = db.get('SELECT * FROM contacts WHERE id=?', contactId);
    if (!contact) return null;
    const tags = db.all('SELECT t.name FROM tags t JOIN contact_tags ct ON ct.tag_id=t.id WHERE ct.contact_id=?', contactId);
    const history = db.all(`SELECT c.subject, c.id AS campaign_id, sr.sent_at, sr.status, sr.variant
      FROM send_recipients sr JOIN sends s ON s.id=sr.send_id JOIN campaigns c ON c.id=s.campaign_id
      WHERE sr.contact_id=? ORDER BY sr.sent_at DESC`, contactId);
    return { contact: { ...contact, fields: JSON.parse(contact.fields_json||'{}') }, tags: tags.map(t=>t.name), history };
  });

  // Contact's campaign send history
  ipcMain.handle('contacts:history', (_e, contactId) => {
    const history = db.all(`
      SELECT c.subject, c.id AS campaign_id, sr.id AS send_recipient_id, sr.sent_at, sr.status, sr.variant
      FROM send_recipients sr
      JOIN sends s ON s.id = sr.send_id
      JOIN campaigns c ON c.id = s.campaign_id
      WHERE sr.contact_id = ? ORDER BY sr.sent_at DESC`, contactId);
    const contactInfo = db.get('SELECT email, status, created_at FROM contacts WHERE id=?', contactId);
    const openedIds = new Set(db.all(`
      SELECT eo.send_recipient_id FROM email_opens eo
      WHERE eo.send_recipient_id IN (${history.map(() => '?').join(',') || 'NULL'})`,
      ...history.map(h => h.send_recipient_id)).map(r => r.send_recipient_id));
    const clickedIds = new Set(db.all(`
      SELECT DISTINCT ec.send_recipient_id FROM email_clicks ec
      WHERE ec.send_recipient_id IN (${history.map(() => '?').join(',') || 'NULL'})`,
      ...history.map(h => h.send_recipient_id)).map(r => r.send_recipient_id));
    return {
      contact: contactInfo,
      history: history.map(h => ({ ...h, opened: openedIds.has(h.send_recipient_id), clicked: clickedIds.has(h.send_recipient_id) })),
    };
  });

  ipcMain.handle('campaigns:list', (_e, { includeArchived } = {}) => db.all(`
    SELECT c.*,
      (SELECT COUNT(DISTINCT sr.contact_id) FROM send_recipients sr
         JOIN sends s ON s.id=sr.send_id WHERE s.campaign_id=c.id AND sr.status='sent') AS total_sent,
      (SELECT MAX(s.finished_at) FROM sends s WHERE s.campaign_id=c.id AND s.status='done') AS last_sent_at,
      (SELECT COUNT(DISTINCT eo.send_recipient_id) FROM email_opens eo
         JOIN send_recipients sr2 ON sr2.id=eo.send_recipient_id
         JOIN sends s2 ON s2.id=sr2.send_id WHERE s2.campaign_id=c.id) AS total_opens,
      (SELECT COUNT(DISTINCT ec.send_recipient_id) FROM email_clicks ec
         JOIN send_recipients sr3 ON sr3.id=ec.send_recipient_id
         JOIN sends s3 ON s3.id=sr3.send_id WHERE s3.campaign_id=c.id) AS total_clicks
    FROM campaigns c WHERE ${includeArchived ? '1' : 'c.archived_at IS NULL'} ORDER BY c.created_at DESC`));
  ipcMain.handle('campaigns:save', (_e, c) => c.id
    ? (db.run('UPDATE campaigns SET account_id=?,audience_id=?,subject=?,subject_b=?,preheader=?,description=?,design_json=?,html=?,utm_campaign=?,scheduled_at=?,trigger_type=?,rss_url=?,ab_send_winner_hours=?,from_name_override=?,from_email_override=? WHERE id=?', c.account_id, c.audience_id, c.subject, c.subject_b||null, c.preheader, c.description||null, c.design_json, c.html, c.utm_campaign, c.scheduled_at||null, c.trigger_type||null, c.rss_url||null, Number(c.ab_send_winner_hours)||0, c.from_name_override||null, c.from_email_override||null, c.id), c.id)
    : db.run('INSERT INTO campaigns(account_id,audience_id,subject,subject_b,preheader,description,design_json,html,utm_campaign,scheduled_at,trigger_type,rss_url,ab_send_winner_hours,from_name_override,from_email_override) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', c.account_id, c.audience_id, c.subject, c.subject_b||null, c.preheader, c.description||null, c.design_json, c.html, c.utm_campaign, c.scheduled_at||null, c.trigger_type||null, c.rss_url||null, Number(c.ab_send_winner_hours)||0, c.from_name_override||null, c.from_email_override||null).lastInsertRowid);
  ipcMain.handle('campaigns:delete', (_e, id) =>
    trash.remove('campaign', id, () => db.run('DELETE FROM campaigns WHERE id=?', id)));
  ipcMain.handle('campaigns:archive', (_e, id) => db.run("UPDATE campaigns SET archived_at=datetime('now') WHERE id=?", id));
  ipcMain.handle('campaigns:unarchive', (_e, id) => db.run('UPDATE campaigns SET archived_at=NULL WHERE id=?', id));

  ipcMain.handle('send:start', (_e, payload) => {
    // payload can be a plain campaignId (number) or { campaignId, tagIds, fieldRules }
    const { campaignId, tagIds, fieldRules } = (typeof payload === 'object' && payload !== null && 'campaignId' in payload)
      ? payload : { campaignId: payload, tagIds: null, fieldRules: [] };
    return mailer.start(campaignId, emit, tagIds || [], fieldRules || []);
  });
  // Staggered send: tags go out in stages, `delayHours` apart (first stage sends now).
  ipcMain.handle('send:start-staggered', (_e, { campaignId, tagIds, delayHours, includeRest }) =>
    mailer.startStaggered(campaignId, tagIds, delayHours, includeRest, emit));
  // Resend a campaign to a specific list of contactIds (e.g. non-openers)
  ipcMain.handle('send:start-to-contacts', (_e, { campaignId, contactIds }) => {
    if (!campaignId || !contactIds || !contactIds.length) throw new Error('campaignId and contactIds required');
    const sendId = db.run("INSERT INTO sends(campaign_id, started_at, status) VALUES(?, datetime('now'), 'queued')", campaignId).lastInsertRowid;
    const ins = db.open().prepare('INSERT INTO send_recipients(send_id, contact_id) VALUES(?,?)');
    db.open().transaction(() => contactIds.forEach(id => ins.run(sendId, id)))();
    return mailer.resume(sendId, emit);
  });
  // Non-openers for a campaign — contacts who received it but have no open record
  ipcMain.handle('analytics:non-openers', (_e, campaignId) => db.all(`
    SELECT DISTINCT c.id, c.email, c.fields_json
    FROM send_recipients sr
    JOIN sends s ON s.id = sr.send_id
    JOIN contacts c ON c.id = sr.contact_id
    WHERE s.campaign_id = ? AND sr.status = 'sent'
      AND NOT EXISTS (
        SELECT 1 FROM email_opens eo WHERE eo.send_recipient_id = sr.id
      )
    ORDER BY c.email`, campaignId));
  ipcMain.handle('send:pause', (_e, id) => mailer.pause(id));
  ipcMain.handle('send:resume', (_e, id) => mailer.resume(id, emit));
  ipcMain.handle('send:status', (_e, id) => mailer.statusFor(id));
  ipcMain.handle('send:stats', (_e, payload) => {
    const { campaignId, tagIds, fieldRules } = (typeof payload === 'object' && payload !== null && 'campaignId' in payload)
      ? payload : { campaignId: payload, tagIds: [], fieldRules: [] };
    return mailer.campaignStats(campaignId, tagIds || [], fieldRules || []);
  });
  ipcMain.handle('send:preview', (_e, { campaignId, contactId }) => {
    const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
    const contact = contactId ? db.get('SELECT * FROM contacts WHERE id=?', contactId) : db.get('SELECT * FROM contacts WHERE audience_id=? LIMIT 1', c.audience_id);
    const f = contact ? { ...JSON.parse(contact.fields_json || '{}'), email: contact.email } : {};
    const html = renderTemplate(c.html || '', f);
    return { subject: renderTemplate(c.subject || '', f), html, text: mailer.htmlToText(html) };
  });

  // Send a test email to a specific address
  ipcMain.handle('send:test', async (_e, { campaignId, toEmail }) => {
    try {
      const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
      if (!c) return { ok: false, error: 'Campaign not found' };
      const account = db.get('SELECT * FROM accounts WHERE id=?', c.account_id);
      if (!account) return { ok: false, error: 'No sending account configured for this campaign' };
      const contact = db.get("SELECT * FROM contacts WHERE audience_id=? LIMIT 1", c.audience_id);
      const f = contact
        ? { ...JSON.parse(contact.fields_json || '{}'), email: toEmail }
        : { first_name: 'Reader', surname: '', email: toEmail };
      const settings = Object.fromEntries(db.all('SELECT key,value FROM settings').map(r => [r.key, r.value]));
      const { renderTemplate, appendUtm } = require('./merge');
      const { fixGjsEscaping, stripDataUris, wrapEmailDoc, unsubFooter, htmlToText, transportFor } = mailer;
      let bodyHtml = renderTemplate(c.html || '', f);
      bodyHtml = appendUtm(bodyHtml, { source: settings.utm_source || 'newsletter', medium: 'email', campaign: c.utm_campaign || 'test' });
      if (settings.include_unsubscribe_footer !== 'false') bodyHtml += unsubFooter(account.from_email, toEmail, settings.footer_text || '', settings.unsubscribe_url || '');
      const html = wrapEmailDoc(fixGjsEscaping(stripDataUris(bodyHtml)), c.preheader ? renderTemplate(c.preheader, f) : '');
      const text = htmlToText(bodyHtml);
      const subject = renderTemplate(c.subject || '(no subject)', f);
      const tx = transportFor(account);
      await tx.sendMail({ from: `"${account.from_name}" <${account.from_email}>`, to: toEmail, subject: `[TEST] ${subject}`, html, text });
      return { ok: true };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });

  ipcMain.handle('settings:get', () => {
    const s = Object.fromEntries(db.all('SELECT key,value FROM settings').map(r => [r.key, r.value]));
    try { s._unsub_server_url = require('./unsub-server').unsubUrl('{{email}}'); } catch {}
    return s;
  });
  ipcMain.handle('settings:save', (_e, s) => { const up = db.open().prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'); Object.entries(s).forEach(([k, v]) => up.run(k, String(v))); return true; });

  // ── Automation / drip sequences ────────────────────────────────────────────
  ipcMain.handle('automations:list', (_e, audienceId) => db.all(
    'SELECT a.*, (SELECT COUNT(*) FROM automation_steps WHERE automation_id=a.id) step_count, ' +
    '(SELECT COUNT(*) FROM automation_contacts WHERE automation_id=a.id AND status=\'active\') active_count ' +
    'FROM automations a WHERE a.audience_id=? ORDER BY a.name', audienceId));
  ipcMain.handle('automations:save', (_e, a) => a.id
    ? (db.run('UPDATE automations SET name=?,trigger=?,inactivity_days=?,trigger_tag_id=?,status=? WHERE id=?', a.name, a.trigger||'subscribe', a.inactivity_days||90, a.trigger_tag_id||null, a.status||'active', a.id), a.id)
    : db.run('INSERT INTO automations(audience_id,name,trigger,inactivity_days,trigger_tag_id,status) VALUES(?,?,?,?,?,?)', a.audience_id, a.name, a.trigger||'subscribe', a.inactivity_days||90, a.trigger_tag_id||null, a.status||'active').lastInsertRowid);
  ipcMain.handle('automations:delete', (_e, id) => db.run('DELETE FROM automations WHERE id=?', id));
  ipcMain.handle('automations:steps', (_e, automationId) => db.all(
    'SELECT s.*, c.subject campaign_subject FROM automation_steps s LEFT JOIN campaigns c ON c.id=s.campaign_id WHERE s.automation_id=? ORDER BY s.position', automationId));
  ipcMain.handle('automations:step-save', (_e, step) => step.id
    ? (db.run('UPDATE automation_steps SET campaign_id=?,delay_days=?,position=? WHERE id=?', step.campaign_id, step.delay_days||0, step.position||0, step.id), step.id)
    : db.run('INSERT INTO automation_steps(automation_id,campaign_id,delay_days,position) VALUES(?,?,?,?)', step.automation_id, step.campaign_id, step.delay_days||0, step.position||0).lastInsertRowid);
  ipcMain.handle('automations:step-delete', (_e, id) => db.run('DELETE FROM automation_steps WHERE id=?', id));
  ipcMain.handle('automations:enroll', (_e, { automationId, contactIds }) => {
    const firstStep = db.get('SELECT * FROM automation_steps WHERE automation_id=? ORDER BY position LIMIT 1', automationId);
    if (!firstStep) return { enrolled: 0 };
    const modifier = firstStep.delay_days > 0 ? `+${firstStep.delay_days} days` : '+0 seconds';
    const ins = db.open().prepare(
      "INSERT OR IGNORE INTO automation_contacts(automation_id,contact_id,current_step,next_send_at) VALUES(?,?,?,datetime('now',?))");
    let n = 0;
    db.open().transaction(() => contactIds.forEach(id => { const r = ins.run(automationId, id, firstStep.position, modifier); if (r.changes) n++; }))();
    return { enrolled: n };
  });
  ipcMain.handle('automations:contacts', (_e, automationId) => db.all(
    "SELECT ac.*, c.email, c.fields_json FROM automation_contacts ac JOIN contacts c ON c.id=ac.contact_id WHERE ac.automation_id=? ORDER BY ac.enrolled_at DESC LIMIT 200", automationId));
  ipcMain.handle('automations:unenroll', (_e, { automationId, contactId }) =>
    db.run("UPDATE automation_contacts SET status='stopped' WHERE automation_id=? AND contact_id=?", automationId, contactId));

  ipcMain.handle('audiences:signup-form', (_e, audienceId) => {
    const audience = db.get('SELECT * FROM audiences WHERE id=?', audienceId);
    if (!audience) return null;
    const customFields = JSON.parse(audience.fields_json || '[]').filter(f => f.key);
    const token = unsubServer.signupToken(audienceId);
    const endpoint = unsubServer.signupUrl();
    const fieldInputs = customFields.map(f =>
      `  <label style="display:block;margin-bottom:10px">
    <span style="display:block;font-size:13px;margin-bottom:4px">${f.label || f.key}</span>
    <input type="${f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}" name="${f.key}" style="width:100%;padding:8px 12px;border:1px solid #d1d5db;border-radius:6px;font-size:14px">
  </label>`).join('\n');
    const html = `<!-- Raven Signup Form for "${audience.name}" -->
<form id="raven-signup" style="max-width:400px;font-family:Arial,sans-serif">
  <label style="display:block;margin-bottom:10px">
    <span style="display:block;font-size:13px;margin-bottom:4px">First name</span>
    <input type="text" name="first_name" required style="width:100%;padding:8px 12px;border:1px solid #d1d5db;border-radius:6px;font-size:14px">
  </label>
  <label style="display:block;margin-bottom:10px">
    <span style="display:block;font-size:13px;margin-bottom:4px">Email address *</span>
    <input type="email" name="email" required style="width:100%;padding:8px 12px;border:1px solid #d1d5db;border-radius:6px;font-size:14px">
  </label>
${fieldInputs}  <button type="submit" id="raven-submit" style="background:#2563eb;color:#fff;border:none;padding:10px 20px;border-radius:6px;font-size:14px;cursor:pointer;width:100%">Subscribe</button>
  <p id="raven-msg" style="display:none;margin-top:10px;font-size:13px;color:#16a34a;text-align:center"></p>
</form>
<script>
document.getElementById('raven-signup').addEventListener('submit', async function(e) {
  e.preventDefault();
  const btn = document.getElementById('raven-submit');
  const msg = document.getElementById('raven-msg');
  btn.disabled = true; btn.textContent = 'Subscribing…';
  const data = { audience_token: '${token}' };
  new FormData(this).forEach((v, k) => data[k] = v);
  try {
    const r = await fetch('${endpoint}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json();
    if (j.ok) { this.style.display = 'none'; msg.style.display = 'block'; msg.textContent = j.message === 'confirm_pending' ? 'Almost there! Check your email to confirm your subscription.' : 'Thanks for subscribing! ✓'; }
    else { btn.disabled = false; btn.textContent = 'Subscribe'; alert(j.error || 'Error, please try again.'); }
  } catch { btn.disabled = false; btn.textContent = 'Subscribe'; alert('Could not connect. Please try again.'); }
});
</script>`;
    return { html, endpoint, token };
  });

  // List failed/bounced recipients with error details
  ipcMain.handle('send:failed-contacts', (_e, sendId) => db.all(`
    SELECT sr.id, sr.status, sr.error, c.email, c.fields_json
    FROM send_recipients sr JOIN contacts c ON c.id = sr.contact_id
    WHERE sr.send_id = ? AND sr.status IN ('failed','bounced')
    ORDER BY sr.status, c.email`, sendId));

  // List queued recipients for a send (for the queue management UI)
  ipcMain.handle('send:queued-contacts', (_e, sendId) => db.all(`
    SELECT sr.id, c.email, c.fields_json
    FROM send_recipients sr JOIN contacts c ON c.id=sr.contact_id
    WHERE sr.send_id=? AND sr.status='queued'
    ORDER BY c.email LIMIT 500`, sendId)
    .map(r => ({ ...r, name: JSON.parse(r.fields_json||'{}').first_name || '' })));

  // Remove a specific contact from the send queue
  ipcMain.handle('send:remove-from-queue', (_e, recipientId) => {
    db.run("UPDATE send_recipients SET status='failed', error='Manually removed from queue' WHERE id=? AND status='queued'", recipientId);
    return true;
  });

  // Re-queue failed/bounced recipients in a send so they can be retried
  ipcMain.handle('send:retry-failed', (_e, sendId) => {
    db.run("UPDATE send_recipients SET status='queued', error=NULL WHERE send_id=? AND status='failed'", sendId);
    return true;
  });

  // Preview arbitrary HTML with first contact's merge fields substituted.
  ipcMain.handle('send:preview-content', (_e, { audienceId, html, subject, contactId }) => {
    const contact = contactId
      ? db.get('SELECT * FROM contacts WHERE id=?', contactId)
      : (audienceId ? db.get("SELECT * FROM contacts WHERE audience_id=? AND status='subscribed' LIMIT 1", audienceId) : null);
    const f = contact ? { ...JSON.parse(contact.fields_json || '{}'), email: contact.email }
      : { first_name: 'Reader', surname: 'Smith', email: 'reader@example.com' };
    // Wrap in the full email document so the preview includes the responsive media queries
    // (mobile font size / width / hide) — without this the preview can't show mobile styling.
    const { fixGjsEscaping, wrapEmailDoc } = mailer;
    const body = fixGjsEscaping(renderTemplate(html || '', f));
    return { subject: renderTemplate(subject || '', f), html: wrapEmailDoc(body, ''), contactId: contact ? contact.id : null };
  });
  // Return a lightweight list (id, email, name) of subscribed contacts for the preview picker
  ipcMain.handle('contacts:preview-list', (_e, audienceId) => db.all(
    "SELECT id, email, fields_json FROM contacts WHERE audience_id=? AND status='subscribed' ORDER BY email LIMIT 500",
    audienceId
  ).map(r => {
    const f = JSON.parse(r.fields_json || '{}');
    return { id: r.id, email: r.email, name: [f.first_name, f.surname].filter(Boolean).join(' ') || r.email };
  }));

  // Suppression list — global never-email list
  ipcMain.handle('suppression:list', () => db.all('SELECT * FROM suppressed_emails ORDER BY added_at DESC'));
  ipcMain.handle('suppression:add', (_e, emails) => {
    const ins = db.open().prepare('INSERT OR IGNORE INTO suppressed_emails(email,reason) VALUES(?,?)');
    let n = 0;
    db.open().transaction(() => {
      (Array.isArray(emails) ? emails : [emails]).forEach(({ email, reason }) => {
        if (email) { ins.run(email.trim().toLowerCase(), reason || 'manual'); n++; }
      });
    })();
    return { added: n };
  });
  ipcMain.handle('suppression:remove', (_e, email) => db.run('DELETE FROM suppressed_emails WHERE email=?', email));
  ipcMain.handle('suppression:check', (_e, email) => !!db.get('SELECT 1 FROM suppressed_emails WHERE email=?', email));
  ipcMain.handle('suppression:reasons', () => db.all("SELECT COALESCE(reason,'unsubscribe') AS reason, COUNT(*) AS n FROM suppressed_emails GROUP BY reason ORDER BY n DESC"));

  // Campaign templates — user-saved reusable templates
  ipcMain.handle('templates:list', () => db.all('SELECT id,name,description,created_at FROM campaign_templates ORDER BY name'));
  ipcMain.handle('templates:save', (_e, { id, name, description, html, design_json }) => id
    ? (db.run('UPDATE campaign_templates SET name=?,description=?,html=?,design_json=? WHERE id=?', name, description||null, html, design_json, id), id)
    : db.run('INSERT INTO campaign_templates(name,description,html,design_json) VALUES(?,?,?,?)', name, description||null, html, design_json).lastInsertRowid);
  ipcMain.handle('templates:load', (_e, id) => db.get('SELECT * FROM campaign_templates WHERE id=?', id));
  ipcMain.handle('templates:delete', (_e, id) => db.run('DELETE FROM campaign_templates WHERE id=?', id));

  ipcMain.handle('campaigns:preflight', (_e, { campaignId, tagIds }) =>
    require('./preflight').run(campaignId, tagIds || []));

  // Link checker — validates all hrefs in a campaign's HTML
  ipcMain.handle('campaigns:check-links', async (_e, campaignId) => {
    const c = db.get('SELECT html FROM campaigns WHERE id=?', campaignId);
    if (!c || !c.html) return { links: [] };
    const urls = [...new Set(
      [...(c.html.matchAll(/href="(https?:\/\/[^"]+)"/gi))].map(m => m[1]).filter(u => !u.includes('utm_'))
    )];
    const { default: https } = await import('node:https');
    const { default: http } = await import('node:http');
    const check = (url) => new Promise(resolve => {
      const mod = url.startsWith('https') ? https : http;
      const req = mod.request(url, { method: 'HEAD', timeout: 6000 }, res => {
        resolve({ url, status: res.statusCode, ok: res.statusCode < 400 });
      });
      req.on('error', () => resolve({ url, status: 0, ok: false, error: 'unreachable' }));
      req.on('timeout', () => { req.destroy(); resolve({ url, status: 0, ok: false, error: 'timeout' }); });
      req.end();
    });
    const links = await Promise.all(urls.slice(0, 20).map(check)); // cap at 20 links
    return { links };
  });

  // Fetch CSV from URL (for Google Sheets, Airtable, etc.)
  // Cross-audience contact search (for global ⌘K search)
  ipcMain.handle('contacts:global-search', (_e, q) => {
    const like = '%' + q.toLowerCase() + '%';
    return db.all(`
      SELECT c.id, c.email, c.status, c.fields_json, a.id audience_id, a.name audience_name
      FROM contacts c JOIN audiences a ON a.id = c.audience_id
      WHERE LOWER(c.email) LIKE ?
        OR LOWER(json_extract(c.fields_json, '$.first_name')) LIKE ?
        OR LOWER(json_extract(c.fields_json, '$.surname')) LIKE ?
      LIMIT 8`, like, like, like);
  });

  ipcMain.handle('contacts:fetch-url', (_e, url) => new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? require('https') : require('http');
    mod.get(url, { timeout: 15000, headers: { 'User-Agent': 'Raven/1.0' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Follow one redirect
        const rmod = res.headers.location.startsWith('https') ? require('https') : require('http');
        rmod.get(res.headers.location, { timeout: 15000 }, res2 => {
          let data = '';
          res2.on('data', d => { data += d; if (data.length > 5e6) res2.destroy(); });
          res2.on('end', () => resolve(data));
        }).on('error', reject);
        return;
      }
      let data = '';
      res.on('data', d => { data += d; if (data.length > 5e6) res.destroy(); });
      res.on('end', () => resolve(data));
    }).on('error', reject).on('timeout', function() { this.destroy(); reject(new Error('Request timed out')); });
  }));

  // Find duplicate contacts across all audiences
  // Duplicate finder. Three passes, most-certain first:
  //   exact  — same address ignoring case
  //   alias  — same Gmail mailbox written differently (dots / +tags are ignored by Gmail)
  //   name   — same person's name on two different addresses (a suggestion, not a fact)
  ipcMain.handle('contacts:find-duplicates', () => {
    const rows = db.all(`SELECT c.id, c.email, c.audience_id, c.status, c.fields_json, c.created_at,
                                a.name AS audience_name
                         FROM contacts c JOIN audiences a ON a.id=c.audience_id`);
    const fld = r => { try { return JSON.parse(r.fields_json || '{}'); } catch { return {}; } };
    const nameOf = r => {
      const f = fld(r);
      return `${(f.first_name || '').trim()} ${(f.surname || '').trim()}`.trim().toLowerCase().replace(/\s+/g, ' ');
    };
    // Gmail ignores dots and everything after a + in the mailbox part
    const canonical = (email) => {
      const [user = '', host = ''] = String(email).toLowerCase().trim().split('@');
      const h = host === 'googlemail.com' ? 'gmail.com' : host;
      const u = (h === 'gmail.com' ? user.replace(/\./g, '') : user).split('+')[0];
      return `${u}@${h}`;
    };
    const sentCount = id => (db.get(
      `SELECT COUNT(*) n FROM send_recipients WHERE contact_id=? AND status='sent'`, id) || {}).n || 0;

    const groups = [];
    const claimed = new Set();
    const collect = (keyFn, kind, confidence) => {
      const byKey = new Map();
      rows.forEach(r => {
        if (claimed.has(r.id)) return;
        const k = keyFn(r);
        if (!k) return;
        if (!byKey.has(k)) byKey.set(k, []);
        byKey.get(k).push(r);
      });
      for (const [key, members] of byKey) {
        if (members.length < 2) continue;
        members.forEach(m => claimed.add(m.id));
        groups.push({
          key, kind, confidence,
          members: members
            .map(m => ({ id: m.id, email: m.email, audience_id: m.audience_id, audience_name: m.audience_name,
                         status: m.status, name: nameOf(m) || '', created_at: m.created_at, sent: sentCount(m.id) }))
            // best record to keep first: most emails received, then oldest
            .sort((a, b) => b.sent - a.sent || String(a.created_at).localeCompare(String(b.created_at))),
        });
      }
    };
    collect(r => String(r.email).toLowerCase().trim(), 'exact', 'Same address');
    collect(r => canonical(r.email), 'alias', 'Same Gmail mailbox');
    collect(r => { const n = nameOf(r); return n && n.includes(' ') ? 'n:' + n : null; }, 'name', 'Same name, different address');
    return groups.slice(0, 300);
  });

  // Look up all contacts with a given email across all audiences
  ipcMain.handle('contacts:by-email', (_e, email) => db.all(`SELECT c.*, a.name AS audience_name FROM contacts c JOIN audiences a ON a.id=c.audience_id WHERE LOWER(c.email)=LOWER(?)`, email));

  // Merge keepId into discardId (discardId is deleted, its history moved to keepId)
  ipcMain.handle('contacts:merge', (_e, { keepId, discardId }) => {
    keepId = Number(keepId); discardId = Number(discardId);
    const keep = db.get('SELECT * FROM contacts WHERE id=?', keepId);
    const discard = db.get('SELECT * FROM contacts WHERE id=?', discardId);
    if (!keep || !discard) return { ok: false, error: 'Contact not found' };
    try {
      db.open().transaction(() => {
        // Merge fields: keep wins, fill blanks from discard
        const kf = JSON.parse(keep.fields_json || '{}');
        const df = JSON.parse(discard.fields_json || '{}');
        const merged = { ...df, ...kf };
        const notes = [keep.notes, discard.notes].filter(Boolean).join('\n').trim() || null;
        db.run('UPDATE contacts SET fields_json=?, notes=? WHERE id=?', JSON.stringify(merged), notes, keepId);
        // Reparent send history, opens, clicks, tags, automation enrollments
        db.run('UPDATE send_recipients SET contact_id=? WHERE contact_id=?', keepId, discardId);
        db.run('UPDATE automation_contacts SET contact_id=? WHERE contact_id=? AND NOT EXISTS (SELECT 1 FROM automation_contacts WHERE contact_id=? AND automation_id=automation_contacts.automation_id)', keepId, discardId, keepId);
        // Merge tags: copy tags from discard to keep
        const discardTags = db.all('SELECT tag_id FROM contact_tags WHERE contact_id=?', discardId);
        for (const { tag_id } of discardTags) {
          try { db.run('INSERT OR IGNORE INTO contact_tags(contact_id,tag_id) VALUES(?,?)', keepId, tag_id); } catch {}
        }
        db.run('DELETE FROM contacts WHERE id=?', discardId);
      })();
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  });

  // Copy contacts from one audience to another
  ipcMain.handle('contacts:copy-to-audience', (_e, { fromAudienceId, toAudienceId, filter }) => {
    const statusClause = filter === 'subscribed' ? "AND c.status='subscribed'" : '';
    const src = db.all(`SELECT email, fields_json, notes FROM contacts c WHERE c.audience_id=? ${statusClause}`, fromAudienceId);
    const ins = db.open().prepare('INSERT OR IGNORE INTO contacts(audience_id,email,status,fields_json,notes) VALUES(?,?,?,?,?)');
    let n = 0;
    db.open().transaction(() => src.forEach(c => {
      const result = ins.run(toAudienceId, c.email, 'subscribed', c.fields_json, c.notes);
      if (result.changes > 0) n++;
    }))();
    return { copied: n, skipped: src.length - n };
  });

  // Subscriber growth — returns weekly totals (last 16 weeks) for all audiences combined
  ipcMain.handle('analytics:growth', () => {
    const rows = db.all(`
      SELECT strftime('%Y-W%W', created_at) AS week,
             COUNT(*) AS new_subs,
             SUM(COUNT(*)) OVER (ORDER BY strftime('%Y-W%W', created_at)) AS running_total
      FROM contacts
      WHERE status != 'unsubscribed'
      GROUP BY week ORDER BY week`);
    // Fill in the last 16 weeks even if no subscribers
    const now = new Date();
    const weeks = [];
    for (let i = 15; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i * 7);
      const y = d.getFullYear();
      const w = String(Math.floor((d - new Date(y, 0, 1)) / 604800000) + 1).padStart(2, '0');
      weeks.push(`${y}-W${w}`);
    }
    const byWeek = Object.fromEntries(rows.map(r => [r.week, r]));
    let running = 0;
    return weeks.map(wk => {
      if (byWeek[wk]) running = byWeek[wk].running_total;
      return { week: wk, new_subs: byWeek[wk]?.new_subs || 0, total: running };
    });
  });

  ipcMain.handle('analytics:send-history', () => db.all(`
    SELECT s.id, s.started_at, s.finished_at, s.status, c.subject, c.id AS campaign_id, c.utm_campaign,
      COUNT(DISTINCT CASE WHEN sr.status='sent' THEN sr.id END) AS sent,
      COUNT(DISTINCT CASE WHEN sr.status='bounced' THEN sr.id END) AS bounced,
      COUNT(DISTINCT CASE WHEN sr.status='failed' THEN sr.id END) AS failed,
      COUNT(DISTINCT eo.send_recipient_id) AS unique_opens,
      COUNT(DISTINCT ec.send_recipient_id) AS unique_clicks
    FROM sends s
    JOIN campaigns c ON c.id=s.campaign_id
    LEFT JOIN send_recipients sr ON sr.send_id=s.id
    LEFT JOIN email_opens eo ON eo.send_recipient_id=sr.id
    LEFT JOIN email_clicks ec ON ec.send_recipient_id=sr.id
    GROUP BY s.id ORDER BY s.started_at DESC LIMIT 100`));

  ipcMain.handle('analytics:click-breakdown', (_e, campaignId) => db.all(`
    SELECT ec.url, COUNT(*) AS total, COUNT(DISTINCT ec.send_recipient_id) AS unique_count
    FROM email_clicks ec
    JOIN send_recipients sr ON sr.id = ec.send_recipient_id
    JOIN sends s ON s.id = sr.send_id
    WHERE s.campaign_id = ?
    GROUP BY ec.url ORDER BY total DESC LIMIT 20
  `, campaignId));

  ipcMain.handle('analytics:open-counts', () => {
    const rows = db.all(`
      SELECT s.campaign_id,
        COUNT(DISTINCT eo.send_recipient_id) AS unique_opens,
        COUNT(DISTINCT ec.send_recipient_id) AS unique_clicks
      FROM sends s
      LEFT JOIN send_recipients sr ON sr.send_id=s.id AND sr.status='sent'
      LEFT JOIN email_opens eo ON eo.send_recipient_id=sr.id
      LEFT JOIN email_clicks ec ON ec.send_recipient_id=sr.id
      GROUP BY s.campaign_id`);
    return Object.fromEntries(rows.map(r => [r.campaign_id, { opens: r.unique_opens||0, clicks: r.unique_clicks||0 }]));
  });

  ipcMain.handle('analytics:campaign-detail', (_e, campaignId) => {
    const campaign = db.get('SELECT id, subject, created_at FROM campaigns WHERE id=?', campaignId);
    if (!campaign) return null;
    const totals = db.get(`SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN sr.status='sent' THEN 1 ELSE 0 END) AS sent,
      SUM(CASE WHEN sr.status='failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN sr.status='bounced' THEN 1 ELSE 0 END) AS bounced,
      MIN(sr.sent_at) AS first_sent, MAX(sr.sent_at) AS last_sent,
      (SELECT COUNT(DISTINCT send_recipient_id) FROM email_opens WHERE send_recipient_id IN
        (SELECT id FROM send_recipients WHERE send_id IN (SELECT id FROM sends WHERE campaign_id=?))) AS unique_opens,
      (SELECT COUNT(DISTINCT send_recipient_id) FROM email_clicks WHERE send_recipient_id IN
        (SELECT id FROM send_recipients WHERE send_id IN (SELECT id FROM sends WHERE campaign_id=?))) AS unique_clicks
      FROM send_recipients sr JOIN sends s ON s.id=sr.send_id WHERE s.campaign_id=?`,
      campaignId, campaignId, campaignId);
    const recipients = db.all(`
      SELECT c.email, c.fields_json, sr.status, sr.sent_at, sr.error, sr.variant,
        (SELECT COUNT(*) FROM email_opens WHERE send_recipient_id=sr.id) AS opens,
        (SELECT COUNT(*) FROM email_clicks WHERE send_recipient_id=sr.id) AS clicks
      FROM send_recipients sr
      JOIN contacts c ON c.id=sr.contact_id
      JOIN sends s ON s.id=sr.send_id
      WHERE s.campaign_id=? ORDER BY sr.sent_at DESC LIMIT 1000`, campaignId)
      .map(r => ({ ...r, name: JSON.parse(r.fields_json||'{}').first_name || '' }));
    // A/B variant breakdown with open/click tracking
    const abStats = db.all(`
      SELECT sr.variant,
        COUNT(DISTINCT sr.id) AS sent,
        COUNT(DISTINCT eo.send_recipient_id) AS opens,
        COUNT(DISTINCT ec.send_recipient_id) AS clicks
      FROM send_recipients sr
      JOIN sends s ON s.id=sr.send_id
      LEFT JOIN email_opens eo ON eo.send_recipient_id=sr.id
      LEFT JOIN email_clicks ec ON ec.send_recipient_id=sr.id
      WHERE s.campaign_id=? AND sr.status='sent' AND sr.variant IS NOT NULL
      GROUP BY sr.variant`, campaignId);
    return { campaign, totals, recipients, abStats };
  });

  // Quick preview in browser — write to OS temp dir and open
  ipcMain.handle('campaigns:preview-in-browser', async (_e, campaignId) => {
    try {
      const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
      if (!c) return { ok: false, error: 'Campaign not found' };
      const contact = db.get("SELECT * FROM contacts WHERE audience_id=? LIMIT 1", c.audience_id);
      const f = contact ? { ...JSON.parse(contact.fields_json || '{}'), email: contact.email }
        : { first_name: 'Reader', surname: 'Smith', email: 'reader@example.com' };
      const { renderTemplate, appendUtm } = require('./merge');
      const { fixGjsEscaping, stripDataUris, wrapEmailDoc } = mailer;
      let bodyHtml = renderTemplate(c.html || '', f);
      const html = wrapEmailDoc(fixGjsEscaping(stripDataUris(bodyHtml)), c.preheader ? renderTemplate(c.preheader, f) : '');
      const os = require('os');
      const tmpFile = require('path').join(os.tmpdir(), `raven-preview-${campaignId}.html`);
      fs.writeFileSync(tmpFile, html, 'utf8');
      shell.openExternal('file://' + tmpFile);
      return { ok: true };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });

  // Export a campaign as a standalone HTML file (save dialog + optional browser open)
  ipcMain.handle('campaigns:export-html', async (_e, campaignId) => {
    try {
      const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
      if (!c) return { ok: false, error: 'Campaign not found' };
      const contact = db.get("SELECT * FROM contacts WHERE audience_id=? LIMIT 1", c.audience_id);
      const f = contact ? { ...JSON.parse(contact.fields_json || '{}'), email: contact.email }
        : { first_name: 'Reader', surname: 'Smith', email: 'reader@example.com' };
      const { renderTemplate, appendUtm } = require('./merge');
      const { fixGjsEscaping, stripDataUris, wrapEmailDoc } = mailer;
      let bodyHtml = renderTemplate(c.html || '', f);
      bodyHtml = appendUtm(bodyHtml, { source: 'newsletter', medium: 'email', campaign: c.utm_campaign || 'campaign' });
      const html = wrapEmailDoc(fixGjsEscaping(stripDataUris(bodyHtml)), c.preheader ? renderTemplate(c.preheader, f) : '');
      const win = getWindow();
      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        title: 'Export campaign as HTML',
        defaultPath: `${(c.subject || 'campaign').replace(/[^a-z0-9 ]/gi, '-').slice(0,40)}.html`,
        filters: [{ name: 'HTML File', extensions: ['html'] }],
      });
      if (canceled || !filePath) return { ok: false, canceled: true };
      fs.writeFileSync(filePath, html, 'utf8');
      shell.openExternal('file://' + filePath);
      return { ok: true, filePath };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  });

  // Duplicate a campaign (copy content, new ID, prepend "Copy of").
  // Best send time analysis: returns hourly open counts from all historical data
  ipcMain.handle('analytics:best-send-time', (_e, audienceId) => {
    const where = audienceId ? 'AND c.audience_id=?' : '';
    const params = audienceId ? [audienceId] : [];
    const rows = db.all(`
      SELECT CAST(strftime('%H', eo.opened_at) AS INTEGER) AS hour, COUNT(*) AS opens
      FROM email_opens eo
      JOIN send_recipients sr ON sr.id = eo.send_recipient_id
      JOIN sends s ON s.id = sr.send_id
      JOIN campaigns c ON c.id = s.campaign_id
      WHERE 1=1 ${where}
      GROUP BY hour ORDER BY hour`, ...params);
    if (!rows.length) return null;
    const best = rows.reduce((a, b) => b.opens > a.opens ? b : a);
    return { hourly: rows, bestHour: best.hour, totalOpens: rows.reduce((s,r) => s + r.opens, 0) };
  });

  // Domain delivery breakdown: group sends by email domain, show open/bounce rates
  ipcMain.handle('analytics:domain-breakdown', (_e, campaignId) => {
    const where = campaignId ? 'AND s.campaign_id=?' : '';
    const params = campaignId ? [Number(campaignId)] : [];
    const rows = db.all(`
      SELECT LOWER(SUBSTR(c.email, INSTR(c.email,'@')+1)) AS domain,
        COUNT(*) AS sent,
        SUM(CASE WHEN sr.status='bounced' THEN 1 ELSE 0 END) AS bounced,
        SUM(CASE WHEN sr.status='failed' THEN 1 ELSE 0 END) AS failed
      FROM send_recipients sr
      JOIN contacts c ON c.id=sr.contact_id
      JOIN sends s ON s.id=sr.send_id
      WHERE sr.status IN ('sent','bounced','failed') ${where}
      GROUP BY domain HAVING sent >= 2
      ORDER BY sent DESC LIMIT 30`, ...params);
    // Attach open counts per domain
    const opens = db.all(`
      SELECT LOWER(SUBSTR(c.email, INSTR(c.email,'@')+1)) AS domain, COUNT(DISTINCT eo.id) AS opens
      FROM email_opens eo
      JOIN send_recipients sr ON sr.id=eo.send_recipient_id
      JOIN contacts c ON c.id=sr.contact_id
      JOIN sends s ON s.id=sr.send_id
      WHERE 1=1 ${where}
      GROUP BY domain`, ...params);
    const openMap = Object.fromEntries(opens.map(o => [o.domain, o.opens]));
    return rows.map(r => ({ ...r, opens: openMap[r.domain] || 0 }));
  });

  // GDPR right to erasure: anonymize send history, delete contact, suppress email
  ipcMain.handle('contacts:erase', (_e, contactId) => {
    const contact = db.get('SELECT email FROM contacts WHERE id=?', contactId);
    if (!contact) return { ok: false, error: 'Contact not found' };
    db.open().transaction(() => {
      // Nullify contact_id in send history (preserve aggregate stats, remove PII)
      db.run('UPDATE send_recipients SET contact_id=NULL WHERE contact_id=?', contactId);
      // Delete contact (cascades to contact_tags, automation_contacts)
      db.run('DELETE FROM contacts WHERE id=?', contactId);
      // Suppress email to prevent future sends
      db.run("INSERT OR REPLACE INTO suppressed_emails(email,reason) VALUES(?,'gdpr-erasure')", contact.email);
    })();
    return { ok: true };
  });

  ipcMain.handle('image:verify-url', (_e, url) => new Promise(resolve => {
    const mod = url.startsWith('https') ? require('https') : require('http');
    const req = mod.request(url, { method: 'HEAD', timeout: 8000 }, res => {
      resolve({ ok: res.statusCode >= 200 && res.statusCode < 400, status: res.statusCode });
    });
    req.on('error', e => resolve({ ok: false, status: 0, error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, error: 'Timeout' }); });
    req.end();
  }));

  ipcMain.handle('image:test-ftp', async () => {
    const db_mod = require('./db');
    function gs(key) { return db_mod.get('SELECT value FROM settings WHERE key=?', key)?.value || ''; }
    const { Client } = require('basic-ftp');
    const client = new Client();
    client.ftp.verbose = false;
    try {
      await client.access({
        host: gs('ftp_host'),
        port: Number(gs('ftp_port')) || 21,
        user: gs('ftp_user'),
        password: gs('ftp_password'),
        secure: gs('ftp_secure') === 'true',
        secureOptions: { rejectUnauthorized: false },
      });
      const remotePath = (gs('ftp_remote_path') || '/').replace(/\/$/, '') || '/';
      const webRoot = (gs('ftp_web_root') || '').replace(/\/$/, '');
      await client.ensureDir(remotePath);
      const domain = (gs('ftp_public_url') || '').replace(/\/$/, '');
      const urlPath = webRoot && remotePath.startsWith(webRoot) ? remotePath.slice(webRoot.length) : remotePath;
      const safeUrlPath = urlPath.startsWith('/') ? urlPath : '/' + urlPath;
      const exampleUrl = domain ? domain + safeUrlPath + '/example.jpg' : '(set Public domain URL to see computed URL)';
      return { ok: true, msg: 'Connected to ' + gs('ftp_host') + ' · ' + remotePath + ' is accessible · Images will be served at: ' + exampleUrl };
    } catch (e) {
      return { ok: false, msg: e.message || String(e) };
    } finally { client.close(); }
  });

  // Fetch a remote image as a data URI so the renderer can draw it on a <canvas>
  // without tainting it (cross-origin images can't be read back via toDataURL).
  ipcMain.handle('image:fetch', (_e, url) => {
    const grab = (u, hops) => new Promise((resolve, reject) => {
      if (u.startsWith('data:')) return resolve(u);
      if (hops > 5) return reject(new Error('Too many redirects'));
      const mod = u.startsWith('https') ? require('https') : require('http');
      const req = mod.get(u, { timeout: 20000 }, res => {
        const loc = res.headers.location;
        if (res.statusCode >= 300 && res.statusCode < 400 && loc) {
          res.resume();
          return resolve(grab(new URL(loc, u).href, hops + 1));
        }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('Image fetch failed (HTTP ' + res.statusCode + ')')); }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          const type = (res.headers['content-type'] || 'image/jpeg').split(';')[0];
          resolve('data:' + type + ';base64,' + Buffer.concat(chunks).toString('base64'));
        });
      });
      req.on('error', e => reject(new Error(e.message)));
      req.on('timeout', () => { req.destroy(); reject(new Error('Image fetch timed out')); });
    });
    return grab(url, 0);
  });

  ipcMain.handle('image:upload', async (_e, { name, data }) => {
    const { upload } = require('./image-host');
    return upload(name, Buffer.from(data, 'base64'));
  });

  ipcMain.handle('image:list', () => {
    const { uploadsDir } = require('./image-host');
    const fs = require('fs'), path = require('path');
    const dir = uploadsDir();
    const base = (db.get("SELECT value FROM settings WHERE key='img_public_url'")?.value || '').replace(/\/$/, '');
    return fs.readdirSync(dir).filter(f => /\.(jpe?g|png|gif|webp|svg)$/i.test(f)).map(f => ({
      name: f,
      url: base ? base + '/img/' + f : null,
      size: fs.statSync(path.join(dir, f)).size,
    }));
  });

  ipcMain.handle('campaigns:duplicate', (_e, id) => {
    const c = db.get('SELECT * FROM campaigns WHERE id=?', id);
    if (!c) return null;
    return Number(db.run(
      'INSERT INTO campaigns(account_id,audience_id,subject,subject_b,preheader,design_json,html,utm_campaign) VALUES(?,?,?,?,?,?,?,?)',
      c.account_id, c.audience_id, `Copy of ${c.subject || '(untitled)'}`,
      c.subject_b, c.preheader, c.design_json, c.html, c.utm_campaign,
    ).lastInsertRowid);
  });

  // ── Hosted signup forms ──────────────────────────────────────────────────────
  ipcMain.handle('signup:list', () => db.all(
    'SELECT s.*, a.name AS audience_name, (SELECT COUNT(*) FROM contacts c WHERE c.audience_id=s.audience_id) AS audience_count FROM signup_forms s LEFT JOIN audiences a ON a.id=s.audience_id ORDER BY s.created_at DESC'));

  ipcMain.handle('signup:save', (_e, f) => {
    const slugify = s => (String(s || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'form');
    const tags_json = JSON.stringify((f.tagIds || []).map(Number));
    const fields_json = JSON.stringify(f.fields || []);
    if (f.id) {
      db.run('UPDATE signup_forms SET name=?, audience_id=?, tags_json=?, fields_json=?, heading=?, subheading=?, button_text=?, thanks=?, accent=? WHERE id=?',
        f.name, f.audienceId, tags_json, fields_json, f.heading || null, f.subheading || null, f.button_text || null, f.thanks || null, f.accent || null, f.id);
      return db.get('SELECT * FROM signup_forms WHERE id=?', f.id);
    }
    let base = slugify(f.name), slug = base, n = 1;
    while (db.get('SELECT 1 FROM signup_forms WHERE slug=?', slug)) slug = base + '-' + (++n);
    const id = db.run('INSERT INTO signup_forms(audience_id,name,slug,tags_json,fields_json,heading,subheading,button_text,thanks,accent) VALUES(?,?,?,?,?,?,?,?,?,?)',
      f.audienceId, f.name, slug, tags_json, fields_json, f.heading || null, f.subheading || null, f.button_text || null, f.thanks || null, f.accent || null).lastInsertRowid;
    return db.get('SELECT * FROM signup_forms WHERE id=?', id);
  });

  ipcMain.handle('signup:delete', (_e, id) => db.run('DELETE FROM signup_forms WHERE id=?', id));

  ipcMain.handle('signup:publish', async (_e, id) => {
    const form = db.get('SELECT * FROM signup_forms WHERE id=?', id);
    if (!form) throw new Error('Form not found.');
    return signup.publish(form, signupFieldDefs(form));
  });

  ipcMain.handle('signup:sync', async () => {
    const r = await signup.sync();
    const byAud = {};
    (r.newContacts || []).forEach(c => { (byAud[c.audienceId] = byAud[c.audienceId] || []).push(c.id); });
    for (const aid of Object.keys(byAud)) {
      try {
        const welcome = db.get("SELECT id FROM campaigns WHERE audience_id=? AND trigger_type='welcome' AND status='draft' LIMIT 1", Number(aid));
        if (welcome) queueWelcomeSend(welcome.id, byAud[aid]);
      } catch {}
    }
    return { imported: r.imported, total: r.total };
  });
}
module.exports = { registerIpc };
