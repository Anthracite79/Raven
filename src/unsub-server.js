const http = require('http');
const crypto = require('crypto');
const db = require('./db');

const PORT = 2719;
let server = null;

// 1×1 transparent GIF for tracking pixel
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

let _secret = null;
function getSecret() {
  if (_secret) return _secret;
  _secret = db.get('SELECT value FROM settings WHERE key=?', 'unsub_secret')?.value;
  if (!_secret) {
    _secret = crypto.randomBytes(32).toString('hex');
    db.run("INSERT OR REPLACE INTO settings(key,value) VALUES('unsub_secret',?)", _secret);
  }
  return _secret;
}

function sign(data) {
  return crypto.createHmac('sha256', getSecret()).update(String(data)).digest('hex').slice(0, 24);
}

// These URLs go out to real people on other machines, so "localhost" is only ever
// valid for previewing on this Mac. A public base must be configured in
// Settings → Tracking before any link is allowed to be rewritten.
function publicBase() {
  const v = (db.get("SELECT value FROM settings WHERE key='tracking_base_url'")?.value || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(v)) return null;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(v)) return null;
  return v;
}
const isPublic = () => !!publicBase();
const base = () => publicBase() || `http://localhost:${PORT}`;

function unsubUrl(email) {
  return `${base()}/unsub?email=${encodeURIComponent(email)}&sig=${sign(email)}`;
}

function trackPixelUrl(rid) {
  return `${base()}/t/o?r=${rid}&s=${sign('open:' + rid)}`;
}

function trackClickUrl(rid, url) {
  return `${base()}/t/c?r=${rid}&u=${encodeURIComponent(url)}&s=${sign('click:' + rid)}`;
}

function brandSettings() {
  return {
    name: db.get("SELECT value FROM settings WHERE key='brand_name'")?.value || '',
    logo: db.get("SELECT value FROM settings WHERE key='brand_logo_url'")?.value || '',
    color: db.get("SELECT value FROM settings WHERE key='brand_color'")?.value || '#1d1d1f',
  };
}

