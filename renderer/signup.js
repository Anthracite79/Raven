// Signup forms view — build a hosted form, publish it to the user's website over FTP, and pull
// new signups back into the chosen audience + tags.
const H = (el, h) => { el['inner' + 'HTML'] = h; return el; };
const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function mount(el) {
  let [forms, audiences, settings] = await Promise.all([
    window.api.signupList(), window.api.audiencesList(), window.api.settingsGet(),
  ]);
  const domain = (settings.ftp_public_url || '').replace(/\/$/, '');
  const formUrl = f => (domain ? `${domain}/signup/signup-${f.slug}.html` : '');

  function cardHtml(f) {
    const tagN = JSON.parse(f.tags_json || '[]').length;
    const url = formUrl(f);
    return `<div class="card"><div class="card-main">
      <div class="card-title-row"><strong>${esc(f.name)}</strong>
        <span class="stat-chip">&rarr; ${esc(f.audience_name || '—')}</span>
        ${tagN ? `<span class="stat-chip">${tagN} tag${tagN > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="muted" style="margin-top:4px;font-size:12px">${url
        ? `<a href="#" class="su-link" data-copy="${esc(url)}" title="Click to copy">${esc(url)}</a>`
        : 'Publish to get a shareable web address'}</div></div>
      <div class="card-actions">
        <button class="primary-btn" data-pub="${f.id}">Publish</button>
        <button class="ghost-btn" data-edit="${f.id}">Edit</button>
        <button class="ghost-btn" data-del="${f.id}">Delete</button></div></div>`;
  }

  function render() {
    H(el, `
      <div class="view-head"><div class="view-title">Signup forms</div>
        <div style="display:flex;gap:8px">
          <button class="ghost-btn" id="su-sync" title="Fetch new signups from your website">&#8635; Sync signups</button>
          <button class="primary-btn" id="su-new">New form</button>
        </div></div>
      <div class="view-body" id="su-body"></div>`);
    const body = el.querySelector('#su-body');
    if (!domain) {
      H(body, `<div class="empty">To host a signup form, first connect your website's FTP.<br>Go to <b>Settings &rarr; Images</b>, enter your FTP details and the <b>Public domain URL</b>, then come back here.</div>`);
    } else if (!forms.length) {
      H(body, `<div class="empty">No signup forms yet. Create one to collect subscribers from your website — it hosts on your own site and syncs new signups into Raven.</div>`);
    } else {
      H(body, forms.map(cardHtml).join(''));
      wire(body);
    }
    el.querySelector('#su-new').onclick = () => openForm({});
    el.querySelector('#su-sync').onclick = doSync;
  }

  function wire(body) {
    body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openForm(forms.find(f => f.id == b.dataset.edit)));
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const f = forms.find(x => x.id == b.dataset.del);
      if (!confirm(`Delete signup form "${f.name}"?\n\nThe page stays on your website until you remove it there, but Raven stops tracking it.`)) return;
      await window.api.signupDelete(f.id);
      forms = await window.api.signupList(); render();
    });
    body.querySelectorAll('[data-copy]').forEach(b => b.onclick = e => {
      e.preventDefault();
      navigator.clipboard?.writeText(b.dataset.copy);
      if (window.toast) window.toast('Link copied', 'success');
    });
    body.querySelectorAll('[data-pub]').forEach(b => b.onclick = async () => {
      b.disabled = true; const t = b.textContent; b.textContent = 'Publishing…';
      try {
        const r = await window.api.signupPublish(Number(b.dataset.pub));
        navigator.clipboard?.writeText(r.formUrl);
        if (window.toast) window.toast('Published & link copied — ' + r.formUrl, 'success', 6000);
      } catch (err) {
        if (window.toast) window.toast('Publish failed: ' + (err.message || err).replace(/^Error: /, ''), 'error', 7000);
      } finally { b.disabled = false; b.textContent = t; }
    });
  }

  async function doSync() {
    const btn = el.querySelector('#su-sync'); if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
    try {
      const r = await window.api.signupSync();
      if (window.toast) window.toast(r.imported ? `Synced — ${r.imported} new signup${r.imported > 1 ? 's' : ''} added` : 'Synced — no new signups', 'success');
      forms = await window.api.signupList(); render();
    } catch (err) {
      if (window.toast) window.toast('Sync failed: ' + (err.message || err).replace(/^Error: /, ''), 'error', 7000);
      if (btn) { btn.disabled = false; btn.innerText = '↻ Sync signups'; }
    }
  }

  async function openForm(f) {
    const dlg = document.createElement('div'); dlg.className = 'modal';
    const audId = f.audience_id || audiences[0]?.id;
    H(dlg, `<div class="modal-card" style="max-width:540px"><form id="sf" class="form">
      <h3 style="margin:0 0 12px">${f.id ? 'Edit' : 'New'} signup form</h3>
      <label class="fld"><span>Form name <span class="muted">(internal — not shown to visitors)</span></span>
        <input name="name" value="${esc(f.name || '')}" required placeholder="Festival mailing list"/></label>
      <label class="fld"><span>Add signups to audience</span>
        <select name="audience" id="sf-aud">${audiences.map(a => `<option value="${a.id}" ${a.id == audId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <div class="fld"><span>Apply these tags to everyone who signs up</span><div id="sf-tags" class="chkrow muted">Loading…</div></div>
      <div class="fld"><span>Fields to ask for on the form</span><div id="sf-fields" class="chkrow muted">Loading…</div></div>
      <label class="fld"><span>Heading</span><input name="heading" value="${esc(f.heading || '')}" placeholder="Join our mailing list"/></label>
      <label class="fld"><span>Sub-heading <span class="muted">(optional)</span></span><input name="subheading" value="${esc(f.subheading || '')}" placeholder="Festival news, lineup drops & ticket alerts"/></label>
      <div style="display:grid;grid-template-columns:1fr 120px;gap:0 12px">
        <label class="fld"><span>Button text</span><input name="button_text" value="${esc(f.button_text || 'Sign up')}"/></label>
        <label class="fld"><span>Accent colour</span><input name="accent" type="color" value="${esc(f.accent || '#1d7a3e')}" style="height:40px;padding:2px"/></label>
      </div>
      <label class="fld"><span>Thank-you message</span><input name="thanks" value="${esc(f.thanks || "You're on the list! Thanks for signing up.")}"/></label>
      <div class="form-actions"><button type="button" class="ghost-btn" id="sf-x">Cancel</button><button class="primary-btn">Save form</button></div>
    </form></div>`);
    document.body.appendChild(dlg);

    async function loadAudienceBits(aid) {
      const tags = await window.api.tagsList(aid);
      const aud = audiences.find(a => a.id == aid);
      const custom = JSON.parse(aud?.fields_json || '[]');
      const selTags = JSON.parse(f.tags_json || '[]');
      const selFields = JSON.parse(f.fields_json || '["first_name"]');
      H(dlg.querySelector('#sf-tags'), tags.length
        ? tags.map(t => `<label class="chk"><input type="checkbox" class="sf-tag" value="${t.id}" ${selTags.includes(t.id) ? 'checked' : ''}/> <span>${esc(t.name)}</span></label>`).join('')
        : '<span class="muted">No tags in this audience yet — add some in Audiences &rarr; Contacts.</span>');
      const opts = [{ key: 'first_name', label: 'First name' }, { key: 'surname', label: 'Surname' }, ...custom.map(c => ({ key: c.key, label: c.label }))];
      H(dlg.querySelector('#sf-fields'),
        `<label class="chk"><input type="checkbox" checked disabled/> <span>Email address <span class="muted">(always)</span></span></label>`
        + opts.map(o => `<label class="chk"><input type="checkbox" class="sf-field" value="${esc(o.key)}" ${selFields.includes(o.key) ? 'checked' : ''}/> <span>${esc(o.label)}</span></label>`).join(''));
    }
    await loadAudienceBits(audId);
    dlg.querySelector('#sf-aud').onchange = e => loadAudienceBits(Number(e.target.value));
    dlg.querySelector('#sf-x').onclick = () => dlg.remove();
    dlg.querySelector('#sf').onsubmit = async ev => {
      ev.preventDefault();
      const tagIds = [...dlg.querySelectorAll('.sf-tag:checked')].map(i => Number(i.value));
      const fields = [...dlg.querySelectorAll('.sf-field:checked')].map(i => i.value);
      const payload = {
        id: f.id, name: ev.target.name.value.trim(), audienceId: Number(ev.target.audience.value),
        tagIds, fields, heading: ev.target.heading.value.trim(), subheading: ev.target.subheading.value.trim(),
        button_text: ev.target.button_text.value.trim(), thanks: ev.target.thanks.value.trim(), accent: ev.target.accent.value,
      };
      await window.api.signupSave(payload);
      dlg.remove();
      forms = await window.api.signupList(); render();
      if (window.toast) window.toast('Saved — click Publish to put it live on your site', 'success', 4000);
    };
  }

  render();
  // Pull any new signups quietly whenever this view is opened.
  if (domain && forms.length) doSync();
}
