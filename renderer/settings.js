export async function mount(el) {
  const [s, suppressed] = await Promise.all([window.api.settingsGet(), window.api.suppressionList()]);

  const esc = v => String(v||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

  function render() {
    const imgMethod  = s.img_host_method || 'local';
    const footerChk  = s.include_unsubscribe_footer !== 'false' ? 'checked' : '';
    const trackChk   = s.track_opens !== 'false' ? 'checked' : '';
    const ftpSecure  = s.ftp_secure === 'true' ? 'checked' : '';
    const supCount   = suppressed.length;
    const supRows = suppressed.length
      ? suppressed.map(r =>
          `<div class="sup-row" data-email="${esc(r.email)}">
            <span>${esc(r.email)}</span>
            <span class="muted" style="font-size:11px">${esc(r.reason||'manual')} · ${r.added_at.slice(0,10)}</span>
            <button class="ghost-btn sup-del" data-email="${esc(r.email)}" style="font-size:11px;padding:2px 8px">Remove</button>
          </div>`).join('')
      : '<div class="muted" style="padding:8px 0">No suppressed emails.</div>';

    el.innerHTML = `
      <div class="view-head" style="border-bottom:none;padding-bottom:0"><div class="view-title">Settings</div></div>

      <!-- Tab bar -->
      <div id="stabs" style="display:flex;gap:4px;padding:0 28px 0;border-bottom:1px solid #e6e6e9;margin-bottom:0">
        ${['Sending','Images','Deliverability','Suppression'].map((t,i)=>
          `<button class="stab${i===0?' stab-active':''}" data-tab="${i}" style="border:none;background:none;padding:10px 16px;font-size:13px;font-weight:500;cursor:pointer;border-bottom:2px solid ${i===0?'#1d1d1f':'transparent'};color:${i===0?'#1d1d1f':'#86868b'};margin-bottom:-1px">${t}</button>`
        ).join('')}
      </div>

      <div class="view-body" style="padding-top:20px">

        <!-- Tab 0: Sending -->
        <div class="stab-content" data-tab="0">
          <form id="f-send" class="form">
            <div class="settings-section">
              <div class="settings-section-title">Rate &amp; schedule</div>
              <label class="fld"><span>Emails per hour (0 = no limit)</span>
                <input name="rate_per_hour" type="number" min="0" value="${esc(s.rate_per_hour||'0')}" style="width:120px"/></label>
              <label class="fld"><span>Notify email <span class="muted">(send a stats summary when each campaign finishes)</span></span>
                <input name="notify_email" type="email" placeholder="you@example.com" value="${esc(s.notify_email||'')}"/></label>
              <div style="display:flex;gap:10px;align-items:center;font-size:13px;color:#6e6e73;flex-wrap:wrap;margin-bottom:8px">
                <span>Send window (local time — blank = 24/7)</span>
                <input name="send_window_start" type="time" value="${esc(s.send_window_start||'')}" style="width:120px"/>
                <span>to</span>
                <input name="send_window_end" type="time" value="${esc(s.send_window_end||'')}" style="width:120px"/>
              </div>
              <div style="display:flex;gap:10px;align-items:center;font-size:13px;color:#6e6e73;flex-wrap:wrap;margin-bottom:8px">
                <span>Frequency cap (0 = no limit)</span>
                <input name="freq_cap_max" type="number" min="0" value="${esc(s.freq_cap_max||'0')}" style="width:60px"/>
                <span>emails per</span>
                <input name="freq_cap_days" type="number" min="1" value="${esc(s.freq_cap_days||'7')}" style="width:60px"/>
                <span>days</span>
              </div>
            </div>
            <div class="settings-section">
              <div class="settings-section-title">Email content</div>
              <label class="fld fld-toggle">
                <input type="checkbox" name="include_unsubscribe_footer" value="true" ${footerChk}/>
                <span>Add unsubscribe link footer to every email (recommended)</span>
              </label>
              <label class="fld fld-toggle">
                <input type="checkbox" name="track_opens" value="true" ${trackChk}/>
                <span>Enable open &amp; click tracking</span>
              </label>
              <label class="fld"><span>Footer text</span>
                <textarea name="footer_text" rows="2" placeholder="You received this because you subscribed to our list.">${esc(s.footer_text||'')}</textarea></label>
              <label class="fld"><span>Physical mailing address <span class="muted">(required by CAN-SPAM)</span></span>
                <input name="footer_address" value="${esc(s.footer_address||'')}" placeholder="123 Main St, City, State 12345"/></label>
              <label class="fld"><span>Custom unsubscribe URL <span class="muted">(blank = reply-to-unsubscribe)</span></span>
                <input name="unsubscribe_url" type="url" placeholder="https://yoursite.com/unsubscribe?email={{email}}" value="${esc(s.unsubscribe_url||'')}"/></label>
              <label class="fld"><span>Public tracking URL <span class="muted">(blank = tracking off)</span></span>
                <input name="tracking_base_url" type="url" placeholder="https://track.yoursite.com" value="${esc(s.tracking_base_url||'')}"/></label>
              <p class="muted" style="font-size:11px;margin:-4px 0 0;line-height:1.5">
                Open and click tracking rewrites every link to point back at Raven. That only works if this
                machine is reachable from the internet at the address above. <b>Leave it blank unless you have set
                that up</b> — links then go straight to their real destination, which is what recipients need.
              </p>
            </div>
            <div class="form-actions"><button class="primary-btn" type="submit">Save</button></div>
          </form>
        </div>

        <!-- Tab 1: Images -->
        <div class="stab-content" data-tab="1" style="display:none">
          <form id="f-img" class="form">
            <div class="settings-section">
              <div class="settings-section-title">Image hosting</div>
              <p class="muted" style="margin:0 0 12px;font-size:12px">Email clients block base64-embedded images. All images in your campaigns must be publicly hosted.</p>
              <label class="fld"><span>Hosting method</span>
                <select name="img_host_method" id="img-method-sel">
                  <option value="local" ${imgMethod==='local'?'selected':''}>Local server (serve from this machine)</option>
                  <option value="ftp"   ${imgMethod==='ftp'  ?'selected':''}>FTP / SFTP (your own web host)</option>
                  <option value="imgbb" ${imgMethod==='imgbb'?'selected':''}>imgBB (free cloud CDN)</option>
                </select>
              </label>
              <div id="img-local-opts" style="${imgMethod==='local'?'':'display:none'}">
                <label class="fld"><span>Public server URL <span class="muted">(e.g. ngrok or Cloudflare Tunnel base URL)</span></span>
                  <input name="img_public_url" type="url" placeholder="https://abc123.ngrok.io" value="${esc(s.img_public_url||'')}"/></label>
                <p class="muted" style="font-size:11px">Images are saved locally and served at <code>[Public URL]/img/filename</code>.</p>
              </div>
              <div id="img-ftp-opts" style="${imgMethod==='ftp'?'':'display:none'}">
                <div style="display:grid;grid-template-columns:1fr 100px;gap:0 10px">
                  <label class="fld"><span>FTP host</span><input name="ftp_host" placeholder="ftp.yourhost.com" value="${esc(s.ftp_host||'')}"/></label>
                  <label class="fld"><span>Port</span><input name="ftp_port" type="number" value="${esc(s.ftp_port||'21')}"/></label>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px">
                  <label class="fld"><span>Username</span><input name="ftp_user" autocomplete="off" value="${esc(s.ftp_user||'')}"/></label>
                  <label class="fld"><span>Password</span><input name="ftp_password" type="password" autocomplete="new-password" value="${esc(s.ftp_password||'')}"/></label>
                </div>
                <label class="fld"><span>Remote path (directory to upload into)</span><input name="ftp_remote_path" placeholder="/public_html/images/" value="${esc(s.ftp_remote_path||'/public_html/images/')}"/></label>
                <label class="fld"><span>Web root on FTP <span class="muted">(FTP path that maps to your domain root)</span></span><input name="ftp_web_root" placeholder="/public_html" value="${esc(s.ftp_web_root||'/public_html')}"/></label>
                <label class="fld"><span>Public domain URL</span><input name="ftp_public_url" type="url" placeholder="https://yoursite.com" value="${esc(s.ftp_public_url||'')}"/></label>
                <p class="muted" style="font-size:11px">e.g. remote <code>/public_html/images/</code> · web root <code>/public_html</code> · domain <code>https://example.com</code> → <code>https://example.com/images/file.jpg</code></p>
                <label class="fld fld-toggle">
                  <input type="checkbox" name="ftp_secure" value="true" ${ftpSecure}/>
                  <span>Use FTPS (FTP over TLS)</span>
                </label>
                <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
                  <button type="button" class="ghost-btn" id="ftp-test-btn" style="font-size:12px">Test connection</button>
                  <span id="ftp-test-result" style="font-size:12px"></span>
                </div>
              </div>
              <div id="img-imgbb-opts" style="${imgMethod==='imgbb'?'':'display:none'}">
                <label class="fld"><span>imgBB API key <span class="muted">(free at imgbb.com/api)</span></span>
                  <input name="imgbb_key" placeholder="abc123..." value="${esc(s.imgbb_key||'')}"/></label>
              </div>
            </div>
            <div class="form-actions"><button class="primary-btn" type="submit">Save</button></div>
          </form>
        </div>

        <!-- Tab 2: Deliverability -->
        <div class="stab-content" data-tab="2" style="display:none">
          <div class="form">
            <div class="settings-section">
              <div class="settings-section-title">DNS authentication (SPF / DKIM / DMARC)</div>
              <p class="muted" style="margin:0 0 12px;font-size:12px">Add these DNS records at your domain registrar. Without them, your emails will go to spam.</p>
              ${[
                ['SPF','#34c759','Sender Policy Framework','Add a TXT record on your root domain (<code>@</code>):',
                 'v=spf1 include:your-smtp-provider.com ~all',
                 'Replace with your provider\'s SPF include (e.g. <code>sendgrid.net</code>, <code>amazonses.com</code>). Use <code>~all</code> softfail at first.'],
                ['DKIM','#007aff','DomainKeys Identified Mail','Your SMTP provider generates a DKIM key — add their TXT record (looks like):',
                 'mail._domainkey.yourdomain.com → v=DKIM1; k=rsa; p=MIGfMA0…',
                 'The selector and key come from your SMTP provider\'s dashboard under "DKIM setup".'],
                ['DMARC','#ff9500','Domain-based Message Authentication','Add a TXT record at <code>_dmarc.yourdomain.com</code>:',
                 'v=DMARC1; p=none; rua=mailto:dmarc-reports@yourdomain.com',
                 'Start with <code>p=none</code> (monitor only), move to <code>p=reject</code> once confirmed working.'],
              ].map(([badge,color,title,desc,code,note])=>`
                <div style="border:1px solid #e6e6e9;border-radius:10px;overflow:hidden;font-size:12px;margin-bottom:10px">
                  <div style="background:#f5f5f7;padding:8px 12px;font-weight:600;border-bottom:1px solid #e6e6e9;display:flex;gap:8px;align-items:center">
                    <span style="background:${color};color:#fff;border-radius:4px;padding:1px 7px;font-size:10px;font-weight:700">${badge}</span>${title}
                  </div>
                  <div style="padding:10px 12px">
                    <p style="margin:0 0 6px">${desc}</p>
                    <code style="display:block;background:#f5f5f7;padding:8px 10px;border-radius:6px;font-size:11px;word-break:break-all">${code}</code>
                    <p class="muted" style="margin:6px 0 0;font-size:11px">${note}</p>
                  </div>
                </div>`).join('')}
              <div style="padding:10px 12px;background:#fff3cd;border-radius:8px;font-size:12px;border:1px solid #ffc107;margin-top:4px">
                <strong>Quick checklist:</strong> 1) Add SPF &nbsp; 2) Enable DKIM in your SMTP provider &nbsp; 3) Add DMARC &nbsp; 4) Test at <strong>mail-tester.com</strong>
              </div>
            </div>
            <div class="settings-section" style="margin-top:20px">
              <div class="settings-section-title">Webhooks <span class="muted" style="font-weight:400;font-size:12px">(optional — for Zapier / Make / custom integrations)</span></div>
              <form id="f-webhooks" class="form" style="margin-top:0">
                <label class="fld"><span>Subscribe webhook URL</span>
                  <input name="webhook_subscribe" type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." value="${esc(s.webhook_subscribe||'')}"/></label>
                <label class="fld"><span>Unsubscribe webhook URL</span>
                  <input name="webhook_unsubscribe" type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." value="${esc(s.webhook_unsubscribe||'')}"/></label>
                <label class="fld"><span>Open webhook URL</span>
                  <input name="webhook_open" type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." value="${esc(s.webhook_open||'')}"/></label>
                <label class="fld"><span>Click webhook URL</span>
                  <input name="webhook_click" type="url" placeholder="https://hooks.zapier.com/hooks/catch/..." value="${esc(s.webhook_click||'')}"/></label>
                <div class="form-actions"><button class="primary-btn" type="submit">Save webhooks</button></div>
              </form>
            </div>
          </div>
        </div>

        <!-- Tab 3: Suppression -->
        <div class="stab-content" data-tab="3" style="display:none">
          <div class="form">
            <div class="settings-section">
              <div class="settings-section-title">Suppression list <span class="muted" style="font-weight:400;font-size:12px">(${supCount} emails)</span></div>
              <p class="muted" style="margin:0 0 12px;font-size:12px">These emails are always skipped during sends, regardless of audience.</p>
              <div style="display:flex;gap:8px;margin-bottom:12px">
                <input id="sup-add-inp" placeholder="email@example.com (or paste multiple, one per line)" style="flex:1;padding:8px 10px;border:1px solid #d8d8db;border-radius:8px;font-size:13px"/>
                <button class="primary-btn" id="sup-add-btn">Add</button>
                <button class="ghost-btn" id="sup-export-btn" style="font-size:12px" title="Export CSV">↓ CSV</button>
                <button class="ghost-btn" id="sup-import-btn" style="font-size:12px" title="Import CSV">↑ CSV</button>
                <input id="sup-import-inp" type="file" accept=".csv,.txt" style="display:none"/>
              </div>
              <div id="sup-list" style="max-height:320px;overflow-y:auto">${supRows}</div>
            </div>
          </div>
        </div>

      </div>`;

    // Tab switching
    el.querySelectorAll('.stab').forEach(btn => btn.onclick = () => {
      const t = btn.dataset.tab;
      el.querySelectorAll('.stab').forEach(b => {
        b.style.borderBottomColor = b.dataset.tab === t ? '#1d1d1f' : 'transparent';
        b.style.color = b.dataset.tab === t ? '#1d1d1f' : '#86868b';
        b.classList.toggle('stab-active', b.dataset.tab === t);
      });
      el.querySelectorAll('.stab-content').forEach(c => c.style.display = c.dataset.tab === t ? '' : 'none');
    });

    // Save: Sending tab
    el.querySelector('#f-send').onsubmit = async ev => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(ev.target).entries());
      if (!data.include_unsubscribe_footer) data.include_unsubscribe_footer = 'false';
      if (!data.track_opens) data.track_opens = 'false';
      await window.api.settingsSave(data);
      Object.assign(s, data);
      const btn = ev.target.querySelector('.primary-btn');
      btn.textContent = 'Saved ✓'; setTimeout(() => btn.textContent = 'Save', 2000);
    };

    // Save: Images tab
    el.querySelector('#f-img').onsubmit = async ev => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(ev.target).entries());
      if (!data.ftp_secure) data.ftp_secure = 'false';
      await window.api.settingsSave(data);
      Object.assign(s, data);
      const btn = ev.target.querySelector('.primary-btn');
      btn.textContent = 'Saved ✓'; setTimeout(() => btn.textContent = 'Save', 2000);
    };

    // Save: Webhooks form
    el.querySelector('#f-webhooks').onsubmit = async ev => {
      ev.preventDefault();
      const data = Object.fromEntries(new FormData(ev.target).entries());
      await window.api.settingsSave(data);
      Object.assign(s, data);
      const btn = ev.target.querySelector('.primary-btn');
      btn.textContent = 'Saved ✓'; setTimeout(() => btn.textContent = 'Save webhooks', 2000);
    };

    // Image hosting method switcher
    el.querySelector('#img-method-sel')?.addEventListener('change', e => {
      const v = e.target.value;
      el.querySelector('#img-local-opts').style.display = v === 'local' ? '' : 'none';
      el.querySelector('#img-ftp-opts').style.display   = v === 'ftp'   ? '' : 'none';
      el.querySelector('#img-imgbb-opts').style.display = v === 'imgbb' ? '' : 'none';
    });

    // FTP test
    el.querySelector('#ftp-test-btn')?.addEventListener('click', async () => {
      const btn = el.querySelector('#ftp-test-btn');
      const res = el.querySelector('#ftp-test-result');
      btn.disabled = true; btn.textContent = 'Testing…'; res.textContent = '';
      try {
        const r = await window.api.imageTestFtp();
        res.textContent = r.ok ? '✓ ' + r.msg : '✗ ' + r.msg;
        res.style.color = r.ok ? '#1d7a3e' : '#b00020';
      } catch(err) {
        res.textContent = '✗ ' + (err.message || String(err)); res.style.color = '#b00020';
      }
      btn.disabled = false; btn.textContent = 'Test connection';
    });

    // Suppression list actions
    el.querySelector('#sup-add-btn').onclick = async () => {
      const raw = el.querySelector('#sup-add-inp').value.trim();
      if (!raw) return;
      const emails = raw.split(/[\n,;]+/).map(e => e.trim()).filter(e => e.includes('@'));
      if (!emails.length) { alert('Enter a valid email address.'); return; }
      await window.api.suppressionAdd(emails.map(email => ({ email, reason:'manual' })));
      emails.forEach(email => suppressed.unshift({ email, reason:'manual', added_at: new Date().toISOString() }));
      el.querySelector('#sup-add-inp').value = '';
      render();
      el.querySelector('.stab[data-tab="3"]')?.click();
    };

    el.querySelectorAll('.sup-del').forEach(b => b.onclick = async () => {
      await window.api.suppressionRemove(b.dataset.email);
      const idx = suppressed.findIndex(r => r.email === b.dataset.email);
      if (idx >= 0) suppressed.splice(idx, 1);
      render();
      el.querySelector('.stab[data-tab="3"]')?.click();
    });

    el.querySelector('#sup-import-btn').onclick = () => el.querySelector('#sup-import-inp').click();
    el.querySelector('#sup-import-inp').onchange = async ev => {
      const file = ev.target.files[0]; if (!file) return;
      const text = await file.text();
      const emails = text.split(/\r?\n/).map(l => l.split(',')[0].replace(/^["']|["']$/g,'').trim().toLowerCase())
        .filter(e => e.includes('@') && !e.startsWith('email'));
      if (!emails.length) { alert('No valid emails found.'); return; }
      await window.api.suppressionAdd(emails.map(email => ({ email, reason:'imported' })));
      emails.forEach(email => { if (!suppressed.find(r => r.email === email)) suppressed.unshift({ email, reason:'imported', added_at: new Date().toISOString() }); });
      ev.target.value = '';
      render();
      el.querySelector('.stab[data-tab="3"]')?.click();
      window.toast && window.toast(`Imported ${emails.length} email${emails.length===1?'':'s'}`);
    };

    el.querySelector('#sup-export-btn').onclick = () => {
      if (!suppressed.length) { alert('No suppressed emails to export.'); return; }
      const csv = 'email,reason,added_at\n' + suppressed.map(r =>
        `"${(r.email||'').replace(/"/g,'""')}","${(r.reason||'manual')}","${(r.added_at||'').slice(0,10)}"`).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
      a.download = 'suppression-list.csv'; a.click(); URL.revokeObjectURL(a.href);
    };
  }

  render();
}
