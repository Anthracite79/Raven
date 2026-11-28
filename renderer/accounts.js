export async function mount(el, ctx) {
  const list = await window.api.accountsList();
  el.innerHTML = `
    <div class="view-head"><div class="view-title">Accounts</div>
      <button class="primary-btn" id="add">New account</button></div>
    <div class="view-body" id="body"></div>`;
  const body = el.querySelector('#body');
  body.innerHTML = list.length ? list.map(card).join('') :
    `<div class="empty">No SMTP accounts yet. Add one to start sending.</div>`;
  el.querySelector('#add').onclick = () => openForm({});
  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openForm(list.find(a => a.id == b.dataset.edit)));
  body.querySelectorAll('[data-test]').forEach(b => b.onclick = async () => {
    const orig = b.textContent; b.textContent = 'Testing…'; b.disabled = true;
    const r = await window.api.accountTest(Number(b.dataset.test));
    b.disabled = false;
    if (r.ok) { b.textContent = 'Connected ✓'; setTimeout(() => { b.textContent = orig; }, 2500); }
    else { b.textContent = orig; alert('SMTP test failed:\n\n' + r.error + '\n\nCheck host, port and security mode (465 = SSL, 587 = TLS/STARTTLS).'); }
  });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (confirm('Delete this account?')) { await window.api.accountDelete(Number(b.dataset.del)); mount(el, ctx); }
  });
  function card(a) {
    const campaigns = a.campaign_count > 0 ? `<span class="stat-chip">&#128196; ${a.campaign_count} campaign${a.campaign_count===1?'':'s'}</span>` : '';
    const lastUsed = a.last_used_at ? `<span class="muted" style="font-size:11px">Last used ${a.last_used_at.slice(0,10)}</span>` : '<span class="muted" style="font-size:11px">Never used</span>';
    return `<div class="card"><div class="card-main">
      <div class="card-title-row"><strong>${a.name||'(unnamed)'}</strong>${campaigns}</div>
      <div class="card-subtitle">${a.from_name||''} &lt;${a.from_email||''}&gt; · ${a.smtp_host||''}:${a.smtp_port||''} · ${lastUsed}</div></div>
      <div class="card-actions"><button class="ghost-btn" data-test="${a.id}">Test connection</button>
        <button class="ghost-btn" data-edit="${a.id}">Edit</button>
        <button class="ghost-btn" data-del="${a.id}">Delete</button></div></div>`;
  }
  const SMTP_PRESETS = [
    { label: 'Gmail', host: 'smtp.gmail.com', port: 587, secure: 'tls', note: 'Use an App Password (not your Gmail password). Enable 2FA first, then: Google Account → Security → App passwords.' },
    { label: 'Outlook / 365', host: 'smtp.office365.com', port: 587, secure: 'tls', note: 'Use your Microsoft account credentials.' },
    { label: 'iCloud Mail', host: 'smtp.mail.me.com', port: 587, secure: 'tls', note: 'Use an App-Specific Password from appleid.apple.com.' },
    { label: 'Mailgun', host: 'smtp.mailgun.org', port: 587, secure: 'tls', note: 'Username: your Mailgun SMTP login. Password: SMTP password from Mailgun dashboard.' },
    { label: 'SendGrid', host: 'smtp.sendgrid.net', port: 587, secure: 'tls', note: 'Username: apikey (literal text). Password: your SendGrid API key.' },
    { label: 'Postmark', host: 'smtp.postmarkapp.com', port: 587, secure: 'tls', note: 'Username and password: both set to your Postmark Server API token.' },
    { label: 'Brevo', host: 'smtp-relay.brevo.com', port: 587, secure: 'tls', note: 'Username: your Brevo login email. Password: SMTP key from Brevo account → SMTP & API.' },
    { label: 'Amazon SES', host: 'email-smtp.us-east-1.amazonaws.com', port: 587, secure: 'tls', note: 'Change region in hostname. Username/password: SMTP credentials (not IAM keys) from SES console → Account → SMTP settings.' },
    { label: 'Zoho Mail', host: 'smtp.zoho.com', port: 587, secure: 'tls', note: 'Use your Zoho credentials. Enable IMAP/POP/SMTP in Zoho settings first.' },
    { label: 'Fastmail', host: 'smtp.fastmail.com', port: 587, secure: 'tls', note: 'Use your Fastmail email as username and an App Password as the password.' },
  ];
  function openForm(a) {
    const presetBtns = SMTP_PRESETS.map((p, i) => `<button type="button" class="ghost-btn preset-btn" data-idx="${i}" style="font-size:11px;padding:3px 8px">${p.label}</button>`).join('');
    body.innerHTML = `<form id="f" class="form">
      <div style="margin-bottom:16px;padding:12px 14px;background:var(--hover);border-radius:8px">
        <div style="font-size:12px;font-weight:600;margin-bottom:8px;color:var(--muted)">Quick setup — choose your provider</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">${presetBtns}</div>
        <div id="preset-note" style="margin-top:8px;font-size:12px;color:var(--muted);display:none"></div>
      </div>
      ${field('Account name', 'name', a.name)}
      ${field('From name', 'from_name', a.from_name)}
      ${field('From email', 'from_email', a.from_email)}
      ${field('Reply-to email (optional)', 'reply_to', a.reply_to || '')}
      ${field('SMTP host', 'smtp_host', a.smtp_host)}
      ${field('SMTP port', 'smtp_port', a.smtp_port || 587, 'number')}
      <label class="fld"><span>Security (auto-detected from port)</span><select name="smtp_secure">
        ${[['tls','STARTTLS — port 587 / 25'],['ssl','SSL/TLS — port 465'],['none','None (unencrypted)']]
          .map(([v,l]) => `<option value="${v}" ${(a.smtp_secure||'tls')===v?'selected':''}>${l}</option>`).join('')}</select></label>
      ${field('SMTP username', 'smtp_user', a.smtp_user)}
      ${field('SMTP password', 'smtp_pass', '', 'password')}
      <div class="form-actions"><button type="button" class="ghost-btn" id="cancel">Cancel</button>
        <button class="primary-btn">Save</button></div></form>`;
    if (a.id) body.querySelector('[name=smtp_pass]').placeholder = 'Leave blank to keep current';
    body.querySelectorAll('.preset-btn').forEach(btn => btn.onclick = () => {
      const p = SMTP_PRESETS[Number(btn.dataset.idx)];
      body.querySelector('[name=smtp_host]').value = p.host;
      body.querySelector('[name=smtp_port]').value = p.port;
      body.querySelector('[name=smtp_secure]').value = p.secure;
      if (!body.querySelector('[name=name]').value) body.querySelector('[name=name]').value = p.label;
      const note = body.querySelector('#preset-note');
      note.textContent = p.note; note.style.display = 'block';
    });
    body.querySelector('#cancel').onclick = () => mount(el, ctx);
    body.querySelector('#f').onsubmit = async (ev) => { ev.preventDefault();
      const fd = Object.fromEntries(new FormData(ev.target).entries());
      if (!fd.name || !fd.from_email || !fd.smtp_host) { alert('Name, from email and SMTP host are required.'); return; }
      const res = await window.api.accountSave({ id: a.id, ...fd, smtp_port: Number(fd.smtp_port) });
      if (res && res.ok === false) { alert('Could not save account: ' + res.error); return; }
      mount(el, ctx);
    };
  }
  function field(label, name, val = '', type = 'text') {
    return `<label class="fld"><span>${label}</span><input name="${name}" type="${type}" value="${val ?? ''}" /></label>`;
  }
}
