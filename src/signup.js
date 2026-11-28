// Hosted signup forms: generate a self-contained form + a small PHP handler, upload them to the
// user's own web host over the FTP they already configured for images, and pull new signups back
// into the chosen audience + tags. The form works 24/7 (on their host); Raven syncs on open.
const crypto = require('crypto');
const db = require('./db');

const gs = (key, def = '') => (db.get('SELECT value FROM settings WHERE key=?', key)?.value ?? def);
const ss = (key, val) => db.run('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', key, String(val));

// A per-install secret guards the "fetch signups" endpoint so only Raven can read the PII.
function secret() {
  let s = gs('signup_secret', '');
  if (!s) { s = crypto.randomBytes(18).toString('hex'); ss('signup_secret', s); }
  return s;
}

function ftpConfig() {
  const webRoot = (gs('ftp_web_root') || '/public_html').replace(/\/$/, '');
  const domain = (gs('ftp_public_url') || '').replace(/\/$/, '');
  return {
    host: gs('ftp_host'), port: Number(gs('ftp_port')) || 21, user: gs('ftp_user'),
    password: gs('ftp_password'), secure: gs('ftp_secure') === 'true',
    remoteDir: webRoot + '/signup', publicBase: domain + '/signup', domain,
  };
}

// ── The PHP handler (uploaded once; shared by every form) ────────────────────────────────────
function phpHandler() {
  const sec = JSON.stringify(secret());
  return [
    '<?php',
    '$SECRET = ' + sec + ';',
    "$DATA = __DIR__ . '/raven-signups.php';",
    "header('Content-Type: application/json; charset=utf-8');",
    "if ($_SERVER['REQUEST_METHOD'] === 'POST') {",
    "  if (!empty($_POST['_hp'])) { echo json_encode(array('ok'=>true)); exit; }",       // honeypot
    "  $email = isset($_POST['email']) ? trim($_POST['email']) : '';",
    "  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { http_response_code(400); echo json_encode(array('ok'=>false,'error'=>'Please enter a valid email address.')); exit; }",
    "  $form = isset($_POST['form']) ? preg_replace('/[^a-z0-9_-]/i','', $_POST['form']) : '';",
    "  $fields = array();",
    "  foreach ($_POST as $k=>$v) { if (in_array($k, array('_hp','form','ajax','email'))) continue; $fields[$k] = is_string($v)?trim($v):''; }",
    "  $rec = json_encode(array('t'=>time(),'form'=>$form,'email'=>$email,'fields'=>$fields), JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE);",
    '  if (!file_exists($DATA)) { file_put_contents($DATA, "<?php http_response_code(403); exit; ?>\\n", LOCK_EX); }',
    '  file_put_contents($DATA, $rec . "\\n", FILE_APPEND|LOCK_EX);',
    "  if (!empty($_POST['ajax'])) { echo json_encode(array('ok'=>true)); exit; }",
    "  $ref = isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : '';",
    "  header('Location: ' . ($ref ? $ref . (strpos($ref,'?')!==false?'&':'?') . 'ok=1' : '?ok=1'));",
    '  exit;',
    '}',
    "if ((isset($_GET['key']) ? $_GET['key'] : '') !== $SECRET) { http_response_code(403); echo json_encode(array('ok'=>false,'error'=>'forbidden')); exit; }",
    "$after = max(0, intval(isset($_GET['after']) ? $_GET['after'] : 0));",
    '$rows = array(); $total = 0;',
    'if (file_exists($DATA)) {',
    '  $lines = file($DATA, FILE_IGNORE_NEW_LINES|FILE_SKIP_EMPTY_LINES);',
    '  array_shift($lines);',                                                            // drop the <?php guard line
    '  $total = count($lines);',
    '  for ($i=$after; $i<$total; $i++) { $d = json_decode($lines[$i], true); if ($d) $rows[] = $d; }',
    '}',
    "echo json_encode(array('ok'=>true,'total'=>$total,'rows'=>$rows));",
    '',
  ].join('\n');
}

