const nodemailer = require('nodemailer');
const db = require('./db');
const { decrypt } = require('./crypto');
const { renderTemplate, appendUtm } = require('./merge');
const { delayForRate } = require('./throttle');
// Lazy-loaded to avoid circular dependency (unsub-server may require mailer)
const getUnsubServer = () => require('./unsub-server');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const PERMANENT = /^5\d\d/;

// A 5xx means "don't retry this message". It does NOT always mean "this address is dead".
// Suppressing the contact on a message-level rejection (too big, flagged as spam, bad
// sender config) would delete a perfectly good subscriber over a problem with the email —
// and it would do it to everyone on the list at once. So only address-level failures
// suppress; everything else is recorded as a plain failure to retry later.
const ADDRESS_DEAD = /\b5\.1\.[0136]\b|\b5\.4\.[14]\b|\b5\.2\.1\b|unknown user|user unknown|no such user|does not exist|doesn'?t exist|recipient (address )?rejected|invalid recipient|mailbox (is )?unavailable|no mailbox|address rejected|user not found/i;
const MESSAGE_LEVEL = /\b5\.[37]\.\d\b|\b5\.2\.[23]\b|message too large|size limit|quota|mailbox full|spam|blocked|blacklist|policy|rate limit|too many/i;

// Returns 'dead' (suppress the address), 'soft' (retry later), or 'unknown'.
function classifyFailure(err) {
  const code = String(err.responseCode || '');
  const text = `${err.response || ''} ${err.message || ''}`;
  if (!PERMANENT.test(code)) return 'soft';         // 4xx / connection problems
  if (MESSAGE_LEVEL.test(text)) return 'soft';      // 5xx, but about the message not the person
  if (ADDRESS_DEAD.test(text)) return 'dead';
  if (/^(550|551|553)$/.test(code)) return 'dead';  // classic bad-recipient codes
  return 'unknown';                                 // 5xx we can't attribute — don't suppress
}
const active = new Map(); // sendId -> { paused }

// Strip HTML tags to generate a plain-text MIME part (improves deliverability).
function htmlToText(html) {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|tr|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n').trim();
}

// GrapesJS text components occasionally serialise child tags as HTML entities
// (e.g. &lt;img ...&gt;). Reverse that for the small set of inline/media tags.
const ESCAPED_TAG_RE = /&lt;(\/?(?:img|a\b|br|strong|em|b|i|span|hr)(?:[^&]|&amp;)*?)&gt;/gi;
function fixGjsEscaping(html) { return String(html).replace(ESCAPED_TAG_RE, '<$1>'); }

// Gmail and most clients block data: URI images — strip them so the rest of
// the email renders rather than dumping megabytes of base64 text.
function stripDataUris(html) {
  return String(html).replace(/\bsrc="data:[^"]+"/gi, 'src="" data-blocked="data-uri"');
}

// Unsubscribe footer injected at the bottom of every send (CAN-SPAM / GDPR courtesy).
const unsubFooter = (fromEmail, contactEmail, customText, unsubUrl, address) => {
  const line = customText || 'You received this because you subscribed to our mailing list.';
  const href = unsubUrl
    ? unsubUrl.replace('{{email}}', encodeURIComponent(contactEmail))
    : `mailto:${fromEmail}?subject=${encodeURIComponent('Unsubscribe: ' + contactEmail)}`;
  const addrLine = address ? `<p style="margin:0 0 4px">${String(address).replace(/</g,'&lt;').replace(/>/g,'&gt;')}</p>` : '';
  return `<div style="text-align:center;padding:24px 16px 16px;border-top:1px solid #e2e2e6;margin-top:24px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#86868b;line-height:1.6">
    <p style="margin:0 0 6px">${line}</p>
    ${addrLine}<a href="${href}" style="color:#86868b;text-decoration:underline">Unsubscribe</a>
  </div>`;
};

