const DEFAULT_FIELDS = [
  { key: 'first_name', label: 'First name' },
  { key: 'surname', label: 'Surname' },
];

export async function mount(el, ctx) {
  const audienceId = ctx.params.audienceId;
  const audiences = await window.api.audiencesList();
  const audience = audiences.find(a => a.id === audienceId);
  if (!audience) { el.innerHTML = '<div class="empty">Audience not found.</div>'; return; }
  const customFields = JSON.parse(audience.fields_json || '[]').filter(f => !DEFAULT_FIELDS.some(d => d.key === f.key));
  const fields = [...DEFAULT_FIELDS, ...customFields];
  let [contacts, tags, engagementMap] = await Promise.all([
    window.api.contactsList({ audienceId }),
    window.api.tagsList(audienceId),
    window.api.contactsEngagementScores(audienceId).catch(() => ({})),
  ]);

  el.innerHTML = `
    <div class="view-head">
      <div class="view-title">${audience.name}
        <span class="muted" style="font-size:14px;font-weight:400" id="count-label"></span>
      </div>
      <div style="display:flex;gap:8px">
        <button class="ghost-btn" id="back">&#8249; Audiences</button>
        <button class="ghost-btn" id="tagsbtn">Manage tags</button>
        <button class="ghost-btn" id="export">Export CSV</button>
        <button class="ghost-btn hidden" id="resubscribe" style="color:#166534">Re-subscribe bounced</button>
        <button class="ghost-btn" id="copy-audience-btn" title="Copy contacts to another audience">Copy to…</button>
        <button class="ghost-btn" id="paste-csv" title="Paste CSV or tab-separated data directly">Paste data</button>
        <button class="ghost-btn" id="import-url" title="Import contacts from a URL (Google Sheets, etc.)">From URL</button>
        <button class="ghost-btn" id="import">Import file</button>
        <button class="ghost-btn" id="merge-dupes-btn" title="Find and merge duplicate contacts">Merge duplicates</button>
        <button class="primary-btn" id="add">Add contact</button>
      </div>
    </div>
    <div class="view-body">
      <div id="stats-bar" style="display:flex;gap:10px;margin-bottom:10px;flex-wrap:wrap"></div>
      <div class="contacts-toolbar">
        <input id="search" class="search" placeholder="Search by name, email, or any field…" />
        <select id="status-filter" class="status-filter">
          <option value="">All statuses</option>
          <option value="subscribed">Subscribed</option>
          <option value="unsubscribed">Unsubscribed</option>
          <option value="bounced">Bounced</option>
        </select>
        <select id="tag-filter" class="status-filter" style="min-width:120px">
          <option value="">All tags</option>
        </select>
        <select id="engage-filter" class="status-filter">
          <option value="">All engagement</option>
          <option value="hot">Hot (&ge;50)</option>
          <option value="warm">Warm (20-49)</option>
          <option value="active">Any activity</option>
          <option value="none">No activity</option>
        </select>
      </div>
      <div class="bulk-bar hidden" id="bulk-bar">
        <span id="sel-count"></span>
        <button class="ghost-btn" id="bulk-tag">Apply tag…</button>
        <button class="ghost-btn" id="bulk-untag">Remove tag…</button>
        <button class="ghost-btn" id="bulk-status">Change status…</button>
        <button class="ghost-btn" id="bulk-delete" style="color:#c85000">Delete selected</button>
        <button class="ghost-btn" id="bulk-clear">Clear</button>
      </div>
      <table class="tbl"><thead><tr>
        <th style="width:32px"><input type="checkbox" id="sel-all" title="Select all visible"/></th>
        <th class="sortable" data-sort="email">Email <span class="sort-icon" data-sicon="email"></span></th><th>Status</th>
        ${fields.map(f=>`<th class="sortable" data-sort="${f.key}">${f.label} <span class="sort-icon" data-sicon="${f.key}"></span></th>`).join('')}
        <th>Tags</th><th title="Engagement based on opens & clicks">Engage</th><th title="Campaigns sent to this contact" style="text-align:center">Sent</th><th></th>
      </tr></thead>
      <tbody id="rows"></tbody></table>
      <input id="file" type="file" accept=".csv,.xlsx,.xls" class="hidden" />
      <div class="pager hidden" id="pager"></div>
    </div>`;

  el.querySelector('#back').onclick = () => ctx.go('audiences');
  el.querySelector('#tagsbtn').onclick = () => openTagManager();

  const rowsEl = el.querySelector('#rows');
  const tagName = id => tags.find(t => t.id === id)?.name || '';
  const tagChip = id => { const t = tags.find(x => x.id === id); return t ? `<span class="chip" style="${t.color ? `background:${t.color}20;color:${t.color};border:1px solid ${t.color}40` : ''}">${t.name}</span>` : ''; };

  const engageBadge = c => {
    const e = engagementMap[c.id];
    if (!e) return '';
    const score = Math.min(100, e.opens * 10 + e.clicks * 20);
    const [bg, color, label] = score >= 50 ? ['#fef2f2','#dc2626','🔥 Hot']
      : score >= 20 ? ['#fff7ed','#d97706','♨ Warm']
      : ['#f0fdf4','#16a34a','✓ Active'];
    const title = e.opens + ' opens, ' + e.clicks + ' clicks';
    return '<span class="chip" style="background:' + bg + ';color:' + color + ';border:1px solid ' + color + '30;font-size:10px" title="' + title + '">' + label + '</span>';
  };
  let sortBy = 'email', sortDir = 1, page = 1;
  const PAGE_SIZE = 200;

  function getFilter() {
    return {
      text: el.querySelector('#search')?.value.toLowerCase() || '',
      status: el.querySelector('#status-filter')?.value || '',
      tagId: Number(el.querySelector('#tag-filter')?.value || 0),
      engage: el.querySelector('#engage-filter')?.value || '',
    };
  }

  function draw() {
    const { text, status, tagId, engage } = getFilter();
    const key = text + '|' + status + '|' + tagId + '|' + engage;
    if ((draw._lastKey || '') !== key) { page = 1; }
    draw._lastKey = key;
    const shown = contacts.filter(c => {
      if (status && c.status !== status) return false;
      if (tagId && !(c.tagIds||[]).includes(tagId)) return false;
      if (engage) {
        const e = engagementMap[c.id];
        const score = e ? (e.opens * 10 + e.clicks * 20) : 0;
        if (engage === 'hot' && score < 50) return false;
        if (engage === 'warm' && (score < 20 || score >= 50)) return false;
        if (engage === 'active' && score === 0) return false;
        if (engage === 'none' && score > 0) return false;
      }
      if (!text) return true;
      const fieldVals = Object.values(c.fields || {}).map(v => String(v||'').toLowerCase()).join(' ');
      return c.email.toLowerCase().includes(text) || fieldVals.includes(text) ||
        (c.notes||'').toLowerCase().includes(text);
    }).sort((a, b) => {
      let av = sortBy === 'email' ? a.email : (a.fields?.[sortBy] || '');
      let bv = sortBy === 'email' ? b.email : (b.fields?.[sortBy] || '');
      return String(av).localeCompare(String(bv)) * sortDir;
    });
    const total = shown.length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    if (page > totalPages) page = Math.max(1, totalPages);
    const paginated = shown.slice((page-1) * PAGE_SIZE, page * PAGE_SIZE);
    el.querySelector('#count-label').textContent = total === contacts.length
      ? `— ${total}`
      : `— ${total} of ${contacts.length}`;
    const statsBar = el.querySelector('#stats-bar');
    if (statsBar) {
      const sub = contacts.filter(c => c.status === 'subscribed').length;
      const unsub = contacts.filter(c => c.status === 'unsubscribed').length;
      const bounced = contacts.filter(c => c.status === 'bounced').length;
      const subIds = contacts.filter(c => c.status === 'subscribed').map(c => c.id);
      const engaged = subIds.filter(id => engagementMap[id]).length;
      const engRate = sub > 0 ? Math.round(engaged / sub * 100) : 0;
      const chip = (label, n, color) => `<span style="background:${color}18;color:${color};border:1px solid ${color}30;border-radius:6px;padding:4px 10px;font-family:Arial,sans-serif;font-size:12px;font-weight:600">${label} <b>${n}</b></span>`;
      const healthColor = engRate >= 30 ? '#22c55e' : engRate >= 10 ? '#f59e0b' : sub > 0 ? '#ef4444' : '#6b7280';
      const healthLabel = engRate >= 30 ? 'Excellent' : engRate >= 10 ? 'Good' : sub > 0 ? 'Needs work' : '—';
      statsBar.innerHTML = chip('✉ Subscribed', sub, '#22c55e')
        + chip('⊘ Unsubscribed', unsub, '#6b7280')
        + chip('↩ Bounced', bounced, '#ef4444')
        + (sub > 0 ? chip('⚡ Engaged', `${engaged} (${engRate}%)`, '#8b5cf6') : '')
        + `<span title="Based on % of subscribers who have opened at least one email" style="background:${healthColor}18;color:${healthColor};border:1px solid ${healthColor}30;border-radius:6px;padding:4px 10px;font-family:Arial,sans-serif;font-size:12px;font-weight:600;cursor:default">● Health: <b>${healthLabel}</b></span>`
        + ((bounced > 0 || unsub > 0) ? `<button class="ghost-btn" id="clean-list-btn" style="font-size:11px;padding:3px 8px;color:#6b7280;margin-left:4px" title="Remove bounced + unsubscribed to improve deliverability">🧹 Clean list (${bounced + unsub})</button>` : '');
    }
    rowsEl.innerHTML = paginated.length ? paginated.map(c => `<tr data-id="${c.id}">
      <td style="width:32px"><input type="checkbox" class="row-check" value="${c.id}"/></td>
      <td>${c.email}</td>
      <td><span class="badge ${c.status}">${c.status}</span></td>
      ${fields.map(f=>`<td>${c.fields?.[f.key]??''}</td>`).join('')}
      <td>${(c.tagIds||[]).map(tagChip).filter(Boolean).join('')}${c.notes ? '<span class="chip" title="'+c.notes+'" style="background:#fff3cd;color:#7a5800">&#128204;</span>' : ''}</td>
      <td>${engageBadge(c)}</td>
      <td class="muted" style="text-align:center;font-size:12px" title="Campaigns received">${c.send_count||0}</td>
      <td class="row-actions">
        <button class="ghost-btn" data-hist="${c.id}" title="Send history">&#128202;</button>
        <button class="ghost-btn" data-edit="${c.id}">Edit</button>
        <button class="ghost-btn" data-del="${c.id}">&#10005;</button>
      </td></tr>`).join('')
      : `<tr><td colspan="${fields.length+6}" class="empty" style="padding:20px">No contacts match your search.</td></tr>`;
    // Pagination nav
    const pager = el.querySelector('#pager');
    if (pager) {
      if (totalPages > 1) {
        pager.innerHTML = `<span class="muted" style="font-size:12px">Page ${page} of ${totalPages} (${total} contacts)</span>
          <button class="ghost-btn" ${page<=1?'disabled':''} id="prev-page">&#8249; Prev</button>
          <button class="ghost-btn" ${page>=totalPages?'disabled':''} id="next-page">Next &#8250;</button>`;
        pager.querySelector('#prev-page')?.addEventListener('click', () => { page--; draw(); });
        pager.querySelector('#next-page')?.addEventListener('click', () => { page++; draw(); });
        pager.classList.remove('hidden');
      } else { pager.classList.add('hidden'); }
    }
    rowsEl.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => openHistory(contacts.find(c => c.id == b.dataset.hist)));
    rowsEl.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openForm(contacts.find(c => c.id == b.dataset.edit)));
    rowsEl.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this contact?')) return;
      const undo = await window.api.contactDelete(Number(b.dataset.del));
      contacts = await window.api.contactsList({ audienceId }); draw();
      if (undo && undo.trashId) window.toastAction(`Deleted ${undo.label}`, 'Undo', async () => {
        await window.api.trashRestore(undo.trashId);
        contacts = await window.api.contactsList({ audienceId }); draw();
        window.toast('Contact restored', 'success');
      });
    });
  }

  // Bulk selection state
  const getSelected = () => [...(rowsEl?.querySelectorAll('.row-check:checked') || [])].map(i => Number(i.value));
  const refreshBulkBar = () => {
    const ids = getSelected();
    const bar = el.querySelector('#bulk-bar');
    if (!bar) return;
    bar.classList.toggle('hidden', ids.length === 0);
    const sc = el.querySelector('#sel-count');
    if (sc) sc.textContent = `${ids.length} selected`;
  };
  rowsEl.addEventListener('change', e => { if (e.target.classList.contains('row-check')) refreshBulkBar(); });
  el.addEventListener('change', e => {
    if (e.target.id === 'sel-all') {
      rowsEl.querySelectorAll('.row-check').forEach(c => c.checked = e.target.checked);
      refreshBulkBar();
    }
  });
  el.querySelector('#bulk-clear').onclick = () => {
    rowsEl.querySelectorAll('.row-check').forEach(c => c.checked = false);
    const sa = el.querySelector('#sel-all'); if (sa) sa.checked = false;
    refreshBulkBar();
  };
  el.querySelector('#bulk-delete').onclick = async () => {
    const ids = getSelected();
    if (!ids.length) return;
    if (!confirm(`Delete ${ids.length} contact${ids.length===1?'':'s'}?`)) return;
    const res = await window.api.contactsDeleteMany(ids);
    contacts = await window.api.contactsList({ audienceId }); draw();
    if (res && res.trashIds && res.trashIds.length) {
      window.toastAction(`Deleted ${res.deleted} contact${res.deleted === 1 ? '' : 's'}`, 'Undo', async () => {
        const r = await window.api.trashRestoreMany(res.trashIds);
        contacts = await window.api.contactsList({ audienceId }); draw();
        window.toast(`${r.restored} contact${r.restored === 1 ? '' : 's'} restored`, 'success');
      });
    }
  };
  el.querySelector('#bulk-status').onclick = async () => {
    const ids = getSelected(); if (!ids.length) return;
    const status = prompt('Set status to: subscribed, unsubscribed, or bounced', 'unsubscribed');
    if (!['subscribed','unsubscribed','bounced'].includes(status)) return;
    await Promise.all(ids.map(id => {
      const c = contacts.find(x => x.id === id);
      if (c) return window.api.contactSave({ ...c, id, audienceId, fields: c.fields, status });
    }));
    contacts = await window.api.contactsList({ audienceId }); draw();
  };
  el.querySelector('#bulk-tag').onclick = async () => {
    const ids = getSelected(); if (!ids.length) return;
    if (!tags.length) { alert('No tags defined yet — add tags first via "Manage tags".'); return; }
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:340px">
      <h3 style="margin:0 0 12px">Apply tag to ${ids.length} contact${ids.length===1?'':'s'}</h3>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px" id="btags">
        ${tags.map(t => `<button class="chip" data-tid="${t.id}" style="cursor:pointer;${t.color ? `background:${t.color}20;color:${t.color};border:1px solid ${t.color}40` : ''}; padding:4px 10px">${t.name}</button>`).join('')}
      </div>
      <div class="form-actions"><button class="ghost-btn" id="btx">Cancel</button></div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#btx').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
    dlg.querySelector('#btags').onclick = async e => {
      const btn = e.target.closest('[data-tid]'); if (!btn) return;
      dlg.remove();
      const tagId = Number(btn.dataset.tid);
      await Promise.all(ids.map(async id => {
        const c = contacts.find(x => x.id === id);
        const existing = c?.tagIds || [];
        if (!existing.includes(tagId)) await window.api.contactSetTags(id, [...existing, tagId]);
      }));
      contacts = await window.api.contactsList({ audienceId }); draw();
    };
  };

  el.querySelector('#bulk-untag').onclick = async () => {
    const ids = getSelected(); if (!ids.length) return;
    const usedTagIds = new Set(ids.flatMap(id => contacts.find(x => x.id === id)?.tagIds || []));
    const usedTags = tags.filter(t => usedTagIds.has(t.id));
    if (!usedTags.length) { alert('None of the selected contacts have any tags.'); return; }
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:340px">
      <h3 style="margin:0 0 12px">Remove tag from ${ids.length} contact${ids.length===1?'':'s'}</h3>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px" id="rbtags">
        ${usedTags.map(t => `<button class="chip" data-tid="${t.id}" style="cursor:pointer;${t.color ? `background:${t.color}20;color:${t.color};border:1px solid ${t.color}40` : ''}; padding:4px 10px">${t.name}</button>`).join('')}
      </div>
      <div class="form-actions"><button class="ghost-btn" id="rbtx">Cancel</button></div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#rbtx').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
    dlg.querySelector('#rbtags').onclick = async e => {
      const btn = e.target.closest('[data-tid]'); if (!btn) return;
      dlg.remove();
      const tagId = Number(btn.dataset.tid);
      await Promise.all(ids.map(async id => {
        const c = contacts.find(x => x.id === id);
        const existing = c?.tagIds || [];
        if (existing.includes(tagId)) await window.api.contactSetTags(id, existing.filter(t => t !== tagId));
      }));
      contacts = await window.api.contactsList({ audienceId }); draw();
    };
  };

  // Sortable column headers
  el.addEventListener('click', e => {
    const th = e.target.closest('th.sortable');
    if (!th) return;
    const col = th.dataset.sort;
    if (sortBy === col) sortDir *= -1; else { sortBy = col; sortDir = 1; }
    // Update sort icons
    el.querySelectorAll('[data-sicon]').forEach(s => {
      s.textContent = s.dataset.sicon !== col ? '' : (sortDir === 1 ? '↑' : '↓');
    });
    draw();
  });
  // Set initial sort icon for email
  const emailIcon = el.querySelector('[data-sicon="email"]');
  if (emailIcon) emailIcon.textContent = '↑';

  // ponytail: search wired above
  el.querySelector('#status-filter').onchange = () => {
    draw();
    const isBouncedFilter = el.querySelector('#status-filter').value === 'bounced';
    el.querySelector('#resubscribe').classList.toggle('hidden', !isBouncedFilter);
  };
  // Populate tag filter dropdown and wire change
  const tagFilterEl = el.querySelector('#tag-filter');
  tags.forEach(t => { const o = new Option(t.name, t.id); tagFilterEl.appendChild(o); });
  tagFilterEl.onchange = () => draw();
  el.querySelector('#engage-filter').onchange = () => draw();
  el.querySelector('#search').oninput = () => draw();
  el.querySelector('#resubscribe').onclick = async () => {
    const bounced = contacts.filter(c => c.status === 'bounced').map(c => c.id);
    if (!bounced.length) return;
    if (!confirm(`Re-subscribe ${bounced.length} bounced contact${bounced.length===1?'':'s'}? Only do this if you have confirmation they want to receive emails again.`)) return;
    await window.api.contactsResubscribe(bounced);
    contacts = await window.api.contactsList({ audienceId }); draw();
  };
  el.querySelector('#merge-dupes-btn').onclick = async () => {
    const btn = el.querySelector('#merge-dupes-btn');
    btn.disabled = true; btn.textContent = 'Scanning\u2026';
    const groups = await window.api.findDuplicates().catch(() => []);
    btn.disabled = false; btn.textContent = 'Merge duplicates';
    if (!groups.length) { window.toast && window.toast('No duplicates found across all audiences', 'success'); return; }

    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const KIND = {
      exact: ['#fee2e2', '#991b1b', 'Same address'],
      alias: ['#fef3c7', '#92400e', 'Same Gmail mailbox'],
      name:  ['#e0e7ff', '#3730a3', 'Same name'],
    };
    const H = (n, h) => { n['inner' + 'HTML'] = h; };

    const card = (g, gi) => {
      const [bg, fg, label] = KIND[g.kind] || KIND.exact;
      const rows = g.members.map((m, i) => `
        <label style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-top:1px solid #f0f0f2;cursor:pointer">
          <input type="radio" name="keep-${gi}" value="${m.id}" ${i === 0 ? 'checked' : ''} style="flex-shrink:0"/>
          <span style="flex:1;min-width:0">
            <span style="font-family:ui-monospace,Menlo,monospace;font-size:12px">${esc(m.email)}</span>
            ${m.name ? `<span class="muted" style="font-size:11px"> \u00b7 ${esc(m.name)}</span>` : ''}
            <br><span class="muted" style="font-size:11px">${esc(m.audience_name)} \u00b7 ${m.sent} sent${m.status !== 'subscribed' ? ' \u00b7 ' + esc(m.status) : ''}${i === 0 ? ' \u00b7 suggested' : ''}</span>
          </span>
        </label>`).join('');
      return `<div class="dupe-group" data-gi="${gi}" style="border:1px solid #e6e6e9;border-radius:10px;margin-bottom:10px;overflow:hidden">
        <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:#fafafa">
          <span style="background:${bg};color:${fg};font-size:10px;font-weight:700;padding:2px 7px;border-radius:20px;text-transform:uppercase;letter-spacing:.04em">${label}</span>
          <span style="flex:1;font-size:12px;font-weight:600">${g.members.length} records</span>
          <button class="ghost-btn dupe-merge" data-gi="${gi}" style="font-size:11px;padding:3px 9px">Merge into selected</button>
          <button class="ghost-btn dupe-del" data-gi="${gi}" style="font-size:11px;padding:3px 9px;color:#b00020">Delete others</button>
        </div>${rows}</div>`;
    };

    const dlg = document.createElement('div'); dlg.className = 'modal';
    H(dlg, `<div class="modal-card" style="max-width:700px;width:95%">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="margin:0">Duplicate contacts (${groups.length} group${groups.length === 1 ? '' : 's'})</h3>
        <button class="ghost-btn" id="merge-close">\u2715 Close</button>
      </div>
      <p class="muted" style="font-size:12px;margin:0 0 12px">Pick the record to <b>keep</b> in each group. <b>Merge</b> moves send history and tags onto it, then removes the others. <b>Delete others</b> removes them without merging. Both can be undone.</p>
      <div id="dupe-list" style="max-height:60vh;overflow-y:auto">${groups.map(card).join('')}</div>
    </div>`);
    document.body.appendChild(dlg);
    dlg.querySelector('#merge-close').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };

    const refresh = async () => { contacts = await window.api.contactsList({ audienceId }); draw(); };
    const chosen = gi => {
      const r = dlg.querySelector(`input[name="keep-${gi}"]:checked`);
      return r ? Number(r.value) : null;
    };
    const dropGroup = gi => {
      dlg.querySelector(`.dupe-group[data-gi="${gi}"]`)?.remove();
      if (!dlg.querySelectorAll('.dupe-group').length) dlg.remove();
    };

    dlg.addEventListener('click', async e => {
      const mBtn = e.target.closest('.dupe-merge');
      const dBtn = e.target.closest('.dupe-del');
      if (!mBtn && !dBtn) return;
      const gi = Number((mBtn || dBtn).dataset.gi);
      const g = groups[gi];
      const keepId = chosen(gi);
      if (!keepId) return;
      const others = g.members.filter(m => m.id !== keepId);
      if (!others.length) return;
      const keep = g.members.find(m => m.id === keepId);

      if (mBtn) {
        if (!confirm(`Keep ${keep.email} and merge ${others.length} other record${others.length === 1 ? '' : 's'} into it?\n\nSend history and tags move to the record you keep.`)) return;
        for (const o of others) {
          const r = await window.api.contactsMerge(keepId, o.id);
          if (!r.ok) { window.toast && window.toast('Merge failed: ' + r.error, 'error'); return; }
        }
        await refresh(); dropGroup(gi);
        window.toast && window.toast(`Merged ${others.length + 1} records into ${keep.email}`, 'success');
      } else {
        if (!confirm(`Delete ${others.length} record${others.length === 1 ? '' : 's'} and keep ${keep.email}?\n\nAny send history on the deleted records goes with them.`)) return;
        const res = await window.api.contactsDeleteMany(others.map(o => o.id));
        await refresh(); dropGroup(gi);
        if (res && res.trashIds && res.trashIds.length) {
          window.toastAction(`Deleted ${res.deleted} duplicate${res.deleted === 1 ? '' : 's'}`, 'Undo', async () => {
            const r = await window.api.trashRestoreMany(res.trashIds);
            await refresh();
            window.toast(`${r.restored} contact${r.restored === 1 ? '' : 's'} restored`, 'success');
          });
        }
      }
    });
  };
  el.querySelector('#add').onclick = () => openForm({ fields: {}, tagIds: [] });
  el.querySelector('#import').onclick = () => el.querySelector('#file').click();
  el.querySelector('#file').onchange = e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; };
  el.querySelector('#paste-csv').onclick = () => {
    const dlg = document.createElement('div'); dlg.className = 'modal-overlay';
    dlg.innerHTML = `<div class="modal" style="width:560px">
      <div class="modal-head"><span>Paste CSV / spreadsheet data</span><button class="modal-close" id="pc-close">✕</button></div>
      <div style="padding:16px 20px;display:flex;flex-direction:column;gap:12px">
        <p style="margin:0;font-size:13px;color:var(--muted)">Paste CSV, TSV, or data copied from Excel/Google Sheets. First row must be column headers. Needs at minimum an "email" and "first_name" column.</p>
        <textarea id="paste-area" style="width:100%;height:200px;font-family:monospace;font-size:12px;resize:vertical;padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg);box-sizing:border-box" placeholder="email,first_name,surname&#10;alice@example.com,Alice,Smith&#10;bob@example.com,Bob,Jones"></textarea>
      </div>
      <div style="padding:0 20px 16px;display:flex;gap:8px;justify-content:flex-end">
        <button class="ghost-btn" id="pc-cancel">Cancel</button>
        <button class="primary-btn" id="pc-parse">Parse data</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#pc-close').onclick = () => dlg.remove();
    dlg.querySelector('#pc-cancel').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
    dlg.querySelector('#pc-parse').onclick = () => {
      const raw = dlg.querySelector('#paste-area').value.trim();
      if (!raw) { window.toast('Paste some data first', 'warning'); return; }
      // Detect delimiter: tab vs comma
      const firstLine = raw.split('\n')[0];
      const delim = firstLine.includes('\t') ? '\t' : ',';
      const aoa = raw.split('\n').map(line => {
        if (delim === '\t') return line.split('\t');
        // Simple CSV parse — handles quoted fields
        const cells = []; let cur = '', inQ = false;
        for (const ch of line + ',') {
          if (ch === '"') inQ = !inQ;
          else if (ch === ',' && !inQ) { cells.push(cur.trim()); cur = ''; }
          else cur += ch;
        }
        return cells;
      }).filter(r => r.some(c => c.trim()));
      if (aoa.length < 2) { window.toast('Need at least a header row and one data row', 'warning'); return; }
      dlg.remove();
      openMapping(aoa[0].map(h => h.trim()), aoa.slice(1));
    };
  };
  el.querySelector('#import-url').onclick = () => {
    const dlg = document.createElement('div'); dlg.className = 'modal-overlay';
    dlg.innerHTML = `<div class="modal" style="width:480px">
      <div class="modal-head"><span>Import from URL</span><button class="modal-close" id="iu-close">&#x2715;</button></div>
      <div style="padding:16px 20px;display:flex;flex-direction:column;gap:12px">
        <p style="margin:0;font-size:13px;color:var(--muted)">Paste a URL to a publicly accessible CSV file. Google Sheets: File &rarr; Share &rarr; Publish to web &rarr; CSV format.</p>
        <input id="iu-url" type="url" class="input" style="width:100%;box-sizing:border-box" placeholder="https://docs.google.com/spreadsheets/d/…/pub?output=csv" />
      </div>
      <div style="padding:0 20px 16px;display:flex;gap:8px;justify-content:flex-end">
        <button class="ghost-btn" id="iu-cancel">Cancel</button>
        <button class="primary-btn" id="iu-fetch">Fetch &amp; Import</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#iu-close').onclick = () => dlg.remove();
    dlg.querySelector('#iu-cancel').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
    dlg.querySelector('#iu-fetch').onclick = async () => {
      const url = dlg.querySelector('#iu-url').value.trim();
      if (!url) { window.toast('Enter a URL', 'warning'); return; }
      const btn = dlg.querySelector('#iu-fetch');
      btn.disabled = true; btn.textContent = 'Fetching…';
      try {
        const text = await window.api.contactsFetchUrl(url);
        const firstLine = text.trim().split('\n')[0];
        const delim = firstLine.includes('\t') ? '\t' : ',';
        const aoa = text.trim().split('\n').map(line => {
          if (delim === '\t') return line.split('\t');
          const cells = []; let cur = '', inQ = false;
          for (const ch of line + ',') {
            if (ch === '"') inQ = !inQ;
            else if (ch === ',' && !inQ) { cells.push(cur.trim()); cur = ''; }
            else cur += ch;
          }
          return cells;
        }).filter(r => r.some(c => c.trim()));
        if (aoa.length < 2) { window.toast('No usable data found at that URL', 'warning'); btn.disabled = false; btn.textContent = 'Fetch & Import'; return; }
        dlg.remove();
        openMapping(aoa[0].map(h => h.trim()), aoa.slice(1));
      } catch (e) {
        window.toast('Failed to fetch: ' + e.message, 'error');
        btn.disabled = false; btn.textContent = 'Fetch & Import';
      }
    };
  };
  // Event delegation for dynamic clean-list button (re-rendered inside draw())
  el.addEventListener('click', async e => {
    if (e.target.id !== 'clean-list-btn') return;
    const removable = contacts.filter(c => c.status === 'bounced' || c.status === 'unsubscribed');
    if (!removable.length) return;
    if (!confirm(`Delete ${removable.length} bounced/unsubscribed contact${removable.length===1?'':'s'}? This is irreversible but improves deliverability. Export a CSV first if you need a backup.`)) return;
    for (const c of removable) await window.api.contactDelete(c.id);
    contacts = await window.api.contactsList({ audienceId });
    window.toast(`Removed ${removable.length} contacts`, 'success');
    draw();
  });

  // Copy contacts to another audience
  el.querySelector('#copy-audience-btn').onclick = async () => {
    const others = audiences.filter(a => a.id !== audienceId);
    if (!others.length) { window.toast('No other audiences to copy to.', 'warn'); return; }
    const dlg = document.createElement('div'); dlg.className = 'modal';
    const audOpts = others.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
    dlg.innerHTML = `<div class="modal-card" style="max-width:380px">
      <h3 style="margin:0 0 12px">Copy contacts to another audience</h3>
      <label class="fld"><span>Destination audience</span><select id="dest-aud">${audOpts}</select></label>
      <label class="fld"><span>Which contacts?</span><select id="copy-filter">
        <option value="">All contacts (${contacts.length})</option>
        <option value="subscribed">Subscribed only (${contacts.filter(c=>c.status==='subscribed').length})</option>
      </select></label>
      <p class="muted" style="font-size:12px;margin:4px 0 12px">Contacts already in the destination audience are skipped. Copied contacts are marked as subscribed.</p>
      <div class="form-actions">
        <button class="ghost-btn" id="cac">Cancel</button>
        <button class="primary-btn" id="cag">Copy contacts</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#cac').onclick = () => dlg.remove();
    dlg.querySelector('#cag').onclick = async () => {
      const destId = Number(dlg.querySelector('#dest-aud').value);
      const filter = dlg.querySelector('#copy-filter').value;
      dlg.querySelector('#cag').disabled = true;
      dlg.querySelector('#cag').textContent = 'Copying…';
      const result = await window.api.copyContactsToAudience(audienceId, destId, filter);
      dlg.remove();
      const dest = audiences.find(a => a.id === destId);
      window.toast(`Copied ${result.copied} contact${result.copied===1?'':'s'} to "${dest?.name}"`, 'success');
    };
  };

  // CSV export
  el.querySelector('#export').onclick = () => {
    const headers = ['email', 'status', ...fields.map(f => f.key), 'tags', 'notes', 'campaigns_sent', 'created_at'];
    const rows = [headers, ...contacts.map(c => [
      c.email, c.status,
      ...fields.map(f => c.fields?.[f.key] ?? ''),
      (c.tagIds||[]).map(tagName).filter(Boolean).join('; '),
      c.notes || '',
      c.send_count || 0,
      (c.created_at || '').slice(0, 10),
    ])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type:'text/csv' });
    const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download:`${audience.name}-contacts.csv` });
    a.click(); URL.revokeObjectURL(a.href);
    if (window.toast) window.toast(`Exported ${contacts.length} contacts`, 'success');
  };

  draw();

  // ── Contact history timeline ────────────────────────────────────────────────
  async function openHistory(c) {
    const { contact, history } = await window.api.contactHistory(c.id);
    const dlg = document.createElement('div'); dlg.className = 'modal';
    const totalOpens = history.filter(h => h.opened).length;
    const totalClicks = history.filter(h => h.clicked).length;
    const openRate = history.length ? Math.round(totalOpens/history.length*100) : 0;
    const timelineHtml = history.length
      ? '<div style="margin-top:12px">' + history.map(h => {
          const statusColor = h.status==='sent' ? '#22c55e' : h.status==='bounced' ? '#f97316' : '#ef4444';
          const engageChips = (h.opened ? '<span style="background:#f3e8ff;color:#7c3aed;border:1px solid #d8b4fe;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:600">Opened</span> ' : '') +
            (h.clicked ? '<span style="background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:600">Clicked</span>' : '');
          return '<div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #f0f0f2">' +
            '<div style="flex-shrink:0;width:8px;height:8px;border-radius:50%;background:' + statusColor + ';margin-top:5px"></div>' +
            '<div style="flex:1">' +
              '<div style="font-size:13px;font-weight:500;color:#1d1d1f">' + (h.subject||'(untitled)') + '</div>' +
              '<div style="font-size:11px;color:#86868b;margin-top:2px">' +
                (h.sent_at ? h.sent_at.slice(0,16).replace('T',' ') : '—') +
                ' · <span class="badge ' + h.status + '">' + h.status + '</span>' +
                (h.variant && h.variant!=='A' ? ' · Variant ' + h.variant : '') +
              '</div>' +
              (engageChips ? '<div style="margin-top:4px">' + engageChips + '</div>' : '') +
            '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="muted" style="padding:12px 0">No sends yet.</div>';

    dlg.innerHTML = '<div class="modal-card" style="max-width:540px">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">' +
        '<div><h3 style="margin:0 0 4px">' + c.email + '</h3>' +
        '<span class="muted" style="font-size:12px">' + history.length + ' campaign' + (history.length===1?'':'s') + ' · Joined ' + (contact?.created_at||'').slice(0,10) + '</span></div>' +
        '<button class="ghost-btn" id="close" style="flex-shrink:0">&#10005;</button>' +
      '</div>' +
      (history.length ? '<div style="display:flex;gap:10px;margin-bottom:12px">' +
        '<div class="kpi-card" style="padding:8px 14px;text-align:center"><b>' + history.length + '</b><div class="muted" style="font-size:11px">Sent</div></div>' +
        '<div class="kpi-card" style="padding:8px 14px;text-align:center"><b style="color:#7c3aed">' + totalOpens + '</b><div class="muted" style="font-size:11px">Opened</div></div>' +
        '<div class="kpi-card" style="padding:8px 14px;text-align:center"><b style="color:#0369a1">' + totalClicks + '</b><div class="muted" style="font-size:11px">Clicked</div></div>' +
        '<div class="kpi-card" style="padding:8px 14px;text-align:center"><b>' + openRate + '%</b><div class="muted" style="font-size:11px">Open rate</div></div>' +
      '</div>' : '') +
      '<div style="max-height:400px;overflow-y:auto">' + timelineHtml + '</div>' +
      '<div class="form-actions"><button type="button" class="ghost-btn" id="close2">Close</button></div>' +
    '</div>';
    document.body.appendChild(dlg);
    dlg.querySelector('#close').onclick = () => dlg.remove();
    dlg.querySelector('#close2').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
  }

  // ── Tag manager ─────────────────────────────────────────────────────────────
  function openTagManager() {
    const dlg = document.createElement('div'); dlg.className = 'modal';
    function render() {
      dlg.innerHTML = `<div class="modal-card">
        <h3 style="margin:0 0 6px">Tags — ${audience.name}</h3>
        <div class="muted" style="margin-bottom:12px">Create tags, then apply them to contacts.</div>
        <div id="taglist">${tags.length ? tags.map(t=>`
          <div class="row" style="gap:6px">
            <input type="color" data-col="${t.id}" value="${t.color||'#cccccc'}" title="Tag colour" style="width:30px;height:30px;padding:2px;border:1px solid var(--border);border-radius:4px;cursor:pointer;flex-shrink:0" />
            <input data-rn="${t.id}" value="${t.name}" style="flex:1" />
            <button type="button" class="ghost-btn" data-del="${t.id}">Delete</button></div>`).join('')
          : '<div class="muted" style="margin-bottom:10px">No tags yet.</div>'}</div>
        <form id="addtag" class="row" style="margin-top:6px;gap:6px">
          <input type="color" id="tagcolor" value="#4f86f7" title="Colour" style="width:30px;height:30px;padding:2px;border:1px solid var(--border);border-radius:4px;cursor:pointer;flex-shrink:0" />
          <input id="tagname" placeholder="New tag name" required style="flex:1"/>
          <button class="primary-btn">Add</button></form>
        <div class="form-actions"><button type="button" class="ghost-btn" id="close">Done</button></div></div>`;
      dlg.querySelector('#close').onclick = async () => {
        dlg.remove(); tags = await window.api.tagsList(audienceId); contacts = await window.api.contactsList({ audienceId }); draw();
      };
      dlg.querySelector('#addtag').onsubmit = async ev => {
        ev.preventDefault();
        const name = dlg.querySelector('#tagname').value.trim(); if (!name) return;
        const newId = await window.api.tagSave(audienceId, name);
        const color = dlg.querySelector('#tagcolor').value;
        if (color) await window.api.tagSetColor(Number(newId), color);
        tags = await window.api.tagsList(audienceId); render();
      };
      dlg.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete tag and remove from all contacts?')) return;
        await window.api.tagDelete(Number(b.dataset.del)); tags = await window.api.tagsList(audienceId); render();
      });
      dlg.querySelectorAll('[data-rn]').forEach(i => i.onchange = async () => {
        const name = i.value.trim(); if (name) { await window.api.tagRename(Number(i.dataset.rn), name); tags = await window.api.tagsList(audienceId); }
      });
      dlg.querySelectorAll('[data-col]').forEach(inp => inp.onchange = async () => {
        await window.api.tagSetColor(Number(inp.dataset.col), inp.value);
        tags = await window.api.tagsList(audienceId);
      });
    }
    render();
    document.body.appendChild(dlg);
  }

  // ── Contact form ─────────────────────────────────────────────────────────────
  function openForm(c) {
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card"><form id="cf" class="form">
      <h3 style="margin:0 0 6px">${c.id ? 'Edit' : 'Add'} contact</h3>
      <label class="fld"><span>Email address *</span><input name="email" type="email" value="${c.email||''}" required /></label>
      ${fields.map(f=>`<label class="fld"><span>${f.label}${f.required?' *':''}</span>
        <input data-f="${f.key}" value="${c.fields?.[f.key]||''}" ${f.required?'required':''} /></label>`).join('')}
      <div class="fld"><span>Notes (internal only, not sent)</span>
        <textarea data-notes="1" rows="2" placeholder="VIP client, met at conference, etc.">${c.notes||''}</textarea></div>
      <label class="fld"><span>Status</span><select name="status">
        ${['subscribed','unsubscribed','bounced'].map(s=>`<option ${c.status===s?'selected':''}>${s}</option>`).join('')}
      </select></label>
      <div class="fld"><span>Tags</span>
        <div id="tagbox">${tags.length
          ? tags.map(t=>`<label class="chk"><input type="checkbox" value="${t.id}" ${(c.tagIds||[]).includes(t.id)?'checked':''}/> <span class="chip" style="${t.color ? `background:${t.color}20;color:${t.color};border:1px solid ${t.color}40` : ''}">${t.name}</span></label>`).join('')
          : '<div class="muted">No tags yet — add one below or via "Manage tags".</div>'}</div>
        <input id="newtag" placeholder="+ new tag, press Enter" /></div>
      <div class="form-actions">
        <button type="button" class="ghost-btn" id="x">Cancel</button>
        ${c.id ? '<button type="button" class="ghost-btn" id="gdpr-dl" title="Download all data for this contact (GDPR)">⬇ Data export</button><button type="button" class="ghost-btn" id="gdpr-erase" title="Erase all data for this contact (GDPR Right to Erasure)" style="color:#c85000">🗑 Erase data</button>' : ''}
        <button class="primary-btn">Save</button>
      </div>
    </form></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#x').onclick = () => dlg.remove();
    if (c.id) {
      if (c.id) dlg.querySelector('#gdpr-erase') && (dlg.querySelector('#gdpr-erase').onclick = async () => {
        if (!confirm('Permanently erase all data for ' + c.email + '?\n\nThis removes the contact, anonymizes send history, and suppresses future emails.\n\nThis cannot be undone.')) return;
        const r = await window.api.contactErase(c.id);
        if (r.ok) { dlg.remove(); contacts = contacts.filter(x => x.id !== c.id); draw(); window.toast && window.toast('Data erased for ' + c.email, 'success'); }
        else { window.toast && window.toast('Erase failed: ' + r.error, 'error'); }
      });
      dlg.querySelector('#gdpr-dl').onclick = async () => {
        const data = await window.api.contactExport(c.id);
        const json = JSON.stringify(data, null, 2);
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = `contact-${c.id}-export.json`; a.click();
        URL.revokeObjectURL(url);
        if (window.toast) window.toast('Data export downloaded', 'success');
      };
    }

    dlg.querySelector('#newtag').onkeydown = async ev => {
      if (ev.key !== 'Enter') return; ev.preventDefault();
      const name = ev.target.value.trim(); if (!name) return;
      await window.api.tagSave(audienceId, name);
      tags = await window.api.tagsList(audienceId);
      const nt = tags.find(t => t.name === name);
      const box = dlg.querySelector('#tagbox');
      const placeholder = box.querySelector('.muted'); if (placeholder) placeholder.remove();
      if (nt && !box.querySelector(`input[value="${nt.id}"]`)) {
        const lbl = document.createElement('label'); lbl.className = 'chk';
        lbl.innerHTML = `<input type="checkbox" value="${nt.id}" checked/> ${nt.name}`;
        box.appendChild(lbl);
      }
      ev.target.value = '';
    };

    dlg.querySelector('#cf').onsubmit = async ev => {
      ev.preventDefault();
      const saveBtn = ev.target.querySelector('.primary-btn');
      const f = {}; dlg.querySelectorAll('[data-f]').forEach(i => f[i.dataset.f] = i.value.trim());
      const email = ev.target.email.value.trim();
      if (!email) { alert('Email address is required.'); return; }
      const notes = dlg.querySelector('[data-notes]')?.value || '';
      saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
      try {
        const res = await window.api.contactSave({ id: c.id, audienceId, email, status: ev.target.status.value, fields: f, notes });
        const id = (res && typeof res === 'object') ? res.id : res;
        const tagIds = [...dlg.querySelectorAll('#tagbox input[type=checkbox]:checked')].map(i => Number(i.value));
        await window.api.contactSetTags(id, tagIds);
        let msg = c.id ? 'Contact updated' : 'Contact added';
        if (res && res.emailChanged) msg = res.resentFrom
          ? `Email updated — cleared ${res.resentFrom} past send${res.resentFrom===1?'':'s'}; they'll be included on the next send`
          : 'Email updated — they\'ll be included on the next send';
        if (window.toast) window.toast(msg, 'success');
        dlg.remove(); [contacts, engagementMap] = await Promise.all([window.api.contactsList({ audienceId }), window.api.contactsEngagementScores(audienceId).catch(() => ({}))]); draw();
      } catch (err) {
        const msg = String(err && err.message || err).replace(/^Error: /, '').replace(/^Error invoking remote method '[^']+': [A-Za-z]+: /, '');
        if (window.toast) window.toast(msg || 'Could not save contact', 'error'); else alert(msg);
        saveBtn.disabled = false; saveBtn.textContent = 'Save';
      }
    };
  }

  // ── File import ─────────────────────────────────────────────────────────────
  async function importFile(file) {
    let aoa;
    try {
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      aoa = window.XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
    } catch (err) { alert('Could not read file: ' + (err.message || err)); return; }
    if (!aoa || aoa.length < 2) { alert('File has no data rows.'); return; }
    const headers = aoa[0].map(h => String(h).trim());
    const dataRows = aoa.slice(1).filter(r => r.some(c => String(c).trim() !== ''));
    openMapping(headers, dataRows);
  }

  async function openMapping(headers, dataRows) {
    const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    const targets = [{ key:'email', label:'Email address', required:true }, ...fields.map(f=>({ key:f.key, label:f.label, required:!!f.required }))];
    const aliases = { email:['email','emailaddress','e','mail'], first_name:['firstname','forename','fname','first','givenname'], surname:['surname','lastname','lname','last','familyname'] };
    const guess = t => { const want = [norm(t.key), norm(t.label), ...(aliases[t.key]||[]).map(norm)]; return headers.findIndex(h => want.includes(norm(h))); };
    const sampleVals = headers.map((h, i) => dataRows.slice(0, 3).map(r => String(r[i]||'').trim()).filter(Boolean).join(', '));
    const colOptions = sel => '<option value="-1">— skip —</option>' +
      headers.map((h,i) => `<option value="${i}" ${i===sel?'selected':''}>${h || ('Column '+(i+1))}${sampleVals[i] ? ' — e.g. '+sampleVals[i].slice(0,40) : ''}</option>`).join('');
    const audienceTags = await window.api.tagsList(audienceId);
    const tagOptions = '<option value="">— no tag —</option>' + audienceTags.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card"><form id="mf" class="form">
      <h3 style="margin:0 0 2px">Map columns</h3>
      <div class="muted" style="margin-bottom:10px">${dataRows.length} rows found. Rows missing Email or First name are skipped.</div>
      ${targets.map(t=>`<label class="fld"><span>${t.label}${t.required?' *':''}</span>
        <select data-t="${t.key}">${colOptions(guess(t))}</select></label>`).join('')}
      <hr style="margin:8px 0;border:none;border-top:1px solid #e6e6e9"/>
      <label class="fld"><span>Apply tag to all imported contacts</span><select id="imp-tag">${tagOptions}</select></label>
      <label class="fld fld-toggle"><input type="checkbox" id="imp-unsub"/><span>Mark all as <b>unsubscribed</b> (importing an opt-out list)</span></label>
      <label class="fld fld-toggle"><input type="checkbox" id="imp-suppress"/><span>Also add to global suppression list</span></label>
      <div class="form-actions"><button type="button" class="ghost-btn" id="x">Cancel</button>
        <button class="primary-btn">Import ${dataRows.length} rows</button></div>
    </form></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#x').onclick = () => dlg.remove();
    dlg.querySelector('#mf').onsubmit = async ev => {
      ev.preventDefault();
      const mapping = {};
      dlg.querySelectorAll('[data-t]').forEach(sel => { const i = Number(sel.value); if (i >= 0) mapping[sel.dataset.t] = i; });
      if (mapping.email == null) { alert('Please map the Email address column.'); return; }
      if (mapping.first_name == null) { alert('Please map the First name column.'); return; }
      const tagId = Number(dlg.querySelector('#imp-tag').value) || null;
      const asUnsub = dlg.querySelector('#imp-unsub').checked;
      const suppress = dlg.querySelector('#imp-suppress').checked;
      const r = await window.api.contactsImport(audienceId, dataRows, mapping, { tagId, status: asUnsub ? 'unsubscribed' : 'subscribed', suppress });
      dlg.remove();
      const parts = [`Imported ${r.imported} new contact${r.imported===1?'':'s'}`];
      if (r.duplicates) parts.push(`${r.duplicates} already existed`);
      if (r.skipped) parts.push(`${r.skipped} missing required fields`);
      if (r.invalid) parts.push(`${r.invalid} invalid email`);
      if (suppress && r.suppressed) parts.push(`${r.suppressed} suppressed`);
      const msg = parts.join(' · ');
      const type = r.imported > 0 ? 'success' : 'warn';
      if (window.toast) window.toast(msg, type, 5000); else alert(msg);
      contacts = await window.api.contactsList({ audienceId }); draw();
    };
  }
}