const PAGE = (title, body) => {
  const b = brandSettings();
  const header = (b.logo ? `<div style="text-align:center;margin-bottom:24px"><img src="${b.logo}" alt="${b.name}" style="max-height:48px;max-width:200px"/></div>` : '')
    + (b.name && !b.logo ? `<div style="text-align:center;margin-bottom:16px;font-size:18px;font-weight:700;color:${b.color}">${b.name}</div>` : '');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<title>${title}</title><style>body{font-family:Arial,sans-serif;max-width:480px;margin:60px auto;color:#374151;padding:0 20px}
h1{color:#1f2937}p{color:#6b7280;line-height:1.6}.ok{color:#16a34a}.err{color:#dc2626}
button[type=submit]{background:${b.color};color:#fff;border:none;padding:10px 24px;border-radius:6px;cursor:pointer;font-size:15px}
</style></head>
<body>${header}${body}</body></html>`;
};

function start() {
  if (server) return;
  server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    // Open tracking pixel
    if (url.pathname === '/t/o') {
      const rid = url.searchParams.get('r');
      const sig = url.searchParams.get('s');
      if (rid && sig === sign('open:' + rid)) {
        const isFirstOpen = !db.get('SELECT 1 FROM email_opens WHERE send_recipient_id=?', Number(rid));
        try { db.run('INSERT INTO email_opens(send_recipient_id) VALUES(?)', Number(rid)); } catch {}
        try {
          const webhookUrl = isFirstOpen && db.get("SELECT value FROM settings WHERE key='webhook_open'")?.value;
          if (webhookUrl && webhookUrl.startsWith('http')) {
            const sr = db.get(`SELECT sr.contact_id, c.email, cam.id AS campaign_id, cam.subject FROM send_recipients sr JOIN contacts c ON c.id=sr.contact_id JOIN sends s ON s.id=sr.send_id JOIN campaigns cam ON cam.id=s.campaign_id WHERE sr.id=?`, Number(rid));
            if (sr) {
              const payload = JSON.stringify({ event: 'open', email: sr.email, contact_id: sr.contact_id, campaign_id: sr.campaign_id, subject: sr.subject, timestamp: new Date().toISOString() });
              const mod = webhookUrl.startsWith('https') ? require('https') : require('http');
              const u = new URL(webhookUrl);
              const wreq = mod.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, () => {});
              wreq.on('error', () => {}); wreq.write(payload); wreq.end();
            }
          }
        } catch {}
      }
      res.writeHead(200, { 'Content-Type': 'image/gif', 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache' });
      res.end(PIXEL);
      return;
    }

    // Click tracking redirect
    if (url.pathname === '/t/c') {
      const rid = url.searchParams.get('r');
      const sig = url.searchParams.get('s');
      const dest = url.searchParams.get('u');
      if (rid && sig === sign('click:' + rid) && dest) {
        try { db.run('INSERT INTO email_clicks(send_recipient_id,url) VALUES(?,?)', Number(rid), dest); } catch {}
        try {
          const webhookUrl = db.get("SELECT value FROM settings WHERE key='webhook_click'")?.value;
          if (webhookUrl && webhookUrl.startsWith('http')) {
            const sr = db.get(`SELECT sr.contact_id, c.email, cam.id AS campaign_id, cam.subject FROM send_recipients sr JOIN contacts c ON c.id=sr.contact_id JOIN sends s ON s.id=sr.send_id JOIN campaigns cam ON cam.id=s.campaign_id WHERE sr.id=?`, Number(rid));
            if (sr) {
              const payload = JSON.stringify({ event: 'click', email: sr.email, contact_id: sr.contact_id, campaign_id: sr.campaign_id, subject: sr.subject, url: dest, timestamp: new Date().toISOString() });
              const mod = webhookUrl.startsWith('https') ? require('https') : require('http');
              const u = new URL(webhookUrl);
              const wreq = mod.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, () => {});
              wreq.on('error', () => {}); wreq.write(payload); wreq.end();
            }
          }
        } catch {}
        res.writeHead(302, { Location: dest }); res.end();
      } else {
        res.writeHead(400); res.end('Invalid link');
      }
      return;
    }

    // Signup form endpoint — CORS-enabled POST handler
    if (url.pathname === '/signup') {
      const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
      if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
      if (req.method !== 'POST') { res.writeHead(405, CORS); res.end(JSON.stringify({ ok: false, error: 'POST required' })); return; }
      let body = '';
      req.on('data', d => body += d);
      req.on('end', () => {
        try {
          const data = JSON.parse(body);
          const { email, audience_token, ...fields } = data;
          if (!email || !email.includes('@')) {
            res.writeHead(400, { 'Content-Type': 'application/json', ...CORS });
            return res.end(JSON.stringify({ ok: false, error: 'Valid email required' }));
          }
          // Validate audience token
          const audienceId = [...(db.all('SELECT id FROM audiences') || [])].find(a => sign('signup:' + a.id) === audience_token)?.id;
          if (!audienceId) {
            res.writeHead(403, { 'Content-Type': 'application/json', ...CORS });
            return res.end(JSON.stringify({ ok: false, error: 'Invalid form token' }));
          }
          const suppressed = db.get('SELECT 1 FROM suppressed_emails WHERE email=?', email.toLowerCase());
          if (suppressed) {
            res.writeHead(200, { 'Content-Type': 'application/json', ...CORS });
            return res.end(JSON.stringify({ ok: true, message: 'subscribed' }));
          }
          const audience = db.get('SELECT * FROM audiences WHERE id=?', audienceId);
          const useDoubleOptin = audience && audience.double_optin;
          const status = useDoubleOptin ? 'pending' : 'subscribed';
          const fieldsJson = JSON.stringify(fields || {});
          try {
            db.run('INSERT INTO contacts(audience_id,email,status,fields_json) VALUES(?,?,?,?) ON CONFLICT(audience_id,email) DO UPDATE SET status=? WHERE status NOT IN (\'subscribed\',\'unsubscribed\')',
              audienceId, email.toLowerCase(), status, fieldsJson, status);
          } catch {}
          if (useDoubleOptin) {
            // Send confirmation email using the first available account
            try {
              const account = db.get('SELECT * FROM accounts WHERE smtp_host IS NOT NULL AND smtp_host!=\'\' LIMIT 1');
              if (account) {
                const mailer = require('./mailer');
                const url = confirmUrl(email.toLowerCase(), audienceId);
                mailer.sendConfirmationEmail(account, email, url, audience.name);
              }
            } catch {}
          }
          res.writeHead(200, { 'Content-Type': 'application/json', ...CORS });
          res.end(JSON.stringify({ ok: true, message: useDoubleOptin ? 'confirm_pending' : 'subscribed' }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid request' }));
        }
      });
      return;
    }

    // Signup thank-you page (for redirect-based forms)
    if (url.pathname === '/signup-thanks') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(PAGE('Subscribed!', '<h1 class="ok">You\'re subscribed! ✓</h1><p>Thanks for signing up. You\'ll receive our next newsletter when it\'s ready.</p>'));
      return;
    }

    // Double opt-in confirmation endpoint
    if (url.pathname === '/confirm') {
      const email = url.searchParams.get('email') || '';
      const audienceId = url.searchParams.get('a') || '';
      const sig = url.searchParams.get('sig') || '';
      if (!email || !audienceId || sig !== sign('confirm:' + email + ':' + audienceId)) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end(PAGE('Invalid link', '<h1 class="err">Invalid confirmation link</h1><p>This link may have expired. Please sign up again.</p>'));
        return;
      }
      db.run("UPDATE contacts SET status='subscribed' WHERE email=? AND audience_id=? AND status='pending'", email, Number(audienceId));
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(PAGE('Email confirmed!', '<h1 class="ok">Email confirmed ✓</h1><p>Thanks! You\'re now subscribed and will receive our next newsletter.</p>'));
      return;
    }

    // Re-subscribe page: click link → confirm page → set status=subscribed + remove suppression
    if (url.pathname === '/resubscribe') {
      const email = url.searchParams.get('email') || '';
      const sig = url.searchParams.get('sig') || '';
      if (!email || sig !== sign('resub:' + email)) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end(PAGE('Invalid link', '<h1 class="err">Invalid re-subscribe link</h1><p>This link may have expired or been modified.</p>'));
        return;
      }
      const confirm2 = url.searchParams.get('confirm');
      if (!confirm2) {
        const safeEmail = email.replace(/</g, '&lt;').replace(/"/g, '&quot;');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(PAGE('Re-subscribe', `<h1>Re-subscribe</h1>
<p>Re-subscribe <b>${safeEmail}</b> to our mailing list?</p>
<form method="GET" action="/resubscribe" style="margin-top:16px">
  <input type="hidden" name="email" value="${safeEmail}" />
  <input type="hidden" name="sig" value="${sig}" />
  <input type="hidden" name="confirm" value="1" />
  <button type="submit">Yes, re-subscribe me</button>
  <a href="javascript:history.back()" style="margin-left:12px;color:#6b7280;font-size:14px">Cancel</a>
</form>`));
        return;
      }
      db.run("UPDATE contacts SET status='subscribed' WHERE email=? AND status IN ('unsubscribed','bounced')", email);
      db.run("DELETE FROM suppressed_emails WHERE email=?", email);
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(PAGE('Re-subscribed!', `<h1 class="ok">You're re-subscribed ✓</h1><p>The address <b>${email.replace(/</g,'&lt;')}</b> has been added back to our mailing list.</p>`));
      return;
    }

    // View in browser — serve campaign HTML from archive
    if (url.pathname === '/archive') {
      const cid = url.searchParams.get('c');
      const sig = url.searchParams.get('sig');
      if (!cid || sig !== sign('archive:' + cid)) {
        res.writeHead(404, { 'Content-Type': 'text/html' }); res.end(PAGE('Not found', '<h1 class="err">Not found</h1>'));
        return;
      }
      try {
        const c = db.get('SELECT * FROM campaigns WHERE id=?', Number(cid));
        if (!c) { res.writeHead(404, { 'Content-Type': 'text/html' }); res.end(PAGE('Not found', '<h1 class="err">Campaign not found</h1>')); return; }
        const { renderTemplate } = require('./merge');
        const { fixGjsEscaping, stripDataUris, wrapEmailDoc } = require('./mailer');
        const html = wrapEmailDoc(fixGjsEscaping(stripDataUris(renderTemplate(c.html || '', { first_name: 'there', email: '' }))), c.preheader || '');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=3600' });
        res.end(html);
      } catch { res.writeHead(500); res.end('Error'); }
      return;
    }

    // Serve locally-hosted email images
    if (url.pathname.startsWith('/img/')) {
      const fname = url.pathname.slice(5);
      if (!fname || fname.includes('..') || fname.includes('/')) {
        res.writeHead(400); return res.end('Bad request');
      }
      try {
        const { uploadsDir } = require('./image-host');
        const fp = require('path').join(uploadsDir(), fname);
        if (!require('fs').existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
        const ext = require('path').extname(fname).toLowerCase();
        const mime = { '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.gif':'image/gif', '.webp':'image/webp', '.svg':'image/svg+xml' };
        res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000' });
        return res.end(require('fs').readFileSync(fp));
      } catch { res.writeHead(500); return res.end('Error'); }
    }

    if (url.pathname !== '/unsub') {
      res.writeHead(404); res.end('Not found'); return;
    }
    const email = url.searchParams.get('email') || '';
    const sig = url.searchParams.get('sig') || '';
    if (!email || sig !== sign(email)) {
      res.writeHead(400, { 'Content-Type': 'text/html' });
      res.end(PAGE('Invalid link', '<h1 class="err">Invalid unsubscribe link</h1><p>This link may have expired or been modified. Please contact us to unsubscribe.</p>'));
      return;
    }
    const confirm = url.searchParams.get('confirm');
    if (!confirm) {
      // Show reason form
      const safeEmail = email.replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const formUrl = `/unsub?email=${encodeURIComponent(email)}&sig=${encodeURIComponent(sig)}&confirm=1`;
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(PAGE('Unsubscribe', `<h1>Unsubscribe</h1>
<p>You're unsubscribing <b>${safeEmail}</b> from our mailing list.</p>
<form method="GET" action="/unsub" style="margin-top:16px">
  <input type="hidden" name="email" value="${safeEmail}" />
  <input type="hidden" name="sig" value="${sig}" />
  <input type="hidden" name="confirm" value="1" />
  <p style="font-weight:600;margin-bottom:8px">Why are you unsubscribing? <span style="font-weight:400;color:#9ca3af">(optional)</span></p>
  <label style="display:block;margin:6px 0"><input type="radio" name="reason" value="too-many" /> Too many emails</label>
  <label style="display:block;margin:6px 0"><input type="radio" name="reason" value="not-relevant" /> Content isn't relevant to me</label>
  <label style="display:block;margin:6px 0"><input type="radio" name="reason" value="never-signed-up" /> I didn't sign up for this</label>
  <label style="display:block;margin:6px 0"><input type="radio" name="reason" value="other" /> Other</label>
  <button type="submit" style="margin-top:16px;padding:10px 24px;background:#1f2937;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:15px">Unsubscribe</button>
  <a href="javascript:history.back()" style="margin-left:12px;color:#6b7280;font-size:14px">Cancel</a>
</form>`));
      return;
    }
    const reason = url.searchParams.get('reason') || 'unsubscribe';
    const already = db.get("SELECT id FROM contacts WHERE email=? AND status='unsubscribed'", email);
    if (!already) {
      db.run("UPDATE contacts SET status='unsubscribed' WHERE email=?", email);
      db.run("INSERT OR REPLACE INTO suppressed_emails(email,reason) VALUES(?,?)", email, reason);
      // Fire unsubscribe webhook (fire-and-forget)
      try {
        const webhookUrl = db.get("SELECT value FROM settings WHERE key='webhook_unsubscribe'")?.value;
        if (webhookUrl && webhookUrl.startsWith('http')) {
          const contact = db.get('SELECT audience_id FROM contacts WHERE email=?', email);
          const aud = contact ? db.get('SELECT name FROM audiences WHERE id=?', contact.audience_id) : null;
          const payload = JSON.stringify({ event: 'unsubscribe', email, reason, audience_id: contact?.audience_id, audience_name: aud?.name, timestamp: new Date().toISOString() });
          const mod = webhookUrl.startsWith('https') ? require('https') : require('http');
          const u = new URL(webhookUrl);
          const wreq = mod.request({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, () => {});
          wreq.on('error', () => {}); wreq.write(payload); wreq.end();
        }
      } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(PAGE('Unsubscribed', `<h1 class="ok">You've been unsubscribed ✓</h1>
<p>The address <b>${email.replace(/</g,'&lt;')}</b> has been removed from our mailing list.<br>
You won't receive any more emails from us.</p>
<p style="font-size:13px">Changed your mind? Reply to any of our previous emails to re-subscribe.</p>`));
  });
  server.listen(PORT, '127.0.0.1', () => {});
  server.on('error', () => { server = null; });
}

function stop() { if (server) { server.close(); server = null; } }

function signupToken(audienceId) { return sign('signup:' + audienceId); }
function signupUrl() { return `http://localhost:${PORT}/signup`; }
function confirmUrl(email, audienceId) {
  return `http://localhost:${PORT}/confirm?email=${encodeURIComponent(email)}&a=${audienceId}&sig=${sign('confirm:' + email + ':' + audienceId)}`;
}
function archiveUrl(campaignId) {
  return `http://localhost:${PORT}/archive?c=${campaignId}&sig=${sign('archive:' + campaignId)}`;
}
function resubscribeUrl(email) {
  return `http://localhost:${PORT}/resubscribe?email=${encodeURIComponent(email)}&sig=${sign('resub:' + email)}`;
}

module.exports = { start, stop, unsubUrl, trackPixelUrl, trackClickUrl, signupToken, signupUrl, confirmUrl, archiveUrl, resubscribeUrl, publicBase, isPublic };