// Wrap body HTML in a full, standards-compliant email document with responsive
// CSS and proper charset declaration (fixes emoji rendering and mobile layout).
function wrapEmailDoc(bodyHtml, preheader) {
  const pre = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;opacity:0;color:transparent;font-size:1px;line-height:1px">${preheader}${'&nbsp;&zwnj;'.repeat(40)}</div>`
    : '';
  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title></title>
<style type="text/css">
body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
img{border:0;height:auto;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
table{border-collapse:collapse}
@media only screen and (max-width:600px){
  .em-container{width:100%!important}
  img{max-width:100%!important;height:auto!important}
  .em-mobile-hide{display:none!important}
  .em-mobile-full{width:100%!important;display:block!important}
  .em-text{font-size:16px!important;line-height:1.6!important}
  td{padding-left:16px!important;padding-right:16px!important}
  /* Raven responsive class system — set in editor Mobile tab */
  .dx-m-hide{display:none!important}
  .dx-m-show{display:block!important}
  .dx-m-full{width:100%!important;max-width:100%!important;display:block!important}
  .dx-m-center{text-align:center!important}
  .dx-m-fs-12{font-size:12px!important;line-height:1.5!important}
  .dx-m-fs-14{font-size:14px!important;line-height:1.55!important}
  .dx-m-fs-16{font-size:16px!important;line-height:1.6!important}
  .dx-m-fs-18{font-size:18px!important;line-height:1.6!important}
  .dx-m-fs-20{font-size:20px!important;line-height:1.55!important}
  .dx-m-fs-22{font-size:22px!important;line-height:1.5!important}
  .dx-m-fs-24{font-size:24px!important;line-height:1.45!important}
  .dx-m-fs-26{font-size:26px!important;line-height:1.4!important}
  .dx-m-fs-28{font-size:28px!important;line-height:1.4!important}
  .dx-m-fs-30{font-size:30px!important;line-height:1.35!important}
  .dx-m-fs-32{font-size:32px!important;line-height:1.35!important}
  .dx-m-fs-36{font-size:36px!important;line-height:1.3!important}
  .dx-m-fs-40{font-size:40px!important;line-height:1.25!important}
  .dx-m-fs-48{font-size:48px!important;line-height:1.2!important}
  .dx-m-w-25{width:25%!important;max-width:25%!important}
  .dx-m-w-33{width:33%!important;max-width:33%!important}
  .dx-m-w-50{width:50%!important;max-width:50%!important}
  .dx-m-w-75{width:75%!important;max-width:75%!important}
  .dx-m-w-100{width:100%!important;max-width:100%!important;display:block!important}
}
</style>
</head>
<body style="margin:0;padding:0">
${pre}
${bodyHtml}
</body>
</html>`;
}

function transportFor(a) {
  const port = Number(a.smtp_port) || 587;
  // Port-authoritative TLS to prevent WRONG_VERSION_NUMBER errors:
  // 465 = implicit TLS (SMTPS), 587/25/2525 = STARTTLS
  let secure;
  if (port === 465) secure = true;
  else if (port === 587 || port === 25 || port === 2525) secure = false;
  else secure = a.smtp_secure === 'ssl'; // unusual port → trust dropdown
  return nodemailer.createTransport({
    host: (a.smtp_host || '').trim(), port, secure,
    requireTLS: !secure && a.smtp_secure !== 'none',
    auth: a.smtp_user ? { user: a.smtp_user, pass: decrypt(a.smtp_pass_enc) } : undefined,
    connectionTimeout: 12000, greetingTimeout: 12000, socketTimeout: 25000,
  });
}

async function sendConfirmationEmail(account, toEmail, confirmLink, listName) {
  const tx = transportFor(account);
  const subject = `Please confirm your subscription to ${listName}`;
  const html = wrapEmailDoc(`<div style="max-width:500px;margin:40px auto;font-family:Arial,sans-serif">
    <h2 style="color:#1d1d1f">Confirm your subscription</h2>
    <p style="color:#374151;line-height:1.6">Thanks for signing up! Click the button below to confirm your email address and complete your subscription to <strong>${listName}</strong>.</p>
    <p style="text-align:center;margin:32px 0">
      <a href="${confirmLink}" style="background:#1d1d1f;color:#fff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block">Confirm subscription</a>
    </p>
    <p style="color:#86868b;font-size:13px">Or copy this link: <a href="${confirmLink}" style="color:#0369a1">${confirmLink}</a></p>
    <p style="color:#86868b;font-size:12px">If you didn't sign up, you can safely ignore this email.</p>
  </div>`, '');
  const text = `Please confirm your subscription to ${listName}\n\nClick here to confirm:\n${confirmLink}\n\nIf you didn't sign up, ignore this email.`;
  await tx.sendMail({ from: `"${account.from_name}" <${account.from_email}>`, to: toEmail, subject, html, text });
}

async function verify(accountId) {
  const a = db.get('SELECT * FROM accounts WHERE id=?', accountId);
  if (!a) throw new Error('Account not found');
  try { await transportFor(a).verify(); return true; }
  catch (e) {
    const parts = [e.code, e.responseCode, (e.message || '').split('\n')[0]].filter(Boolean);
    const err = new Error(parts.join(' · ') || String(e));
    err.detail = e; throw err;
  }
}

const fields = (c) => { try { return JSON.parse(c.fields_json || '{}'); } catch { return {}; } };

// Build SQL clauses for field-value rules: [{key, op, value}]
// Supported ops: eq, neq, contains, starts, empty, notempty
function fieldRuleClause(rules = []) {
  if (!rules.length) return { clause: '', params: [] };
  const parts = [];
  const params = [];
  for (const { key, op, value } of rules) {
    const jpath = `json_extract(fields_json, '$.${key.replace(/'/g, '')}')`;
    if (op === 'eq') { parts.push(`LOWER(COALESCE(${jpath},''))=LOWER(?)`); params.push(value); }
    else if (op === 'neq') { parts.push(`LOWER(COALESCE(${jpath},''))!=LOWER(?)`); params.push(value); }
    else if (op === 'contains') { parts.push(`LOWER(COALESCE(${jpath},'')) LIKE ?`); params.push('%' + value.toLowerCase() + '%'); }
    else if (op === 'starts') { parts.push(`LOWER(COALESCE(${jpath},'')) LIKE ?`); params.push(value.toLowerCase() + '%'); }
    else if (op === 'empty') { parts.push(`(${jpath} IS NULL OR ${jpath}='')`); }
    else if (op === 'notempty') { parts.push(`(${jpath} IS NOT NULL AND ${jpath}!='')`); }
  }
  return { clause: parts.length ? `AND (${parts.join(' AND ')})` : '', params };
}

async function start(campaignId, emit, tagIds = [], fieldRules = []) {
  const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
  if (!c) throw new Error('Campaign not found');
  let send = db.get("SELECT * FROM sends WHERE campaign_id=? AND status IN ('queued','sending','paused') ORDER BY id DESC", campaignId);
  if (!send) {
    const { clause: frClause, params: frParams } = fieldRuleClause(fieldRules);
    const create = db.open().transaction((cid, audienceId) => {
      const sendId = db.run("INSERT INTO sends(campaign_id, started_at, status) VALUES(?, datetime('now'), 'sending')", cid).lastInsertRowid;
      const tagClause = tagIds.length > 0
        ? `AND id IN (SELECT contact_id FROM contact_tags WHERE tag_id IN (${tagIds.map(() => '?').join(',')}))`
        : '';
      const recipients = db.all(
        `SELECT id FROM contacts WHERE audience_id=? AND status='subscribed'
           AND id NOT IN (SELECT sr.contact_id FROM send_recipients sr
                          JOIN sends s ON s.id=sr.send_id
                          WHERE s.campaign_id=? AND sr.status IN ('sent','queued','sending'))
           ${tagClause} ${frClause}`,
        audienceId, cid, ...tagIds, ...frParams);
      const ins = db.open().prepare('INSERT INTO send_recipients(send_id, contact_id) VALUES(?, ?)');
      recipients.forEach(r => ins.run(sendId, r.id));
      return sendId;
    });
    send = db.get('SELECT * FROM sends WHERE id=?', create(campaignId, c.audience_id));
  }
  kickoff(send.id, emit);
  return statusFor(campaignId);
}

// Staggered multi-tag send: stage 0 (first tag) goes out now; later tags are scheduled at
// increasing delays and released by startScheduled(). Dedup in start() keeps overlaps single-send.
// A final stage with tag_id NULL means "everyone else in the audience": start() with no tag
// filter already excludes anyone sent/queued in an earlier stage, so nobody is emailed twice.
function startStaggered(campaignId, tagIds, delayHours, includeRest, emit) {
  const ids = (tagIds || []).map(Number).filter(Boolean);
  if (!ids.length) throw new Error('Pick at least one tag.');
  if (ids.length < 2 && !includeRest) throw new Error('Pick a second tag, or tick "then everyone else".');
  const hrs = Math.max(0, Number(delayHours) || 0);
  const stages = includeRest ? [...ids, null] : ids;
  db.run('DELETE FROM staggered_sends WHERE campaign_id=?', campaignId); // clear any prior schedule
  const ins = db.open().prepare("INSERT INTO staggered_sends(campaign_id,tag_id,stage,run_at,status) VALUES(?,?,?,datetime('now', ?),?)");
  db.open().transaction(() => stages.forEach((tid, i) => {
    const mins = Math.round(i * hrs * 60);
    ins.run(campaignId, tid, i, `+${mins} minutes`, i === 0 ? 'done' : 'pending');
  }))();
  start(campaignId, emit, [ids[0]]).catch(() => {}); // fire the first stage immediately
  return { stages: stages.length, delayHours: hrs, includeRest: !!includeRest, current: statusFor(campaignId) };
}

function resume(sendId, emit) {
  const send = db.get('SELECT * FROM sends WHERE id=?', sendId);
  kickoff(sendId, emit);
  return send ? statusFor(send.campaign_id) : null;
}

function kickoff(sendId, emit) {
  if (active.has(sendId)) return;
  active.set(sendId, { paused: false });
  run(sendId, emit)
    .catch((err) => {
      db.run("UPDATE sends SET status='error', finished_at=datetime('now') WHERE id=?", sendId);
      const s = db.get('SELECT campaign_id FROM sends WHERE id=?', sendId);
      if (emit && s) emit({ ...statusFor(s.campaign_id), error: String(err && err.message || err) });
    })
    .finally(() => active.delete(sendId));
}

async function run(sendId, emit) {
  db.run("UPDATE sends SET status='sending' WHERE id=?", sendId);
  const send = db.get('SELECT * FROM sends WHERE id=?', sendId);
  const c = db.get('SELECT * FROM campaigns WHERE id=?', send.campaign_id);
  const account = db.get('SELECT * FROM accounts WHERE id=?', c.account_id);
  if (!account) throw new Error('Campaign has no sending account');
  const settings = Object.fromEntries(db.all('SELECT key,value FROM settings').map(r => [r.key, r.value]));
  const delay = delayForRate(Number(settings.rate_per_hour || 0));
  const tx = transportFor(account);
  const queued = db.all("SELECT * FROM send_recipients WHERE send_id=? AND status='queued'", sendId);
  const includeFooter = settings.include_unsubscribe_footer !== 'false'; // default on

  for (const r of queued) {
    if (active.get(sendId)?.paused) { db.run("UPDATE sends SET status='paused' WHERE id=?", sendId); return; }
    // Send window check — pause if outside start/end time
    if (settings.send_window_start && settings.send_window_end) {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      if (hhmm < settings.send_window_start || hhmm >= settings.send_window_end) {
        db.run("UPDATE sends SET status='paused' WHERE id=?", sendId);
        if (emit) emit(statusFor(c.id));
        return;
      }
    }
    const contact = db.get('SELECT * FROM contacts WHERE id=?', r.contact_id);
    if (!contact) { db.run("UPDATE send_recipients SET status='failed', error='contact missing' WHERE id=?", r.id); continue; }
    // Skip suppressed emails
    if (db.get('SELECT 1 FROM suppressed_emails WHERE email=?', contact.email)) {
      db.run("UPDATE send_recipients SET status='failed', error='suppressed' WHERE id=?", r.id); continue;
    }
    // Frequency cap check
    const freqMax = Number(settings.freq_cap_max || 0);
    const freqDays = Number(settings.freq_cap_days || 7);
    if (freqMax > 0) {
      const recent = db.get(
        "SELECT COUNT(*) n FROM send_recipients sr JOIN sends s ON s.id=sr.send_id WHERE sr.contact_id=? AND sr.status='sent' AND sr.sent_at > datetime('now', ?)",
        r.contact_id, `-${freqDays} days`
      );
      if ((recent?.n || 0) >= freqMax) {
        db.run("UPDATE send_recipients SET status='failed', error='frequency cap' WHERE id=?", r.id); continue;
      }
    }
    const f = { ...fields(contact), email: contact.email, archive_url: getUnsubServer().archiveUrl(c.id), resubscribe_url: getUnsubServer().resubscribeUrl(contact.email) };
    const contactTags = db.all('SELECT t.name FROM tags t JOIN contact_tags ct ON ct.tag_id=t.id WHERE ct.contact_id=?', contact.id).map(t => t.name);

    let bodyHtml = renderTemplate(c.html || '', f, {}, { tags: contactTags });
    bodyHtml = appendUtm(bodyHtml, {
      source: settings.utm_source || 'newsletter',
      medium: 'email',
      campaign: c.utm_campaign || ('campaign-' + c.id),
    });
    // An unsubscribe link recipients can't open is worse than no link: it breaks the
    // one-click requirement Gmail and Yahoo now enforce. Fall back to a mailto, which
    // works from any inbox and is valid in List-Unsubscribe.
    const senderAddr = c.from_email_override || account.from_email;
    const publicUnsub = settings.unsubscribe_url
      || (getUnsubServer().isPublic() ? getUnsubServer().unsubUrl(contact.email) : null);
    const unsubFallback = `mailto:${senderAddr}?subject=${encodeURIComponent('Unsubscribe')}`;
    if (includeFooter) {
      const effectiveUnsubUrl = publicUnsub || unsubFallback;
      bodyHtml += unsubFooter(account.from_email, contact.email, settings.footer_text || '', effectiveUnsubUrl, settings.footer_address || '');
    }

    const preheader = c.preheader ? renderTemplate(c.preheader, f) : '';
    // Fix any GrapesJS escaping artifacts, strip data: URIs, wrap in full email doc
    // Tracking rewrites every link to point at our own server. That server is on
    // localhost unless a public base URL is configured — and a localhost link is dead
    // for everyone except this Mac. Losing open/click stats is survivable; sending a
    // newsletter whose buttons go nowhere is not. So: no public base, no rewriting.
    const trackingEnabled = settings.track_opens !== 'false' && getUnsubServer().isPublic();
    let html = wrapEmailDoc(fixGjsEscaping(stripDataUris(bodyHtml)), preheader);
    if (trackingEnabled) {
      // Wrap external links for click tracking (skip localhost and mailto)
      html = html.replace(/href="(https?:\/\/(?!localhost[:/])[^"]+)"/gi, (_, u) =>
        `href="${getUnsubServer().trackClickUrl(r.id, u)}"`);
      // Inject open tracking pixel before </body>
      const pixel = `<img src="${getUnsubServer().trackPixelUrl(r.id)}" width="1" height="1" border="0" alt="" style="display:none;max-height:0;overflow:hidden;mso-hide:all" />`;
      html = html.includes('</body>') ? html.replace('</body>', pixel + '\n</body>') : html + pixel;
    }
    // Belt and braces: if a localhost URL reached the HTML by any other route, unwrap it
    // back to the real destination rather than mail a broken link.
    html = html.replace(/href="https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/t\/c\?[^"]*?[?&]u=([^"&]+)[^"]*"/gi,
      (_, u) => `href="${decodeURIComponent(u).replace(/"/g, '&quot;')}"`);
    html = html.replace(/<img[^>]+src="https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/t\/o\?[^"]*"[^>]*>/gi, '');
    const text = htmlToText(bodyHtml);
    const useB = c.subject_b && (r.contact_id % 2 === 1);
    const variant = useB ? 'B' : 'A';
    const subject = renderTemplate(useB ? c.subject_b : (c.subject || ''), f);

    try {
      const unsubHref = settings.unsubscribe_url
        ? settings.unsubscribe_url.replace('{{email}}', encodeURIComponent(contact.email))
        : (publicUnsub || unsubFallback);
      // One-Click only applies to an https endpoint that can accept the POST. Claiming it
      // for a mailto: makes Gmail's checks fail, so only send that header when it's true.
      const oneClick = /^https:\/\//i.test(unsubHref);
      await sendWithRetry(tx, {
        from: `"${c.from_name_override || account.from_name}" <${c.from_email_override || account.from_email}>`,
        ...(account.reply_to ? { replyTo: account.reply_to } : {}),
        to: contact.email, subject, html, text,
        headers: {
          'List-Unsubscribe': `<${unsubHref}>`,
          ...(oneClick ? { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {}),
          'Precedence': 'bulk',
          'X-Mailer': 'Raven',
        },
      });
      db.run("UPDATE send_recipients SET status='sent', sent_at=datetime('now'), variant=? WHERE id=?", variant, r.id);
    } catch (e) {
      const verdict = classifyFailure(e);
      db.run('UPDATE send_recipients SET status=?, error=? WHERE id=?',
        verdict === 'dead' ? 'bounced' : 'failed', String(e.message || e), r.id);
      if (verdict === 'dead') {
        db.run("UPDATE contacts SET status='bounced' WHERE id=?", contact.id);
        db.run("INSERT OR IGNORE INTO suppressed_emails(email,reason) VALUES(?,'bounce')", contact.email);
      } else {
        // Repeated soft failures across separate campaigns are a dead address in slow
        // motion — three strikes and it stops costing us reputation.
        const strikes = db.get(
          `SELECT COUNT(DISTINCT s.campaign_id) n FROM send_recipients sr
             JOIN sends s ON s.id=sr.send_id
            WHERE sr.contact_id=? AND sr.status IN ('failed','bounced')`, contact.id);
        if (strikes && strikes.n >= 3) {
          db.run("UPDATE contacts SET status='bounced' WHERE id=?", contact.id);
          db.run("INSERT OR IGNORE INTO suppressed_emails(email,reason) VALUES(?,'repeated-failure')", contact.email);
        }
      }
    }
    if (emit) emit(statusFor(c.id));
    if (delay && r.id !== queued[queued.length - 1].id) await sleep(delay);
  }
  db.run("UPDATE sends SET status='done', finished_at=datetime('now') WHERE id=?", sendId);
  db.run("UPDATE campaigns SET status='sent', last_sent_at=datetime('now') WHERE id=?", c.id);
  if (emit) emit(statusFor(c.id));
  // Post-send notification email
  try {
    const notifyEmail = settings.notify_email;
    if (notifyEmail && notifyEmail.includes('@')) {
      const st = statusFor(c.id);
      const body = `Campaign "${c.subject}" finished sending.\n\nSent: ${st.sent}\nFailed: ${st.failed}\nBounced: ${st.bounced}\nTotal recipients: ${st.total}`;
      await sendWithRetry(tx, {
        from: `"${account.from_name}" <${account.from_email}>`,
        to: notifyEmail,
        subject: `[Raven] "${c.subject}" — send complete`,
        text: body,
        html: `<pre style="font-family:sans-serif;white-space:pre-wrap">${body}</pre>`,
      });
    }
  } catch {}
  return statusFor(c.id);
}