// ── The public form page ─────────────────────────────────────────────────────────────────────
const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function formHtml(form, fieldDefs) {
  const accent = form.accent || '#1d7a3e';
  const inputs = fieldDefs.map(f => `
      <label class="sb-fld"><span>${esc(f.label)}${f.required ? ' *' : ''}</span>
        <input name="${esc(f.key)}" type="${f.key === 'email' ? 'email' : (f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text')}" ${f.required ? 'required' : ''} autocomplete="${f.key === 'email' ? 'email' : f.key === 'first_name' ? 'given-name' : f.key === 'surname' ? 'family-name' : 'off'}"/></label>`).join('');
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${esc(form.heading || 'Sign up')}</title>
<style>
  :root{--accent:${accent}}
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f5f5f7;color:#1d1d1f;line-height:1.5}
  .sb-wrap{max-width:460px;margin:6vh auto;padding:0 18px}
  .sb-card{background:#fff;border-radius:16px;padding:32px 28px;box-shadow:0 10px 40px rgba(0,0,0,.08)}
  .sb-card h1{margin:0 0 6px;font-size:24px;letter-spacing:-.01em}
  .sb-sub{margin:0 0 22px;color:#6e6e73;font-size:15px}
  .sb-fld{display:block;margin-bottom:14px}
  .sb-fld span{display:block;font-size:13px;font-weight:600;color:#3a3a3c;margin-bottom:5px}
  .sb-fld input{width:100%;padding:12px 14px;border:1px solid #d8d8db;border-radius:10px;font-size:16px;background:#fafafa}
  .sb-fld input:focus{outline:none;border-color:var(--accent);background:#fff;box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 20%,transparent)}
  .sb-btn{width:100%;margin-top:6px;padding:14px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-size:16px;font-weight:600;cursor:pointer}
  .sb-btn:disabled{opacity:.6;cursor:default}
  .sb-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
  .sb-msg{display:none;padding:14px 16px;border-radius:10px;font-size:15px;margin-bottom:16px}
  .sb-err{background:#fdecec;color:#b3261e;border:1px solid #f3c2bf}
  .sb-foot{margin-top:16px;text-align:center;font-size:12px;color:#a1a1a6}
</style></head>
<body>
  <div class="sb-wrap"><div class="sb-card" id="sb-card">
    <div class="sb-msg sb-err" id="sb-err"></div>
    <h1>${esc(form.heading || 'Join the list')}</h1>
    ${form.subheading ? `<p class="sb-sub">${esc(form.subheading)}</p>` : ''}
    <form id="sb-form" method="post" action="raven.php" novalidate>
      <input type="hidden" name="form" value="${esc(form.slug)}"/>
      <input type="hidden" name="ajax" value="1"/>
      <div class="sb-hp"><label>Leave this empty <input name="_hp" tabindex="-1" autocomplete="off"/></label></div>
      ${inputs}
      <button class="sb-btn" type="submit">${esc(form.button_text || 'Sign up')}</button>
    </form>
    <div class="sb-foot">Protected — we never share your details.</div>
  </div></div>
<script>
(function(){
  var form=document.getElementById('sb-form'), card=document.getElementById('sb-card'), err=document.getElementById('sb-err');
  var thanks=${JSON.stringify(form.thanks || "You're on the list! Thanks for signing up.")};
  var accent=${JSON.stringify(accent)};
  function showDone(){
    card.setAttribute('style','text-align:center');
    while(card.firstChild) card.removeChild(card.firstChild);
    var h=document.createElement('h1'); h.textContent='Thank you ✓'; h.style.color=accent; h.style.margin='0 0 6px';
    var p=document.createElement('p'); p.className='sb-sub'; p.textContent=thanks; p.style.margin='0';
    card.appendChild(h); card.appendChild(p);
  }
  if (location.search.indexOf('ok=1')>-1) { showDone(); return; }
  form.addEventListener('submit', function(e){
    e.preventDefault();
    err.style.display='none';
    var btn=form.querySelector('.sb-btn'); btn.disabled=true; var t=btn.textContent; btn.textContent='Sending…';
    fetch('raven.php',{method:'POST',body:new FormData(form)})
      .then(function(r){return r.json().catch(function(){return {ok:r.ok}}); })
      .then(function(d){ if(d&&d.ok){ showDone(); } else { throw new Error(d&&d.error||'Something went wrong.'); } })
      .catch(function(ex){ err.textContent=ex.message||'Could not sign you up. Please try again.'; err.style.display='block'; btn.disabled=false; btn.textContent=t; });
  });
})();
</script>
</body></html>`;
}

// ── Publish (FTP upload) ─────────────────────────────────────────────────────────────────────
async function publish(form, fieldDefs) {
  const cfg = ftpConfig();
  if (!cfg.host) throw new Error('Set up FTP first in Settings → Images — the signup form uses the same FTP connection.');
  if (!cfg.domain) throw new Error('Set the "Public domain URL" in Settings → Images first, so the form has a web address.');
  const { Client } = require('basic-ftp');
  const { Readable } = require('stream');
  const client = new Client();
  client.ftp.verbose = false;
  try {
    await client.access({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, secure: cfg.secure, secureOptions: { rejectUnauthorized: false } });
    await client.ensureDir(cfg.remoteDir);
    const put = (name, content) => client.uploadFrom(Readable.from([Buffer.from(content, 'utf8')]), name);
    await put('raven.php', phpHandler());
    await put(`signup-${form.slug}.html`, formHtml(form, fieldDefs));
  } finally { client.close(); }
  return { formUrl: `${cfg.publicBase}/signup-${form.slug}.html`, handlerUrl: `${cfg.publicBase}/raven.php` };
}

// ── Sync (fetch new signups → import into audiences + tags) ───────────────────────────────────
function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? require('https') : require('http');
    const req = lib.get(url, { timeout: 15000 }, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => { try { resolve(JSON.parse(raw)); } catch { reject(new Error('Unexpected response from the signup handler (is raven.php uploaded?).')); } });
    });
    req.on('error', e => reject(e));
    req.on('timeout', () => { req.destroy(); reject(new Error('Timed out reaching your website.')); });
  });
}

async function sync() {
  const forms = db.all('SELECT * FROM signup_forms');
  if (!forms.length) return { imported: 0, fetched: 0, total: Number(gs('signup_cursor', '0')) || 0, newContacts: [] };
  const domain = (gs('ftp_public_url') || '').replace(/\/$/, '');
  if (!domain) throw new Error('Set the "Public domain URL" in Settings → Images first.');
  const cursor = Number(gs('signup_cursor', '0')) || 0;
  const url = `${domain}/signup/raven.php?key=${encodeURIComponent(secret())}&after=${cursor}`;
  const data = await httpGetJson(url);
  if (!data || !data.ok) throw new Error('The signup handler rejected the request — try re-publishing a form.');

  const bySlug = Object.fromEntries(forms.map(f => [f.slug, f]));
  const insC = db.open().prepare("INSERT OR IGNORE INTO contacts(audience_id,email,status,fields_json) VALUES(?,?,'subscribed',?)");
  const insT = db.open().prepare('INSERT OR IGNORE INTO contact_tags(contact_id,tag_id) VALUES(?,?)');
  let imported = 0;
  const newContacts = [];
  db.open().transaction(() => {
    for (const row of (data.rows || [])) {
      const form = bySlug[row.form]; if (!form) continue;
      const email = String(row.email || '').trim().toLowerCase(); if (!email.includes('@')) continue;
      const r = insC.run(form.audience_id, email, JSON.stringify(row.fields || {}));
      let cid = r.lastInsertRowid;
      if (r.changes > 0) { imported++; newContacts.push({ id: cid, audienceId: form.audience_id }); }
      else cid = db.get('SELECT id FROM contacts WHERE audience_id=? AND email=?', form.audience_id, email)?.id;
      if (cid) JSON.parse(form.tags_json || '[]').forEach(tid => insT.run(cid, Number(tid)));
    }
  })();
  ss('signup_cursor', data.total || 0);
  return { imported, fetched: (data.rows || []).length, total: data.total || 0, newContacts };
}

module.exports = { publish, sync, secret, formHtml, phpHandler };
