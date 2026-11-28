export async function mount(el, ctx) {
  const campaignId = ctx.params.sendCampaignId;
  const campaigns = await window.api.campaignsList();
  const c = campaigns.find(x => x.id === campaignId);
  if (!c) { el.innerHTML = '<div class="empty">Campaign not found.</div>'; return; }

  const preview = await window.api.sendPreview(campaignId, null);
  const [tags, audiences, segments] = await Promise.all([window.api.tagsList(c.audience_id), window.api.audiencesList(), window.api.segmentsList(c.audience_id).catch(()=>[])]);
  const audience = audiences.find(a => a.id === c.audience_id);
  const customFields = audience ? JSON.parse(audience.fields_json || '[]').filter(f => f.key) : [];
  let selectedTagIds = [];
  let tagOrder = [];   // tags in the order they were ticked (= stage order for staggered sends)
  let fieldRules = [];
  const setHTML = (n, h) => { if (n) n['inner' + 'HTML'] = h; };
  const whenLabel = (i, hours) => {
    if (i === 0) return 'sends now';
    const h = i * hours;
    if (!h) return 'straight after';
    if (h % 24 === 0) { const d = h / 24; return `after ${d} day${d === 1 ? '' : 's'}`; }
    return `after ${h} hr${h === 1 ? '' : 's'}`;
  };
  let stats = await window.api.sendStats(campaignId);

  const hasAbTest = !!(c.subject_b && c.subject_b.trim());

  el.innerHTML = `
    <div class="view-head">
      <div class="view-title">Send: ${c.subject||'(untitled)'}${hasAbTest ? ' <span class="badge ab-badge">A/B</span>' : ''}</div>
      <button class="ghost-btn" id="back">&#8249; Campaigns</button>
    </div>
    <div class="view-body send-grid">
      <div class="panel">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
          <h3 style="margin:0">Preview</h3>
          <div style="display:flex;gap:4px">
            <button class="ghost-btn pv-mode active" data-w="600" style="font-size:11px;padding:3px 8px">&#128444; Desktop</button>
            <button class="ghost-btn pv-mode" data-w="375" style="font-size:11px;padding:3px 8px">&#128247; Mobile</button>
            <button class="ghost-btn" id="pv-text-btn" style="font-size:11px;padding:3px 8px">&#128220; Text</button>
          </div>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;align-items:center">
          <input id="pv-contact-search" class="search" placeholder="Preview as contact email…" style="flex:1;font-size:12px;padding:5px 10px"/>
          <button class="ghost-btn" id="pv-contact-go" style="font-size:11px;padding:4px 10px">Preview</button>
        </div>
        <div class="muted" style="margin-bottom:8px;font-size:12px" id="pv-subject-line">Subject: <b>${preview.subject||'(none)'}</b></div>
        <iframe class="preview" id="pv"></iframe>
        <pre id="pv-text" style="display:none;white-space:pre-wrap;word-wrap:break-word;font-family:monospace;font-size:12px;background:#f9f9fb;border:1px solid #e6e6e9;border-radius:8px;padding:16px;max-height:500px;overflow-y:auto;margin:0;color:#374151"></pre>
      </div>
      <div class="panel">
        <h3>Delivery</h3>
        <div class="seg-section">
          <div class="seg-title">Who to send to</div>
          <p class="muted" style="margin:0 0 8px;font-size:12px">Leave everything unticked to send to the whole audience — or tick one or more <b>tags</b> below to send only to those contacts. (Multiple filters combine with AND.)</p>
          <div style="display:flex;gap:6px;margin-bottom:10px;align-items:center">
            <select id="seg-load" style="flex:1;padding:6px 8px;border:1px solid #d8d8db;border-radius:6px;font-size:12px">
              <option value="">— Load a saved segment —</option>
            </select>
            <button class="ghost-btn" id="seg-save-btn" style="font-size:12px;white-space:nowrap">Save segment…</button>
            <button class="ghost-btn hidden" id="seg-del-btn" style="font-size:12px;color:#c85000;white-space:nowrap">Delete</button>
          </div>
          ${tags.length > 0 ? `<div style="font-size:11px;font-weight:600;color:#6e6e73;margin:0 0 4px">Send only to these tags:</div><div class="seg-tags" id="seg-tags">
            ${tags.map(t=>`<label class="seg-tag"><input type="checkbox" value="${t.id}"/>${t.name}</label>`).join('')}
          </div>` : `<p class="muted" style="font-size:12px;margin:0 0 4px">No tags in this audience yet. Tag contacts in <b>Audiences → Contacts</b> to send to a specific group.</p>`}
          <div id="stagger-box" class="hidden" style="margin-top:8px;padding:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px">
            <label style="display:flex;gap:8px;align-items:center;font-size:13px;font-weight:600;cursor:pointer">
              <input type="checkbox" id="stagger-on"/>
              <span>Send in stages, not all at once</span>
            </label>
            <div id="stagger-opts" class="hidden" style="margin-top:10px">
              <div class="muted" style="font-size:12px;margin-bottom:8px">Stage 1 goes out now; each later stage follows after a wait. Nobody gets the email twice — they receive it in their earliest stage only.</div>
              <div id="stagger-order" style="margin-bottom:10px"></div>
              <label style="display:flex;gap:8px;align-items:center;font-size:13px;cursor:pointer;margin-bottom:8px;padding:7px 9px;background:#fff;border:1px solid #d7e3f6;border-radius:6px">
                <input type="checkbox" id="stagger-rest"/>
                <span>Finish by sending to <b>everyone else</b> in the audience</span>
              </label>
              <label style="font-size:13px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">Wait
                <input type="number" id="stagger-hours" value="24" min="0" step="1" style="width:60px;padding:5px 8px;border:1px solid #d8d8db;border-radius:6px"/> hours between each stage</label>
            </div>
          </div>
          ${customFields.length > 0 ? `<div id="field-rules-area" style="margin-top:8px">
            <div id="field-rules-list"></div>
            <button class="ghost-btn" id="add-rule" style="font-size:12px;margin-top:4px">+ Add field filter</button>
          </div>` : ''}
        </div>
        <div class="audience-summary" id="summary"></div>
        <div id="preflight" class="pf-card"><div class="pf-head"><span class="pf-title">Pre-send checks</span><span class="muted" style="font-size:12px">running…</span></div></div>
        <div class="stats" id="stats"></div>
        ${hasAbTest ? '<div class="ab-info">A/B test active — A: <b>' + (c.subject||'') + '</b> / B: <b>' + (c.subject_b||'') + '</b>. Results shown after send.</div>' : ''}
        <div class="ab-results" id="ab-results"></div>
        <div class="progress"><div class="bar" id="bar"></div></div>
        <div class="bar-pct" id="bar-pct"></div>
        <div class="failures hidden" id="failures">
          <button class="ghost-btn" id="show-failures" style="font-size:12px;margin-top:8px">&#9660; Show failed contacts</button>
          <div id="failures-list" class="hidden"></div>
        </div>
        <div class="send-actions">
          <button class="primary-btn" id="start">Start send</button>
          <button class="ghost-btn" id="schedule-btn" title="Schedule this campaign to send automatically at a chosen date and time">&#128337; Schedule</button>
          <button class="ghost-btn hidden" id="pause">Pause</button>
          <button class="primary-btn hidden" id="resume">Resume</button>
          <button class="ghost-btn hidden" id="retry">Retry failed</button>
        </div>
        <div id="scheduled-info" class="hidden" style="margin-top:10px;padding:10px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;display:flex;align-items:center;gap:10px;font-size:13px">
          <span>&#128337;</span>
          <span id="scheduled-label" style="flex:1;color:#166534;font-weight:500"></span>
          <button class="ghost-btn" id="cancel-schedule-btn" style="font-size:12px;color:#c85000">Cancel schedule</button>
        </div>
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid #e6e6e9;display:flex;gap:8px;flex-wrap:wrap">
          <button class="ghost-btn" id="test-btn">&#9993; Send test email to myself</button>
          <button class="ghost-btn" id="link-check-btn">&#128279; Check links</button>
          <button class="ghost-btn hidden" id="queue-btn">&#9997; Manage queue</button>
        </div>
        <div class="link-check-results hidden" id="link-check-results"></div>
        <div class="hidden" id="queue-panel" style="margin-top:10px;border:1px solid #e6e6e9;border-radius:8px;overflow:hidden">
          <div style="padding:10px 14px;background:#f9f9fb;border-bottom:1px solid #e6e6e9;display:flex;align-items:center;gap:8px">
            <input id="queue-search" class="search" style="flex:1;font-size:12px" placeholder="Search queued recipients…"/>
            <span id="queue-count" class="muted" style="font-size:12px"></span>
          </div>
          <div id="queue-list" style="max-height:200px;overflow-y:auto;font-size:12px"></div>
        </div>
        <p class="muted" style="margin-top:14px">
          Only contacts who have not already received this campaign are included — safe to re-send as new subscribers join.
          GA4: <b>utm_campaign=${c.utm_campaign||('campaign-'+c.id)}</b>.
          An unsubscribe link is appended to every email automatically.
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:10px 14px;margin-top:10px;font-family:Arial,sans-serif;font-size:12px;color:#166534">
          <b>📊 Best send times (industry benchmarks)</b><br>
          Tuesday–Thursday 9–11am or 1–3pm local time consistently show highest open rates.
          Avoid Mondays (inbox flood) and Friday afternoons. B2B performs best Tuesday–Thursday; B2C peaks on weekends for retail.
        </div>
      </div>
    </div>`;

  const pvFrame = el.querySelector('#pv');
  pvFrame.srcdoc = preview.html || '<p style="font-family:sans-serif;color:#999;padding:20px">No content yet — edit the campaign first.</p>';
  const pvText = el.querySelector('#pv-text');
  pvText.textContent = preview.text || '(no text version)';
  el.querySelectorAll('.pv-mode').forEach(btn => btn.onclick = () => {
    el.querySelectorAll('.pv-mode').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    pvFrame.style.maxWidth = btn.dataset.w + 'px';
    pvFrame.style.margin = '0 auto';
    pvFrame.style.display = 'block';
    pvText.style.display = 'none';
  });
  el.querySelector('#pv-text-btn').onclick = () => {
    el.querySelectorAll('.pv-mode').forEach(b => b.classList.remove('active'));
    pvFrame.style.display = 'none';
    pvText.style.display = 'block';
  };
  el.querySelector('#back').onclick = () => { ctx.params = {}; ctx.go('campaigns'); };

  // Contact picker for preview personalization
  async function refreshPreviewForContact(emailOrNull) {
    let contactId = null;
    if (emailOrNull) {
      const contacts = await window.api.contactsGlobalSearch(emailOrNull).catch(() => []);
      const match = contacts.find(c => c.email && c.email.toLowerCase() === emailOrNull.toLowerCase().trim());
      if (!match) { window.toast && window.toast('Contact not found', 'warning'); return; }
      contactId = match.id;
    }
    const p = await window.api.sendPreview(campaignId, contactId);
    pvFrame.srcdoc = p.html || '';
    pvText.textContent = p.text || '';
    const subLine = el.querySelector('#pv-subject-line');
    if (subLine) subLine.innerHTML = `Subject: <b>${p.subject||'(none)'}</b>` + (contactId ? ` <span class="muted" style="font-size:11px">— previewing as ${emailOrNull}</span>` : '');
  }
  el.querySelector('#pv-contact-go').onclick = () => refreshPreviewForContact(el.querySelector('#pv-contact-search').value.trim() || null);
  el.querySelector('#pv-contact-search').addEventListener('keydown', e => { if (e.key === 'Enter') el.querySelector('#pv-contact-go').click(); });

  // Tag segment selection
  const getSelectedTagIds = () => {
    const boxes = el.querySelectorAll('#seg-tags input[type=checkbox]');
    return boxes ? [...boxes].filter(b => b.checked).map(b => Number(b.value)) : [];
  };
  const restOn = () => !!el.querySelector('#stagger-rest')?.checked;
  // Two stages minimum: either two tags, or one tag followed by everyone else.
  const staggerActive = () => !!el.querySelector('#stagger-on')?.checked && (tagOrder.length >= 2 || (tagOrder.length >= 1 && restOn()));
  const tagName = id => (tags.find(t => t.id === id) || {}).name || id;
  function renderStaggerOrder() {
    const orderEl = el.querySelector('#stagger-order'); if (!orderEl) return;
    const hours = Math.max(0, Number(el.querySelector('#stagger-hours')?.value) || 0);
    const rest = restOn();
    const row = (i, label, when, extra = '') => `
      <div style="display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #d7e3f6;border-radius:6px;padding:6px 8px;margin-bottom:5px">
        <span style="width:20px;height:20px;flex-shrink:0;border-radius:50%;background:#2563eb;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">${i + 1}</span>
        <span style="flex:1;font-size:13px;font-weight:600">${label}</span>
        <span class="muted" style="font-size:12px;white-space:nowrap">${when}</span>${extra}
      </div>`;
    setHTML(orderEl, tagOrder.map((id, i) => row(i, tagName(id), whenLabel(i, hours),
        `<button type="button" class="ghost-btn stag-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} style="padding:2px 7px;font-size:12px">↑</button>`
      + `<button type="button" class="ghost-btn stag-dn" data-i="${i}" ${i === tagOrder.length - 1 ? 'disabled' : ''} style="padding:2px 7px;font-size:12px">↓</button>`)).join('')
      + (rest ? row(tagOrder.length, 'Everyone else in the audience', whenLabel(tagOrder.length, hours),
          '<span class="muted" style="font-size:11px;white-space:nowrap">always last</span>') : ''));
    const swap = (i, j) => { [tagOrder[i], tagOrder[j]] = [tagOrder[j], tagOrder[i]]; renderStaggerOrder(); };
    orderEl.querySelectorAll('.stag-up').forEach(b => b.onclick = () => swap(+b.dataset.i, +b.dataset.i - 1));
    orderEl.querySelectorAll('.stag-dn').forEach(b => b.onclick = () => swap(+b.dataset.i, +b.dataset.i + 1));
  }
  function updateStaggerUI() {
    const box = el.querySelector('#stagger-box'); if (!box) return;
    // One tag is enough to offer staging, because "then everyone else" is a valid second stage.
    const canStage = tagOrder.length >= 1;
    box.classList.toggle('hidden', !canStage);
    if (!canStage) {
      const on = el.querySelector('#stagger-on'); if (on) on.checked = false;
      el.querySelector('#stagger-opts')?.classList.add('hidden');
    } else renderStaggerOrder();
  }
  if (tags.length > 0) {
    el.querySelector('#seg-tags')?.addEventListener('change', async (e) => {
      const cb = e.target;
      if (cb && cb.type === 'checkbox') {
        const id = Number(cb.value);
        if (cb.checked) { if (!tagOrder.includes(id)) tagOrder.push(id); }
        else tagOrder = tagOrder.filter(x => x !== id);
      }
      selectedTagIds = getSelectedTagIds();
      updateStaggerUI();
      stats = await window.api.sendStats(campaignId, selectedTagIds, fieldRules);
      renderSummary();
      runPreflight();
    });
    el.querySelector('#stagger-on')?.addEventListener('change', ev => {
      el.querySelector('#stagger-opts')?.classList.toggle('hidden', !ev.target.checked);
      if (ev.target.checked) renderStaggerOrder();
      renderSummary();
    });
    el.querySelector('#stagger-hours')?.addEventListener('input', renderStaggerOrder);
    el.querySelector('#stagger-rest')?.addEventListener('change', () => { renderStaggerOrder(); renderSummary(); });
  }

  const FIELD_OPS = [
    ['eq','equals'], ['neq','does not equal'], ['contains','contains'], ['starts','starts with'],
    ['empty','is empty'], ['notempty','is not empty'],
  ];
  function renderFieldRules() {
    const area = el.querySelector('#field-rules-list'); if (!area) return;
    area.innerHTML = fieldRules.map((r, i) => `<div style="display:flex;gap:6px;margin-bottom:4px;align-items:center">
      <select data-ri="${i}" data-role="key" style="flex:2">
        ${customFields.map(f => `<option value="${f.key}" ${f.key===r.key?'selected':''}>${f.label||f.key}</option>`).join('')}
      </select>
      <select data-ri="${i}" data-role="op" style="flex:2">
        ${FIELD_OPS.map(([v,l]) => `<option value="${v}" ${v===r.op?'selected':''}>${l}</option>`).join('')}
      </select>
      ${['empty','notempty'].includes(r.op) ? '<span style="flex:2"></span>' :
        `<input data-ri="${i}" data-role="val" value="${r.value||''}" placeholder="value" style="flex:2" />`}
      <button class="ghost-btn" data-ri="${i}" data-role="rm" style="flex-shrink:0">✕</button>
    </div>`).join('');
    area.querySelectorAll('select,input').forEach(inp => inp.onchange = async () => {
      const i = Number(inp.dataset.ri), role = inp.dataset.role;
      if (role === 'key') { fieldRules[i].key = inp.value; renderFieldRules(); }
      else if (role === 'op') { fieldRules[i].op = inp.value; renderFieldRules(); }
      else if (role === 'val') fieldRules[i].value = inp.value;
      stats = await window.api.sendStats(campaignId, selectedTagIds, fieldRules);
      renderSummary();
    });
    area.querySelectorAll('[data-role=rm]').forEach(b => b.onclick = async () => {
      fieldRules.splice(Number(b.dataset.ri), 1); renderFieldRules();
      stats = await window.api.sendStats(campaignId, selectedTagIds, fieldRules);
      renderSummary();
    });
  }
  if (customFields.length > 0) {
    el.querySelector('#add-rule')?.addEventListener('click', async () => {
      fieldRules.push({ key: customFields[0].key, op: 'eq', value: '' });
      renderFieldRules();
    });
    renderFieldRules();
  }

  // Saved segments
  let activeSegmentId = null;
  const segLoadEl = el.querySelector('#seg-load');
  const segDelBtn = el.querySelector('#seg-del-btn');
  function populateSegmentSelect() {
    while (segLoadEl.options.length > 1) segLoadEl.remove(1);
    segments.forEach(s => segLoadEl.add(new Option(s.name, s.id)));
    if (activeSegmentId) segLoadEl.value = activeSegmentId;
  }
  populateSegmentSelect();
  segLoadEl.onchange = async () => {
    activeSegmentId = segLoadEl.value ? Number(segLoadEl.value) : null;
    segDelBtn.classList.toggle('hidden', !activeSegmentId);
    if (!activeSegmentId) return;
    const seg = segments.find(s => s.id === activeSegmentId);
    if (!seg) return;
    const loadedTagIds = JSON.parse(seg.tags_json || '[]');
    fieldRules = JSON.parse(seg.field_rules_json || '[]');
    el.querySelectorAll('#seg-tags input[type=checkbox]').forEach(b => { b.checked = loadedTagIds.includes(Number(b.value)); });
    selectedTagIds = loadedTagIds;
    renderFieldRules();
    stats = await window.api.sendStats(campaignId, selectedTagIds, fieldRules);
    renderSummary();
  };
  el.querySelector('#seg-save-btn').onclick = async () => {
    const name = prompt('Segment name:', '');
    if (!name || !name.trim()) return;
    const saved = await window.api.segmentSave(c.audience_id, name.trim(), selectedTagIds, fieldRules);
    segments.push(saved);
    activeSegmentId = saved.id;
    populateSegmentSelect();
    segDelBtn.classList.remove('hidden');
    window.toast('Segment saved', 'success');
  };
  segDelBtn.onclick = async () => {
    if (!activeSegmentId) return;
    const seg = segments.find(s => s.id === activeSegmentId);
    if (!confirm(`Delete segment "${seg?.name}"?`)) return;
    await window.api.segmentDelete(activeSegmentId);
    segments.splice(segments.indexOf(seg), 1);
    activeSegmentId = null;
    populateSegmentSelect();
    segDelBtn.classList.add('hidden');
    window.toast('Segment deleted', 'info');
  };

  let currentSendId = stats.current.sendId;

  // ── Pre-send checks ────────────────────────────────────────────────────────
  let preflightFails = 0;
  const PF_ICON = { fail: ['✕', '#b00020', '#fdecef'], warn: ['!', '#8a5200', '#fff4e0'], pass: ['✓', '#1d7a3e', '#e8f6ed'] };
  async function runPreflight() {
    const box = el.querySelector('#preflight'); if (!box) return;
    let res;
    try { res = await window.api.preflight(campaignId, getSelectedTagIds()); }
    catch { setHTML(box, '<div class="pf-head"><span class="pf-title">Pre-send checks</span><span class="muted" style="font-size:12px">could not run</span></div>'); return; }
    const issues = res.issues || [];
    const fails = issues.filter(i => i.severity === 'fail');
    const warns = issues.filter(i => i.severity === 'warn');
    const passes = issues.filter(i => i.severity === 'pass');
    preflightFails = fails.length;
    const line = i => {
      const [ico, fg, bg] = PF_ICON[i.severity] || PF_ICON.pass;
      return `<div class="pf-row">
        <span class="pf-ico" style="color:${fg};background:${bg}">${ico}</span>
        <span class="pf-txt"><b>${i.title}</b>${i.detail ? `<span class="muted"> — ${i.detail}</span>` : ''}</span>
      </div>`;
    };
    const status = fails.length
      ? `<span class="pf-badge" style="color:#b00020;background:#fdecef">${fails.length} problem${fails.length === 1 ? '' : 's'}</span>`
      : warns.length
        ? `<span class="pf-badge" style="color:#8a5200;background:#fff4e0">${warns.length} to check</span>`
        : `<span class="pf-badge" style="color:#1d7a3e;background:#e8f6ed">All clear</span>`;
    setHTML(box, `<div class="pf-head"><span class="pf-title">Pre-send checks</span>${status}
        ${passes.length ? `<button type="button" class="ghost-btn" id="pf-toggle" style="font-size:11px;padding:2px 9px;margin-left:auto">Show ${passes.length} passing</button>` : ''}
      </div>
      ${[...fails, ...warns].map(line).join('')}
      ${!fails.length && !warns.length ? '<div class="pf-row"><span class="pf-txt muted">Nothing to flag — this one looks ready.</span></div>' : ''}
      <div id="pf-passes" class="hidden">${passes.map(line).join('')}</div>`);
    const tog = box.querySelector('#pf-toggle');
    if (tog) tog.onclick = () => {
      const p = box.querySelector('#pf-passes');
      const hidden = p.classList.toggle('hidden');
      tog.textContent = hidden ? `Show ${passes.length} passing` : 'Hide passing';
    };
  }

  const renderSummary = () => {
    const segNote = selectedTagIds.length > 0
      ? `<span class="asum" style="color:#1d4ed8;font-size:12px">Filtered to ${selectedTagIds.length} tag${selectedTagIds.length>1?'s':''}</span>`
      : '';
    el.querySelector('#summary').innerHTML = `
      <span class="asum">Subscribers <b>${stats.audienceTotal}</b></span>
      <span class="asum done">Already received <b>${stats.alreadySent}</b></span>
      <span class="asum new">New to send <b>${stats.newCount}</b></span>
      ${segNote}`;
    const startBtn = el.querySelector('#start');
    if (staggerActive()) {
      startBtn.disabled = false;
      startBtn.textContent = `Start staggered send · ${tagOrder.length + (restOn() ? 1 : 0)} stages`;
    } else if (stats.newCount > 0) {
      startBtn.disabled = false;
      startBtn.textContent = `Send to ${stats.newCount} contact${stats.newCount===1?'':'s'}${selectedTagIds.length ? ' (segment)' : ''}`;
    } else {
      startBtn.disabled = true;
      startBtn.textContent = stats.alreadySent ? 'Everyone has received this ✓' : 'No contacts to send to';
    }
  };

  const renderProgress = s => {
    // Ignore a stale 'sending'/'queued' update that arrives AFTER the send already finished. The
    // start() call returns the initial 'sending' status, and for a fast send the final 'done' event
    // can land before that promise resolves — without this guard the late 'sending' render would
    // leave the screen stuck on "sending" even though the emails went out and the send is done.
    if (s) {
      if (s.status === 'done' || s.status === 'error') renderProgress._doneId = s.sendId;
      else if ((s.status === 'sending' || s.status === 'queued') && renderProgress._doneId != null && renderProgress._doneId === s.sendId) return;
    }
    el.querySelector('#stats').innerHTML = `
      <span class="stat sent">Sent <b>${s.sent}</b></span>
      <span class="stat">Queued <b>${s.queued}</b></span>
      <span class="stat fail">Failed <b>${s.failed}</b></span>
      <span class="stat fail">Bounced <b>${s.bounced}</b></span>`;
    const abEl = el.querySelector('#ab-results');
    if (abEl && hasAbTest && (s.sentA || s.sentB)) {
      abEl.innerHTML = `<div class="ab-split"><span class="ab-a">A: ${s.sentA || 0} sent</span><span class="ab-b">B: ${s.sentB || 0} sent</span></div>`;
    }
    const pct = s.total ? Math.round((s.total - s.queued) / s.total * 100) : 0;
    el.querySelector('#bar').style.width = pct + '%';
    // ETA calculation: track send rate over the session
    if (!renderProgress._startSent && s.sent > 0 && s.status === 'sending') { renderProgress._startSent = s.sent; renderProgress._startTime = Date.now(); }
    let etaText = '';
    if (s.status === 'sending' && renderProgress._startTime && s.queued > 0) {
      const elapsed = (Date.now() - renderProgress._startTime) / 1000;
      const sent = s.sent - (renderProgress._startSent || 0);
      const rate = sent > 0 ? sent / elapsed : 0;
      if (rate > 0) { const etaSec = Math.round(s.queued / rate); etaText = etaSec < 60 ? ` · ~${etaSec}s left` : ` · ~${Math.ceil(etaSec/60)}min left`; }
    }
    el.querySelector('#bar-pct').textContent = s.status === 'sending' ? `${pct}%${etaText} (${s.queued} remaining)` : s.status === 'done' ? 'Complete ✓' : '';
    if (s.sendId != null) currentSendId = s.sendId;
    toggle(s.status, s);
    // Bounce rate warning when send completes
    if (s.status === 'done' && s.sent > 0) {
      const bounceRate = Math.round(s.bounced / s.sent * 100 * 10) / 10;
      let warn = el.querySelector('#bounce-warn');
      if (bounceRate >= 5) {
        if (!warn) {
          warn = document.createElement('div');
          warn.id = 'bounce-warn';
          warn.style.cssText = 'margin-top:10px;padding:10px 14px;background:#fff3cd;border:1px solid #ffc107;border-radius:8px;font-size:13px;color:#856404';
          el.querySelector('#failures').insertAdjacentElement('afterend', warn);
        }
        warn.textContent = `⚠ High bounce rate: ${bounceRate}% (${s.bounced} of ${s.sent} emails bounced). Rates above 5% can damage your sender reputation. Consider cleaning your list.`;
      }
    }
    // Show failures section when there are failures
    const failEl = el.querySelector('#failures');
    if (failEl && (s.failed > 0 || s.bounced > 0) && s.status !== 'sending') {
      failEl.classList.remove('hidden');
    }
  };
  let lastStatus = null;
  function toggle(state, s) {
    lastStatus = s;
    el.querySelector('#start').classList.toggle('hidden', state==='sending'||state==='paused');
    el.querySelector('#pause').classList.toggle('hidden', state!=='sending');
    el.querySelector('#resume').classList.toggle('hidden', state!=='paused');
    const hasFailures = s && s.failed > 0 && state !== 'sending';
    el.querySelector('#retry').classList.toggle('hidden', !hasFailures);
    const inProgress = state === 'sending' || state === 'paused';
    el.querySelector('#queue-btn')?.classList.toggle('hidden', !inProgress);
    if (!inProgress) el.querySelector('#queue-panel')?.classList.add('hidden');
  }
  async function refreshStats() {
    stats = await window.api.sendStats(campaignId, selectedTagIds, fieldRules);
    renderSummary();
  }

  renderSummary();
  runPreflight();
  renderProgress(stats.current);

  const off = window.api.onProgress(s => {
    renderProgress(s);
    if (s.status === 'done') refreshStats();
  });
  // Show failed contacts detail
  el.querySelector('#show-failures').onclick = async () => {
    const listEl = el.querySelector('#failures-list');
    if (!listEl.classList.contains('hidden')) { listEl.classList.add('hidden'); el.querySelector('#show-failures').textContent = '▼ Show failed contacts'; return; }
    el.querySelector('#show-failures').textContent = '▲ Hide';
    listEl.classList.remove('hidden');
    listEl.innerHTML = '<div class="muted" style="padding:8px">Loading…</div>';
    const rows = await window.api.sendFailedContacts(currentSendId);
    listEl.innerHTML = rows.length ? `<table class="tbl" style="margin-top:6px">
      <thead><tr><th>Email</th><th>Status</th><th>Error</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td>${r.email}</td>
        <td><span class="badge ${r.status}">${r.status}</span></td>
        <td style="font-size:11px;color:#86868b;max-width:240px;word-break:break-word">${r.error||'—'}</td>
      </tr>`).join('')}
      </tbody></table>` : '<div class="muted" style="padding:8px">No detail available.</div>';
  };

  el.querySelector('#link-check-btn').onclick = async () => {
    const btn = el.querySelector('#link-check-btn');
    const resultsEl = el.querySelector('#link-check-results');
    btn.textContent = 'Checking…'; btn.disabled = true;
    resultsEl.classList.remove('hidden');
    resultsEl.innerHTML = '<div class="muted" style="padding:8px 0">Checking up to 20 links…</div>';
    const { links } = await window.api.checkLinks(campaignId);
    btn.textContent = '🔗 Check links'; btn.disabled = false;
    if (!links.length) {
      resultsEl.innerHTML = '<div class="sw-ok" style="margin-top:8px">&#10003; No external links found in this campaign.</div>';
      return;
    }
    const broken = links.filter(l => !l.ok);
    const ok = links.filter(l => l.ok);
    resultsEl.innerHTML = `
      ${broken.length ? `<div class="send-warnings" style="margin-top:8px">
        <div class="sw-title">&#9888; ${broken.length} broken link${broken.length>1?'s':''}</div>
        ${broken.map(l => `<div class="sw-item" style="word-break:break-all">&#8226; <span style="color:#dc2626">${l.url}</span> — ${l.error||l.status}</div>`).join('')}
      </div>` : ''}
      <div class="sw-ok" style="margin-top:6px">&#10003; ${ok.length} link${ok.length>1?'s':''} OK${broken.length?'':' — all links valid'}</div>`;
  };

  el.querySelector('#test-btn').onclick = async () => {
    const settings = await window.api.settingsGet();
    const lastTest = settings.last_test_email || '';
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:360px">
      <h3 style="margin:0 0 12px">Send test email</h3>
      <p class="muted" style="margin:0 0 12px;font-size:13px">A copy of this campaign will be sent with [TEST] prepended to the subject. Merge tags will use the first contact's data.</p>
      <label class="fld"><span>Send to</span><input id="test-to" type="text" placeholder="you@example.com, colleague@example.com" value="${lastTest}" style="width:100%" /></label>
      <p class="muted" style="margin:4px 0 0;font-size:12px">Comma-separate multiple addresses.</p>
      <div class="form-actions" style="margin-top:14px">
        <button class="ghost-btn" id="tc">Cancel</button>
        <button class="primary-btn" id="tg">Send test</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    const inp = dlg.querySelector('#test-to');
    inp.focus(); inp.select();
    dlg.querySelector('#tc').onclick = () => dlg.remove();
    dlg.querySelector('#tg').onclick = async () => {
      const toEmail = inp.value.trim();
      const emails = toEmail.split(',').map(e => e.trim()).filter(e => e.includes('@'));
      if (!emails.length) { inp.style.border='1px solid #dc2626'; return; }
      dlg.remove();
      await window.api.settingsSave({ last_test_email: toEmail });
      const btn = el.querySelector('#test-btn');
      btn.textContent = 'Sending…'; btn.disabled = true;
      let lastErr = null;
      for (const addr of emails) {
        const r = await window.api.sendTest(campaignId, addr);
        if (!r.ok) lastErr = r.error;
      }
      btn.disabled = false;
      if (!lastErr) {
        btn.textContent = 'Test sent! ✓';
        if (window.toast) window.toast(`Test sent to ${emails.join(', ')}`, 'success');
        setTimeout(() => { btn.textContent = '✉ Send test email to myself'; }, 3000);
      } else {
        btn.textContent = '✉ Send test email';
        if (window.toast) window.toast('Test failed: ' + lastErr, 'error', 6000);
        else alert('Test send failed: ' + lastErr);
      }
    };
    inp.onkeydown = e => { if (e.key === 'Enter') dlg.querySelector('#tg').click(); };
  };
  // Queue management panel
  let queueData = [];
  async function refreshQueue() {
    if (!currentSendId) return;
    queueData = await window.api.sendQueuedContacts(currentSendId);
    renderQueue();
  }
  function renderQueue() {
    const search = el.querySelector('#queue-search')?.value.toLowerCase() || '';
    const filtered = search ? queueData.filter(r => r.email.toLowerCase().includes(search) || (r.name||'').toLowerCase().includes(search)) : queueData;
    const qc = el.querySelector('#queue-count');
    if (qc) qc.textContent = filtered.length + ' of ' + queueData.length + ' queued';
    const listEl = el.querySelector('#queue-list');
    if (!listEl) return;
    listEl.innerHTML = filtered.length ? filtered.map(r =>
      `<div style="display:flex;align-items:center;padding:7px 14px;border-bottom:1px solid #f0f0f2;gap:8px">
        <span style="flex:1;font-family:monospace">${r.email}</span>
        ${r.name ? `<span class="muted">${r.name}</span>` : ''}
        <button class="ghost-btn" data-rid="${r.id}" style="font-size:11px;padding:2px 8px;color:#dc2626">Remove</button>
      </div>`).join('')
      : '<div class="muted" style="padding:10px 14px">No queued contacts' + (search ? ' matching search' : '') + '.</div>';
    listEl.querySelectorAll('[data-rid]').forEach(b => b.onclick = async () => {
      await window.api.sendRemoveFromQueue(Number(b.dataset.rid));
      queueData = queueData.filter(r => r.id !== Number(b.dataset.rid));
      renderQueue();
      if (window.toast) window.toast('Contact removed from queue', 'info');
    });
  }
  el.querySelector('#queue-btn').onclick = async () => {
    const panel = el.querySelector('#queue-panel');
    if (!panel.classList.contains('hidden')) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    el.querySelector('#queue-list').innerHTML = '<div class="muted" style="padding:10px 14px">Loading…</div>';
    await refreshQueue();
  };
  el.querySelector('#queue-search')?.addEventListener('input', renderQueue);

  function openStaggerConfirm() {
    const hours = Math.max(0, Number(el.querySelector('#stagger-hours')?.value) || 0);
    const names = tagOrder.map(id => (tags.find(t => t.id === id) || {}).name || id);
    const subject = c.subject || '(untitled)';
    const rest = restOn();
    const labels = rest ? [...names, 'Everyone else in the audience'] : names;
    const stageList = labels.map((n, i) => {
      const when = whenLabel(i, hours);
      return `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #eef0f2"><span>Stage ${i + 1}: <b>${n}</b></span><span class="muted">${when}</span></div>`;
    }).join('');
    const dlg = document.createElement('div'); dlg.className = 'modal';
    setHTML(dlg, `<div class="modal-card" style="max-width:420px">
      <h3 style="margin:0 0 8px">Staggered send</h3>
      <p style="font-size:13px;color:#6b7280;margin:0 0 12px"><b style="color:#1f2937">${subject}</b> will go out in these stages, ${hours} hour${hours === 1 ? '' : 's'} apart. Nobody gets it twice — each person receives it in their earliest stage${rest ? ', and the last stage picks up everyone who has not had it yet' : ''}.</p>
      <div style="font-size:13px;margin-bottom:16px">${stageList}</div>
      ${preflightFails ? `<div style="background:#fdecef;border:1px solid #f5c2cb;border-radius:8px;padding:10px 12px;margin:0 0 12px;font-size:12px;color:#7a0016"><b>${preflightFails} pre-send check${preflightFails===1?'':'s'} failed.</b> Worth fixing before stage 1 goes out.</div>` : ''}
      <p class="muted" style="font-size:12px;margin:0 0 14px">Keep Raven open (or reopen it) for later stages — they resume automatically.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="ghost-btn" id="stc">Cancel</button>
        <button class="primary-btn" id="stg">Start — Stage 1 now</button>
      </div></div>`);
    document.body.appendChild(dlg);
    dlg.querySelector('#stc').onclick = () => dlg.remove();
    dlg.querySelector('#stg').onclick = () => {
      dlg.remove();
      window.api.sendStartStaggered(campaignId, tagOrder.slice(), hours, rest)
        .then(r => renderProgress(r.current))
        .catch(err => { if (window.toast) window.toast('Could not start: ' + (err.message || err), 'error', 6000); });
    };
  }

  el.querySelector('#start').onclick = () => {
    if (staggerActive()) return openStaggerConfirm();
    const tagIds = getSelectedTagIds();
    const count = stats.newCount;
    const subject = c.subject || '(untitled)';
    const dlg = document.createElement('div'); dlg.className = 'modal';
    dlg.innerHTML = `<div class="modal-card" style="max-width:380px;text-align:center">
      <div style="font-size:36px;margin-bottom:12px">📤</div>
      <h3 style="margin:0 0 8px">Ready to send?</h3>
      <p style="font-family:Arial,sans-serif;font-size:14px;color:#6b7280;margin:0 0 16px">
        <b style="color:#1f2937">${subject}</b><br>will be sent to <b style="color:#1f2937">${count.toLocaleString()} contact${count===1?'':'s'}</b>${tagIds.length?' in the selected segment':''}.<br>
        <span style="font-size:12px">This cannot be undone.</span>
      </p>
      ${preflightFails ? `<div style="text-align:left;background:#fdecef;border:1px solid #f5c2cb;border-radius:8px;padding:10px 12px;margin:0 0 16px;font-size:12px;color:#7a0016">
        <b>${preflightFails} pre-send check${preflightFails===1?'':'s'} failed.</b> Close this and look at the list above — sending now will show those problems to real people.
      </div>` : ''}
      <div style="display:flex;gap:8px;justify-content:center">
        <button class="ghost-btn" id="sc">Cancel</button>
        <button class="primary-btn" id="sg">Send ${count.toLocaleString()} email${count===1?'':'s'}</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#sc').onclick = () => dlg.remove();
    dlg.querySelector('#sg').onclick = () => {
      dlg.remove();
      window.api.sendStart(campaignId, tagIds.length ? tagIds : undefined).then(renderProgress);
    };
  };
  // Show scheduled info if campaign already has scheduled_at
  async function refreshScheduled() {
    const cList = await window.api.campaignsList();
    const fresh = cList.find(x => x.id === campaignId);
    const infoEl = el.querySelector('#scheduled-info');
    const labelEl = el.querySelector('#scheduled-label');
    const schedBtn = el.querySelector('#schedule-btn');
    if (fresh && fresh.scheduled_at) {
      const dt = new Date(fresh.scheduled_at.replace(' ','T'));
      labelEl.textContent = 'Scheduled: ' + dt.toLocaleString(undefined, {weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
      infoEl.classList.remove('hidden');
      schedBtn.textContent = '✎ Edit schedule';
    } else {
      infoEl.classList.add('hidden');
      schedBtn.textContent = '⏱ Schedule';
    }
  }
  refreshScheduled();

  // Show best send time hint asynchronously
  if (audience && audience.id) {
    window.api.analyticsBestSendTime(audience.id).then(data => {
      if (!data || data.totalOpens < 10) return; // need enough data
      const h = data.bestHour;
      const label = h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h-12}pm`;
      const hint = document.createElement('div');
      hint.style.cssText = 'margin-top:8px;font-size:12px;padding:6px 10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;color:#0369a1';
      hint.textContent = `💡 Based on ${data.totalOpens} opens from this audience, ${label} tends to get the best engagement.`;
      el.querySelector('#scheduled-info')?.parentNode.insertBefore(hint, el.querySelector('#scheduled-info').nextSibling);
    }).catch(() => {});
  }

  el.querySelector('#schedule-btn').onclick = async () => {
    const cList = await window.api.campaignsList();
    const fresh = cList.find(x => x.id === campaignId);
    // Default to tomorrow 9am local
    const def = new Date(); def.setDate(def.getDate()+1); def.setHours(9,0,0,0);
    const pad = n => String(n).padStart(2,'0');
    const defStr = def.getFullYear()+'-'+pad(def.getMonth()+1)+'-'+pad(def.getDate())+'T'+pad(def.getHours())+':00';
    const existing = fresh && fresh.scheduled_at ? fresh.scheduled_at.replace(' ','T').slice(0,16) : defStr;
    const dlg = document.createElement('div'); dlg.className = 'modal-overlay';
    dlg.innerHTML = `<div class="modal" style="width:360px">
      <div class="modal-head"><span>Schedule send</span><button class="modal-close" id="sc-close">✕</button></div>
      <div style="padding:20px;display:flex;flex-direction:column;gap:14px">
        <p style="margin:0;font-size:13px;color:var(--muted)">Choose a date and time. The campaign will send automatically to all new contacts at that time.</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${[['Tomorrow 9am',1,9],['Tomorrow 2pm',1,14],['Next Mon 9am','mon',9],['Next Tue 9am','tue',9],['Next Thu 10am','thu',10]].map(([label,day,h]) =>
            `<button type="button" class="ghost-btn sc-preset" data-day="${day}" data-h="${h}" style="font-size:11px;padding:3px 10px">${label}</button>`
          ).join('')}
        </div>
        <div>
          <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Date & time</label>
          <input type="datetime-local" id="sc-dt" class="inp" value="${existing}" style="width:100%">
        </div>
        <p style="margin:0;font-size:11px;color:var(--muted)">Times are in your local timezone. The app must be open at the scheduled time for the send to fire.</p>
      </div>
      <div style="padding:0 20px 20px;display:flex;gap:8px;justify-content:flex-end">
        <button class="ghost-btn" id="sc-cancel">Cancel</button>
        <button class="primary-btn" id="sc-confirm">Schedule</button>
      </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#sc-close').onclick = () => dlg.remove();
    dlg.querySelector('#sc-cancel').onclick = () => dlg.remove();
    dlg.querySelectorAll('.sc-preset').forEach(btn => btn.onclick = () => {
      const day = btn.dataset.day; const h = Number(btn.dataset.h);
      const d = new Date();
      if (typeof day === 'string' && isNaN(Number(day))) {
        const days = { sun:0, mon:1, tue:2, wed:3, thu:4, fri:5, sat:6 };
        const target = days[day]; const cur = d.getDay();
        let delta = target - cur; if (delta <= 0) delta += 7;
        d.setDate(d.getDate() + delta);
      } else { d.setDate(d.getDate() + Number(day)); }
      d.setHours(h, 0, 0, 0);
      const pad = n => String(n).padStart(2,'0');
      dlg.querySelector('#sc-dt').value = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(h)}:00`;
    });
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
    dlg.querySelector('#sc-confirm').onclick = async () => {
      const val = dlg.querySelector('#sc-dt').value;
      if (!val) { window.toast('Pick a date and time', 'warning'); return; }
      const iso = new Date(val).toISOString().replace('T',' ').slice(0,19);
      // Patch the campaign's scheduled_at without changing other fields
      const payload = { ...c, scheduled_at: iso };
      await window.api.campaignSave(payload);
      dlg.remove();
      window.toast('Send scheduled for ' + new Date(val).toLocaleString(), 'success');
      refreshScheduled();
    };
  };

  el.querySelector('#cancel-schedule-btn').onclick = async () => {
    const payload = { ...c, scheduled_at: null };
    await window.api.campaignSave(payload);
    window.toast('Schedule cancelled', 'info');
    refreshScheduled();
  };

  el.querySelector('#pause').onclick = () => window.api.sendPause(currentSendId);
  el.querySelector('#retry').onclick = async () => {
    await window.api.sendRetryFailed(currentSendId);
    window.api.sendResume(currentSendId).then(renderProgress);
  };
  el.querySelector('#resume').onclick = () => window.api.sendResume(currentSendId).then(renderProgress);

  const viewRoot = document.getElementById('view');
  const obs = new MutationObserver(() => { if (!viewRoot.contains(el.querySelector('#stats'))) { off(); obs.disconnect(); } });
  obs.observe(viewRoot, { childList: true });
}