async function sendWithRetry(tx, msg, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try { return await tx.sendMail(msg); }
    catch (e) { if (PERMANENT.test(String(e.responseCode || '')) || i === attempts - 1) throw e; await sleep(1000 * Math.pow(2, i)); }
  }
}

function pause(sendId) { const s = active.get(sendId); if (s) s.paused = true; }

function statusFor(campaignId) {
  const send = db.get('SELECT * FROM sends WHERE campaign_id=? ORDER BY id DESC', campaignId);
  if (!send) return { sendId: null, status: 'none', total: 0, sent: 0, failed: 0, bounced: 0, queued: 0, sentA: 0, sentB: 0 };
  const rows = db.all('SELECT status, COUNT(*) n FROM send_recipients WHERE send_id=? GROUP BY status', send.id);
  const by = Object.fromEntries(rows.map(r => [r.status, r.n]));
  const total = rows.reduce((s, r) => s + r.n, 0);
  const ab = db.all("SELECT variant, COUNT(*) n FROM send_recipients WHERE send_id=? AND status='sent' GROUP BY variant", send.id);
  const byVariant = Object.fromEntries(ab.map(r => [r.variant || 'A', r.n]));
  return { sendId: send.id, status: send.status, total, sent: by.sent || 0, failed: by.failed || 0, bounced: by.bounced || 0, queued: by.queued || 0, sentA: byVariant.A || 0, sentB: byVariant.B || 0 };
}

