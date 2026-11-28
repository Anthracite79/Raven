export async function mount(el, ctx) {
  const list = await window.api.audiencesList();
  el.innerHTML = `
    <div class="view-head"><div class="view-title">Audiences</div>
      <div style="display:flex;gap:8px">
        <button class="ghost-btn" id="find-dups">&#128270; Find duplicates</button>
        <button class="primary-btn" id="add">New audience</button>
      </div></div>
    <div class="view-body" id="body"></div>`;
  const body = el.querySelector('#body');
  body.innerHTML = list.length ? list.map(a => {
    const customCount = (JSON.parse(a.fields_json||'[]')).length;
    const bouncedNote = a.bounced_count > 0 ? `<span class="stat-chip chip-warn" style="margin-left:6px">&#9888; ${a.bounced_count} bounced</span>` : '';
    return `<div class="card"><div class="card-main">
      <div class="card-title-row"><strong>${a.name}</strong><span class="stat-chip">&#128101; ${a.subscriber_count} subscribers</span>${bouncedNote}${(() => {
        if (!a.total_sent) return '';
        const openRate = a.total_sent ? Math.round(a.total_opens / a.total_sent * 100) : 0;
        return ` <span class="stat-chip" style="background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0" title="${a.total_opens} unique opens out of ${a.total_sent} sent">&#128200; ${openRate}% opens</span>`;
      })()}</div>
      <div class="muted" style="margin-top:3px">${customCount ? customCount + ' custom field' + (customCount>1?'s':'') : 'No custom fields'}</div></div>
      <div class="card-actions">
        <button class="primary-btn" data-open="${a.id}">Contacts</button>
        <button class="ghost-btn" data-copy="${a.id}">Copy to…</button>
        <button class="ghost-btn" data-edit="${a.id}">Edit</button>
        <button class="ghost-btn" data-del="${a.id}">Delete</button></div></div>`;
  }).join('')
    : `<div class="empty">No audiences yet. Create one to manage your subscribers.</div>`;

  el.querySelector('#add').onclick = () => openForm({ fields: [] });
  el.querySelector('#find-dups').onclick = async () => {
    const dups = await window.api.findDuplicates();
    if (!dups.length) { alert('No duplicate emails found across your audiences.'); return; }
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:560px"><h3 style="margin:0 0 14px">Duplicate contacts (${dups.length})</h3>
      <p class="muted" style="margin:0 0 12px;font-size:13px">These email addresses appear in multiple audiences.</p>
      <div style="max-height:320px;overflow-y:auto">
      <table class="tbl"><thead><tr><th>Email</th><th>Count</th><th>Audiences</th></tr></thead><tbody>
      ${dups.map(d => `<tr><td>${d.email}</td><td>${d.n}</td><td class="muted" style="font-size:12px">${d.audiences}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="form-actions"><button class="primary-btn" id="dup-close">Close</button></div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#dup-close').onclick = () => dlg.remove();
  };
  body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const a = list.find(x => x.id == b.dataset.edit); openForm({ ...a, fields: JSON.parse(a.fields_json || '[]') });
  });
  body.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    const fromId = Number(b.dataset.copy);
    const fromAud = list.find(a => a.id === fromId);
    if (list.length < 2) { alert('You need at least 2 audiences to copy contacts between them.'); return; }
    const otherAuds = list.filter(a => a.id !== fromId);
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:400px"><h3 style="margin:0 0 14px">Copy contacts from "${fromAud?.name}"</h3>
      <label class="fld"><span>Copy to audience</span><select id="copy-to-sel">
        ${otherAuds.map(a => `<option value="${a.id}">${a.name}</option>`).join('')}
      </select></label>
      <label class="fld"><span>Which contacts</span><select id="copy-filter">
        <option value="subscribed">Subscribed only</option>
        <option value="all">All (including bounced/unsubscribed)</option>
      </select></label>
      <div class="form-actions"><button class="ghost-btn" id="copy-cancel">Cancel</button>
        <button class="primary-btn" id="copy-go">Copy contacts</button></div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#copy-cancel').onclick = () => dlg.remove();
    dlg.querySelector('#copy-go').onclick = async () => {
      const toId = Number(dlg.querySelector('#copy-to-sel').value);
      const filter = dlg.querySelector('#copy-filter').value;
      dlg.querySelector('#copy-go').textContent = 'Copying…';
      const r = await window.api.copyContactsToAudience(fromId, toId, filter);
      dlg.remove();
      alert(`Copied ${r.copied} contacts. ${r.skipped} already existed in the target audience.`);
      mount(el, ctx);
    };
  });
  body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (confirm('Delete audience and ALL its contacts?')) {
      const undo = await window.api.audienceDelete(Number(b.dataset.del));
      await mount(el, ctx);
      if (undo && undo.trashId) window.toastAction(`Deleted "${undo.label}" and its contacts`, 'Undo', async () => {
        await window.api.trashRestore(undo.trashId);
        await mount(el, ctx);
        window.toast('Audience and contacts restored', 'success');
      }, 15000);
    }
  });
  body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
    ctx.params = { audienceId: Number(b.dataset.open) };
    import('./contacts.js').then(m => { el.innerHTML=''; m.mount(el, ctx); });
  });

  function openForm(a) {
    body.innerHTML = `<form id="f" class="form">
      <label class="fld"><span>Audience name</span><input name="name" value="${a.name||''}" required /></label>
      <div>
        <div class="muted" style="margin-bottom:8px">Every contact already has <b>First name</b>, <b>Surname</b>, and <b>Email</b> (first name and email are required). Add extra custom fields below — they become merge tags like <b>{{key}}</b>.</div>
        <div id="fields"></div>
        <button type="button" class="ghost-btn" id="addfield">+ Add custom field</button>
      </div>
      <label class="fld fld-toggle" style="margin-top:8px"><input type="checkbox" id="double-optin" ${a.double_optin ? 'checked' : ''}/><span><b>Double opt-in</b> — send a confirmation email before activating new subscribers from the signup form</span></label>
      <div class="form-actions"><button type="button" class="ghost-btn" id="cancel">Cancel</button>
        <button class="primary-btn">Save audience</button></div></form>`;
    const fieldsEl = body.querySelector('#fields');
    const draw = () => {
      const TYPES = ['text','number','date','url','phone','dropdown'];
      fieldsEl.innerHTML = a.fields.map((f, i) => `
        <div class="row" style="gap:6px">
          <input data-k="${i}" placeholder="key (e.g. company)" value="${f.key||''}" style="flex:2" />
          <input data-l="${i}" placeholder="Label (e.g. Company)" value="${f.label||''}" style="flex:2" />
          <select data-ty="${i}" style="flex:1">${TYPES.map(t=>`<option value="${t}" ${f.type===t?'selected':''}>${t}</option>`).join('')}</select>
          <button type="button" class="ghost-btn" data-rm="${i}">&#10005;</button></div>`).join('');
      fieldsEl.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { a.fields.splice(Number(b.dataset.rm),1); draw(); });
      fieldsEl.querySelectorAll('[data-k]').forEach(i => i.oninput = e => a.fields[Number(i.dataset.k)].key = e.target.value.trim().toLowerCase().replace(/\s+/g,'_'));
      fieldsEl.querySelectorAll('[data-l]').forEach(i => i.oninput = e => a.fields[Number(i.dataset.l)].label = e.target.value);
      fieldsEl.querySelectorAll('[data-ty]').forEach(i => i.onchange = e => a.fields[Number(i.dataset.ty)].type = e.target.value);
    };
    draw();
    body.querySelector('#addfield').onclick = () => { a.fields.push({ key:'', label:'', type:'text' }); draw(); };
    body.querySelector('#cancel').onclick = () => mount(el, ctx);
    body.querySelector('#f').onsubmit = async (ev) => {
      ev.preventDefault();
      const double_optin = body.querySelector('#double-optin')?.checked ? 1 : 0;
      await window.api.audienceSave({ id: a.id, name: ev.target.name.value, fields: a.fields.filter(f => f.key), double_optin });
      mount(el, ctx);
    };
  }
}