function resumableSends() { return db.all("SELECT * FROM sends WHERE status='sending'"); }

function campaignStats(campaignId, tagIds = [], fieldRules = []) {
  const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
  if (!c) return { audienceTotal: 0, alreadySent: 0, newCount: 0, current: statusFor(campaignId) };
  const tagClause = tagIds.length > 0
    ? `AND id IN (SELECT contact_id FROM contact_tags WHERE tag_id IN (${tagIds.map(() => '?').join(',')}))`
    : '';
  const { clause: frClause, params: frParams } = fieldRuleClause(fieldRules);
  const audienceTotal = db.get(
    `SELECT COUNT(*) n FROM contacts WHERE audience_id=? AND status='subscribed' ${tagClause} ${frClause}`,
    c.audience_id, ...tagIds, ...frParams).n;
  const alreadySent = db.get(
    `SELECT COUNT(DISTINCT sr.contact_id) n FROM send_recipients sr
       JOIN sends s ON s.id=sr.send_id WHERE s.campaign_id=? AND sr.status='sent'`, campaignId).n;
  const newCount = db.get(
    `SELECT COUNT(*) n FROM contacts WHERE audience_id=? AND status='subscribed'
       AND id NOT IN (SELECT sr.contact_id FROM send_recipients sr
                      JOIN sends s ON s.id=sr.send_id WHERE s.campaign_id=? AND sr.status='sent')
       ${tagClause} ${frClause}`,
    c.audience_id, campaignId, ...tagIds, ...frParams).n;
  return { audienceTotal, alreadySent, newCount, current: statusFor(campaignId) };
}

// Fetch RSS feed, check for new items, and trigger a send if new content found.
function fetchRssFeed(campaign, emit) {
  const url = campaign.rss_url;
  const mod = url.startsWith('https') ? require('https') : require('http');
  mod.get(url, { timeout: 10000 }, res => {
    let xml = '';
    res.on('data', d => { xml += d; if (xml.length > 500000) res.destroy(); });
    res.on('end', () => {
      try {
        const items = [...xml.matchAll(/<item[^>]*>([\s\S]*?)<\/item>/gi)].map(m => m[1]);
        if (!items.length) return;
        const val = tag => { const m = items[0].match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`,'i')); return m ? m[1].trim() : ''; };
        const guid = val('guid') || val('link') || val('title');
        if (!guid || guid === campaign.rss_last_guid) return;
        // New item found — update campaign subject/html and send
        const title = val('title').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
        const body = val('content:encoded') || val('description') || '';
        const link = val('link');
        const pubDate = val('pubDate');
        const newSubject = title || campaign.subject;
        const articleHtml = body
          ? `<table width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:24px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">${body}${link ? `<p style="margin-top:20px"><a href="${link}" style="background:#2563eb;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">Read more →</a></p>` : ''}</td></tr></table>`
          : `<p style="font-family:Arial,sans-serif;font-size:16px">New post: <a href="${link}">${title}</a></p>`;
        const existingC = db.get('SELECT * FROM campaigns WHERE id=?', campaign.id);
        const newHtml = wrapEmailDoc(articleHtml);
        db.run('UPDATE campaigns SET subject=?, html=?, rss_last_guid=? WHERE id=?', newSubject, existingC.html ? existingC.html.replace(/<body[^>]*>[\s\S]*?<\/body>/i, `<body>${articleHtml}</body>`) : newHtml, guid, campaign.id);
        start(campaign.id, emit).catch(() => {});
      } catch {}
    });
  }).on('error', () => {}).on('timeout', function() { this.destroy(); });
}

// Fire any campaigns whose scheduled_at has passed, and resume window-paused sends.
function startScheduled(emit) {
  const due = db.all("SELECT id FROM campaigns WHERE status='draft' AND scheduled_at IS NOT NULL AND scheduled_at <= datetime('now')");
  due.forEach(c => { db.run("UPDATE campaigns SET scheduled_at=NULL WHERE id=?", c.id); start(c.id, emit).catch(() => {}); });
  // Staggered multi-tag sends: release each due stage (tag) in turn. Dedup in start() ensures a
  // contact in an earlier tag isn't sent again in a later stage.
  const dueStages = db.all("SELECT * FROM staggered_sends WHERE status='pending' AND run_at <= datetime('now') ORDER BY run_at, stage");
  dueStages.forEach(st => {
    db.run("UPDATE staggered_sends SET status='done' WHERE id=?", st.id);
    start(st.campaign_id, emit, st.tag_id ? [st.tag_id] : []).catch(() => {}); // null tag = everyone else
  });
  // Kick off queued welcome/trigger sends (created by queueWelcomeSend in ipc.js)
  const queuedTriggers = db.all("SELECT s.id FROM sends s JOIN campaigns c ON c.id=s.campaign_id WHERE s.status='queued' AND c.trigger_type IS NOT NULL");
  queuedTriggers.forEach(s => { if (!active.has(s.id)) resume(s.id, emit); });
  // Process automation drip steps
  try {
    const dueAC = db.all(`
      SELECT ac.id, ac.automation_id, ac.contact_id, ac.current_step
      FROM automation_contacts ac
      JOIN automations a ON a.id = ac.automation_id
      WHERE ac.status = 'active' AND ac.next_send_at <= datetime('now') AND a.status = 'active'`);
    // Group by (automation_id, current_step) to batch into one send per campaign
    const groups = {};
    dueAC.forEach(ac => { const k = `${ac.automation_id}:${ac.current_step}`; (groups[k] ||= []).push(ac); });
    for (const [key, contacts] of Object.entries(groups)) {
      const [automationId, stepPos] = key.split(':').map(Number);
      const step = db.get('SELECT * FROM automation_steps WHERE automation_id=? AND position=?', automationId, stepPos);
      if (!step) { db.open().transaction(() => contacts.forEach(ac => db.run("UPDATE automation_contacts SET status='completed' WHERE id=?", ac.id)))(); continue; }
      // Create a dedicated send for this batch
      const sendId = db.run("INSERT INTO sends(campaign_id, started_at, status) VALUES(?, datetime('now'), 'queued')", step.campaign_id).lastInsertRowid;
      const ins = db.open().prepare('INSERT INTO send_recipients(send_id, contact_id) VALUES(?,?)');
      db.open().transaction(() => contacts.forEach(ac => ins.run(sendId, ac.contact_id)))();
      kickoff(sendId, null); // silent send
      // Advance contacts to next step
      const nextStep = db.get('SELECT * FROM automation_steps WHERE automation_id=? AND position>? ORDER BY position LIMIT 1', automationId, stepPos);
      db.open().transaction(() => contacts.forEach(ac => {
        if (nextStep) {
          const mod = nextStep.delay_days > 0 ? `+${nextStep.delay_days} days` : '+0 seconds';
          db.run("UPDATE automation_contacts SET current_step=?, next_send_at=datetime('now',?) WHERE id=?", nextStep.position, mod, ac.id);
        } else {
          db.run("UPDATE automation_contacts SET status='completed' WHERE id=?", ac.id);
        }
      }))();
    }
  } catch {}
  // Inactivity-based automation enrollment: enroll contacts who haven't opened in N days
  try {
    const inactiveAutos = db.all("SELECT * FROM automations WHERE trigger='inactivity' AND status='active'");
    for (const auto of inactiveAutos) {
      const firstStep = db.get('SELECT * FROM automation_steps WHERE automation_id=? ORDER BY position LIMIT 1', auto.id);
      if (!firstStep) continue;
      const days = auto.inactivity_days || 90;
      // Find subscribed contacts with at least one send but no opens in the last N days, not already enrolled
      const toEnroll = db.all(`
        SELECT DISTINCT c.id
        FROM contacts c
        WHERE c.audience_id = ? AND c.status = 'subscribed'
          AND (SELECT COUNT(*) FROM send_recipients sr WHERE sr.contact_id = c.id AND sr.status = 'sent') > 0
          AND (SELECT COUNT(*) FROM email_opens eo JOIN send_recipients sr2 ON sr2.id = eo.send_recipient_id
               WHERE sr2.contact_id = c.id AND eo.opened_at > datetime('now', ?)) = 0
          AND NOT EXISTS (SELECT 1 FROM automation_contacts ac WHERE ac.automation_id = ? AND ac.contact_id = c.id)`,
        auto.audience_id, `-${days} days`, auto.id);
      if (!toEnroll.length) continue;
      const mod = firstStep.delay_days > 0 ? `+${firstStep.delay_days} days` : '+0 seconds';
      const ins = db.open().prepare("INSERT OR IGNORE INTO automation_contacts(automation_id,contact_id,current_step,next_send_at) VALUES(?,?,?,datetime('now',?))");
      db.open().transaction(() => toEnroll.forEach(c => ins.run(auto.id, c.id, firstStep.position, mod)))();
    }
  } catch {}
  // A/B test auto-winner: send winner subject to non-openers after N hours
  try {
    const abCandidates = db.all(`
      SELECT c.id, c.subject, c.subject_b, c.account_id, c.audience_id, c.last_sent_at, c.ab_send_winner_hours
      FROM campaigns c
      WHERE c.subject_b IS NOT NULL AND c.status='sent'
        AND c.ab_send_winner_hours > 0
        AND c.ab_winner_sent_at IS NULL
        AND c.last_sent_at <= datetime('now', '-' || c.ab_send_winner_hours || ' hours')`);
    for (const camp of abCandidates) {
      const stats = db.all(`
        SELECT variant, COUNT(*) sent, COUNT(DISTINCT eo.send_recipient_id) opens
        FROM send_recipients sr
        JOIN sends s ON s.id = sr.send_id
        LEFT JOIN email_opens eo ON eo.send_recipient_id = sr.id
        WHERE s.campaign_id = ? AND sr.status = 'sent'
        GROUP BY variant`, camp.id);
      const a = stats.find(r => r.variant === 'A') || { sent: 0, opens: 0 };
      const b = stats.find(r => r.variant === 'B') || { sent: 0, opens: 0 };
      if (!a.sent && !b.sent) continue;
      const rateA = a.sent ? a.opens / a.sent : 0;
      const rateB = b.sent ? b.opens / b.sent : 0;
      const winnerSubject = rateA >= rateB ? camp.subject : camp.subject_b;
      // Find non-openers
      const nonOpenerIds = db.all(`
        SELECT DISTINCT sr.contact_id
        FROM send_recipients sr JOIN sends s ON s.id=sr.send_id
        WHERE s.campaign_id=? AND sr.status='sent'
          AND sr.contact_id NOT IN (
            SELECT DISTINCT sr2.contact_id FROM send_recipients sr2
            JOIN sends s2 ON s2.id=sr2.send_id JOIN email_opens eo ON eo.send_recipient_id=sr2.id
            WHERE s2.campaign_id=?)`, camp.id, camp.id).map(r => r.contact_id);
      if (!nonOpenerIds.length) { db.run("UPDATE campaigns SET ab_winner_sent_at=datetime('now') WHERE id=?", camp.id); continue; }
      // Duplicate and send
      const newId = db.run(`INSERT INTO campaigns(account_id,audience_id,subject,preheader,design_json,html,utm_campaign)
        SELECT account_id,audience_id,?,preheader,design_json,html,utm_campaign FROM campaigns WHERE id=?`,
        winnerSubject, camp.id).lastInsertRowid;
      const sendId = db.run("INSERT INTO sends(campaign_id, started_at, status) VALUES(?,datetime('now'),'queued')", newId).lastInsertRowid;
      const ins = db.open().prepare('INSERT INTO send_recipients(send_id,contact_id) VALUES(?,?)');
      db.open().transaction(() => nonOpenerIds.forEach(cid => ins.run(sendId, cid)))();
      db.run("UPDATE campaigns SET ab_winner_sent_at=datetime('now') WHERE id=?", camp.id);
      kickoff(sendId, emit);
    }
  } catch {}
  // Check RSS feeds and auto-send when new items are found
  try {
    const rssCs = db.all("SELECT id, rss_url, rss_last_guid, subject FROM campaigns WHERE rss_url IS NOT NULL AND rss_url != '' AND status='draft'");
    rssCs.forEach(c => fetchRssFeed(c, emit));
  } catch {}
  // Resume sends that were paused by the send window and are now in-window
  const settings = Object.fromEntries(db.all('SELECT key,value FROM settings').map(r => [r.key, r.value]));
  if (settings.send_window_start && settings.send_window_end) {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    if (hhmm >= settings.send_window_start && hhmm < settings.send_window_end) {
      const paused = db.all("SELECT * FROM sends WHERE status='paused'");
      paused.forEach(s => { if (!active.has(s.id)) resume(s.id, emit); });
    }
  }
}

module.exports = { start, startStaggered, pause, resume, verify, statusFor, campaignStats, resumableSends, startScheduled, fixGjsEscaping, stripDataUris, wrapEmailDoc, unsubFooter, htmlToText, transportFor, sendConfirmationEmail, classifyFailure };
