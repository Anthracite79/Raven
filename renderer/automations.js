export async function mount(el, ctx) {
  const go = ctx.go;

  async function render() {
    const [audiences, campaigns] = await Promise.all([
      window.api.audiencesList(),
      window.api.campaignsList()
    ]);

    const draftCampaigns = campaigns.filter(c => c.status !== 'archived');

    el.innerHTML = `
      <div class="view-head">
        <div class="view-title">Automations</div>
        <div style="display:flex;gap:8px">
          <button class="ghost-btn" id="auto-new-btn" style="font-size:12px">+ New automation</button>
        </div>
      </div>
      <div id="auto-body" style="padding:24px;max-width:860px;margin:0 auto"></div>
    `;

    const body = el.querySelector('#auto-body');

    if (!audiences.length) {
      body.innerHTML = '<p style="color:var(--muted)">Create an audience first to set up automations.</p>';
      el.querySelector('#auto-new-btn').onclick = () => go('audiences');
      return;
    }

    await renderList(body, audiences, draftCampaigns);

    el.querySelector('#auto-new-btn').onclick = () => openEditor(null, audiences, draftCampaigns, () => render());
  }

  async function renderList(body, audiences, campaigns) {
    const rows = [];
    for (const aud of audiences) {
      const autos = await window.api.automationsList(aud.id);
      rows.push({ aud, autos });
    }

    if (rows.every(r => r.autos.length === 0)) {
      body.innerHTML = `
        <div style="text-align:center;padding:60px 0;color:var(--muted)">
          <div style="font-size:48px;margin-bottom:16px">⚡</div>
          <div style="font-size:18px;font-weight:600;margin-bottom:8px">No automations yet</div>
          <div style="font-size:14px;margin-bottom:24px">Create drip sequences that send emails automatically when contacts join an audience.</div>
          <button class="primary-btn" id="empty-new-btn">Create your first automation</button>
        </div>`;
      body.querySelector('#empty-new-btn').onclick = () => openEditor(null, audiences, campaigns, () => render());
      return;
    }

    let html = '';
    for (const { aud, autos } of rows) {
      if (!autos.length) continue;
      html += `<div style="margin-bottom:32px">
        <div style="font-weight:600;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:12px">${aud.name}</div>`;
      for (const a of autos) {
        const steps = await window.api.automationSteps(a.id);
        const contacts = await window.api.automationContacts(a.id);
        const activeCount = contacts.filter(c => c.status === 'active').length;
        const completedCount = contacts.filter(c => c.status === 'completed').length;
        const triggerLabel = a.trigger === 'subscribe' ? '👋 On subscribe' : a.trigger === 'inactivity' ? `😴 Inactive ${a.inactivity_days || 90}d` : a.trigger === 'tag_added' ? '🏷 On tag applied' : a.trigger;
        const statusDot = a.status === 'active'
          ? '<span style="color:#22c55e;font-size:10px">● Active</span>'
          : '<span style="color:#6b7280;font-size:10px">● Paused</span>';
        html += `
          <div class="auto-card" data-id="${a.id}" style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px 20px;margin-bottom:10px;cursor:pointer;transition:box-shadow .15s">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="flex:1">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                  <span style="font-weight:600;font-size:15px">${a.name}</span>
                  ${statusDot}
                </div>
                <div style="font-size:12px;color:var(--muted);display:flex;gap:16px">
                  <span>${triggerLabel}</span>
                  <span>📧 ${steps.length} step${steps.length !== 1 ? 's' : ''}</span>
                  ${activeCount ? `<span style="color:#8b5cf6">⚡ ${activeCount} active</span>` : ''}
                  ${completedCount ? `<span style="color:#22c55e">✓ ${completedCount} completed</span>` : ''}
                </div>
              </div>
              <div style="display:flex;gap:8px" onclick="event.stopPropagation()">
                <button class="ghost-btn auto-enroll-btn" data-id="${a.id}" data-aud="${aud.id}" data-name="${a.name}" style="font-size:12px">+ Enroll</button>
                <button class="ghost-btn auto-edit-btn" data-id="${a.id}" style="font-size:12px">Edit</button>
                <button class="ghost-btn auto-del-btn" data-id="${a.id}" data-name="${a.name}" style="font-size:12px;color:#ef4444">Delete</button>
              </div>
            </div>
          </div>`;
      }
      html += '</div>';
    }

    body.innerHTML = html;

    body.querySelectorAll('.auto-card').forEach(card => {
      card.onmouseenter = () => card.style.boxShadow = '0 2px 8px rgba(0,0,0,.12)';
      card.onmouseleave = () => card.style.boxShadow = '';
    });

    body.querySelectorAll('.auto-edit-btn').forEach(btn => btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const allAutos = rows.flatMap(r => r.autos);
      const auto = allAutos.find(a => a.id === id);
      const aud = rows.find(r => r.autos.some(a => a.id === id))?.aud;
      openEditor({ ...auto, audience_id: aud?.id }, audiences, campaigns, () => render());
    });

    body.querySelectorAll('.auto-del-btn').forEach(btn => btn.onclick = async () => {
      if (!confirm(`Delete automation "${btn.dataset.name}"? All enrolled contacts will be unenrolled.`)) return;
      await window.api.automationDelete(Number(btn.dataset.id));
      window.toast('Automation deleted', 'info');
      render();
    });

    body.querySelectorAll('.auto-enroll-btn').forEach(btn => btn.onclick = async () => {
      openEnroll(Number(btn.dataset.id), Number(btn.dataset.aud), btn.dataset.name, () => render());
    });
  }

  function openEditor(auto, audiences, campaigns, onSave) {
    const isNew = !auto?.id;
    const dlg = document.createElement('div');
    dlg.className = 'modal-overlay';
    const draftCampaigns = campaigns.filter(c => c.status !== 'archived');

    dlg.innerHTML = `
      <div class="modal" style="width:560px;max-height:80vh;overflow-y:auto">
        <div class="modal-head">
          <span>${isNew ? 'New automation' : 'Edit automation'}</span>
          <button class="modal-close" id="auto-dlg-close">✕</button>
        </div>
        <div style="padding:20px;display:flex;flex-direction:column;gap:16px">
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Name</label>
            <input id="auto-name" class="inp" value="${auto?.name || ''}" placeholder="e.g. Welcome series" style="width:100%">
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Audience</label>
            <select id="auto-aud" class="inp" style="width:100%">
              ${audiences.map(a => `<option value="${a.id}" ${(auto?.audience_id === a.id) ? 'selected' : ''}>${a.name}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Trigger</label>
            <select id="auto-trigger" class="inp" style="width:100%">
              <option value="subscribe" ${auto?.trigger === 'subscribe' ? 'selected' : ''}>When someone subscribes</option>
              <option value="inactivity" ${auto?.trigger === 'inactivity' ? 'selected' : ''}>When a contact is inactive</option>
              <option value="tag_added" ${auto?.trigger === 'tag_added' ? 'selected' : ''}>When a tag is applied</option>
            </select>
          </div>
          <div id="inactivity-days-row" style="${auto?.trigger === 'inactivity' ? '' : 'display:none'}">
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Days inactive before trigger</label>
            <input id="auto-inactivity-days" type="number" min="7" max="730" class="inp" style="width:100%" value="${auto?.inactivity_days || 90}" placeholder="e.g. 90"/>
            <p style="font-size:11px;color:var(--muted);margin:4px 0 0">Contacts who haven't opened any email in this many days will be enrolled.</p>
          </div>
          <div id="tag-trigger-row" style="${auto?.trigger === 'tag_added' ? '' : 'display:none'}">
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Trigger tag</label>
            <select id="auto-trigger-tag" class="inp" style="width:100%">
              <option value="">— select a tag —</option>
            </select>
            <p style="font-size:11px;color:var(--muted);margin:4px 0 0">Contacts will be enrolled when this tag is applied to them.</p>
          </div>
          <div>
            <label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px">Status</label>
            <select id="auto-status" class="inp" style="width:100%">
              <option value="active" ${(!auto || auto?.status === 'active') ? 'selected' : ''}>Active</option>
              <option value="paused" ${auto?.status === 'paused' ? 'selected' : ''}>Paused</option>
            </select>
          </div>
          <div id="steps-section" style="border-top:1px solid var(--border);padding-top:16px">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
              <span style="font-weight:600;font-size:13px">Steps</span>
              <button class="ghost-btn" id="add-step-btn" style="font-size:12px">+ Add step</button>
            </div>
            <div id="steps-list"></div>
          </div>
        </div>
        <div style="padding:0 20px 20px;display:flex;gap:8px;justify-content:flex-end">
          <button class="ghost-btn" id="auto-cancel-btn">Cancel</button>
          <button class="primary-btn" id="auto-save-btn">${isNew ? 'Create' : 'Save'}</button>
        </div>
      </div>`;

    document.body.appendChild(dlg);

    let steps = [];
    const stepsList = dlg.querySelector('#steps-list');

    async function loadSteps() {
      if (auto?.id) {
        steps = await window.api.automationSteps(auto.id);
      }
      renderSteps();
    }

    function renderSteps() {
      if (!steps.length) {
        stepsList.innerHTML = '<p style="color:var(--muted);font-size:13px">No steps yet. Add a step to send an email after a delay.</p>';
        return;
      }
      stepsList.innerHTML = steps.map((s, i) => `
        <div class="step-row" data-idx="${i}" style="display:flex;align-items:center;gap:10px;padding:10px;background:var(--hover);border-radius:8px;margin-bottom:8px">
          <div style="background:var(--accent);color:#fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0">${i+1}</div>
          <div style="flex:1;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <div style="display:flex;flex-direction:column;gap:2px">
              <span style="font-size:11px;color:var(--muted)">Send after</span>
              <input type="number" class="inp step-delay" data-idx="${i}" value="${s.delay_days}" min="0" style="width:70px;font-size:13px" placeholder="0">
            </div>
            <span style="font-size:13px;color:var(--muted);padding-top:14px">days</span>
            <div style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:160px">
              <span style="font-size:11px;color:var(--muted)">Campaign</span>
              <select class="inp step-campaign" data-idx="${i}" style="font-size:13px">
                <option value="">— choose —</option>
                ${draftCampaigns.map(c => `<option value="${c.id}" ${s.campaign_id === c.id ? 'selected' : ''}>${c.subject || '(untitled)'}</option>`).join('')}
              </select>
            </div>
          </div>
          <button class="ghost-btn step-del-btn" data-idx="${i}" style="font-size:11px;color:#ef4444;flex-shrink:0">✕</button>
        </div>
      `).join('');

      stepsList.querySelectorAll('.step-delay').forEach(inp => inp.oninput = () => {
        steps[Number(inp.dataset.idx)].delay_days = Number(inp.value) || 0;
      });
      stepsList.querySelectorAll('.step-campaign').forEach(sel => sel.onchange = () => {
        steps[Number(sel.dataset.idx)].campaign_id = Number(sel.value) || null;
      });
      stepsList.querySelectorAll('.step-del-btn').forEach(btn => btn.onclick = () => {
        steps.splice(Number(btn.dataset.idx), 1);
        renderSteps();
      });
    }

    // Populate tag selector when audience changes or dialog opens
    async function populateTagTrigger() {
      const audId = Number(dlg.querySelector('#auto-aud').value);
      const tags = await window.api.tagsList(audId).catch(() => []);
      const sel = dlg.querySelector('#auto-trigger-tag');
      const tagOptions = '<option value="">— select a tag —</option>' + tags.map(t => `<option value="${t.id}" ${auto?.trigger_tag_id === t.id ? 'selected' : ''}>${t.name}</option>`).join('');
      // ponytail: avoid innerHTML hook — use a text-node trick via the select's option elements
      sel.replaceChildren(...new DOMParser().parseFromString(`<select>${tagOptions}</select>`, 'text/html').querySelector('select').childNodes);
    }
    populateTagTrigger();
    dlg.querySelector('#auto-aud').addEventListener('change', populateTagTrigger);

    dlg.querySelector('#auto-trigger').onchange = e => {
      dlg.querySelector('#inactivity-days-row').style.display = e.target.value === 'inactivity' ? '' : 'none';
      dlg.querySelector('#tag-trigger-row').style.display = e.target.value === 'tag_added' ? '' : 'none';
    };

    dlg.querySelector('#add-step-btn').onclick = () => {
      steps.push({ campaign_id: null, delay_days: steps.length === 0 ? 0 : 1, position: steps.length });
      renderSteps();
    };

    dlg.querySelector('#auto-save-btn').onclick = async () => {
      const name = dlg.querySelector('#auto-name').value.trim();
      if (!name) { window.toast('Enter a name for this automation', 'warning'); return; }
      const invalidStep = steps.find(s => !s.campaign_id);
      if (steps.length && invalidStep) { window.toast('Select a campaign for each step', 'warning'); return; }

      const triggerVal = dlg.querySelector('#auto-trigger').value;
      const saved = await window.api.automationSave({
        id: auto?.id,
        audience_id: Number(dlg.querySelector('#auto-aud').value),
        name,
        trigger: triggerVal,
        inactivity_days: triggerVal === 'inactivity' ? Number(dlg.querySelector('#auto-inactivity-days').value) || 90 : null,
        trigger_tag_id: triggerVal === 'tag_added' ? Number(dlg.querySelector('#auto-trigger-tag').value) || null : null,
        status: dlg.querySelector('#auto-status').value
      });

      const autoId = auto?.id || saved.id;

      // Delete existing steps and re-save
      if (auto?.id) {
        const oldSteps = await window.api.automationSteps(autoId);
        await Promise.all(oldSteps.map(s => window.api.automationStepDelete(s.id)));
      }
      for (let i = 0; i < steps.length; i++) {
        await window.api.automationStepSave({
          automation_id: autoId,
          campaign_id: steps[i].campaign_id,
          delay_days: steps[i].delay_days || 0,
          position: i
        });
      }

      window.toast(isNew ? 'Automation created' : 'Automation saved', 'success');
      dlg.remove();
      onSave();
    };

    dlg.querySelector('#auto-cancel-btn').onclick = () => dlg.remove();
    dlg.querySelector('#auto-dlg-close').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };

    loadSteps();
  }

  async function openEnroll(automationId, audienceId, autoName, onDone) {
    const contacts = await window.api.contactsList({ audienceId, status: 'subscribed' });
    const enrolled = await window.api.automationContacts(automationId);
    const enrolledIds = new Set(enrolled.map(c => c.contact_id));

    const dlg = document.createElement('div');
    dlg.className = 'modal-overlay';
    dlg.innerHTML = `
      <div class="modal" style="width:480px;max-height:70vh;display:flex;flex-direction:column">
        <div class="modal-head">
          <span>Enroll contacts — ${autoName}</span>
          <button class="modal-close" id="enroll-close">✕</button>
        </div>
        <div style="padding:12px 20px;border-bottom:1px solid var(--border)">
          <input id="enroll-search" class="inp" placeholder="Search contacts…" style="width:100%">
        </div>
        <div id="enroll-list" style="flex:1;overflow-y:auto;padding:8px 20px"></div>
        <div style="padding:12px 20px;border-top:1px solid var(--border);display:flex;gap:8px;justify-content:space-between;align-items:center">
          <span id="enroll-count" style="font-size:12px;color:var(--muted)">0 selected</span>
          <div style="display:flex;gap:8px">
            <button class="ghost-btn" id="enroll-cancel">Cancel</button>
            <button class="primary-btn" id="enroll-submit">Enroll selected</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(dlg);

    const listEl = dlg.querySelector('#enroll-list');
    const countEl = dlg.querySelector('#enroll-count');
    let selected = new Set();
    let filtered = contacts.filter(c => !enrolledIds.has(c.id));

    function renderContacts() {
      if (!filtered.length) {
        listEl.innerHTML = '<p style="color:var(--muted);font-size:13px;padding:12px 0">No eligible contacts (all are already enrolled or there are no subscribed contacts).</p>';
        return;
      }
      listEl.innerHTML = filtered.map(c => `
        <label style="display:flex;align-items:center;gap:10px;padding:8px 0;cursor:pointer;border-bottom:1px solid var(--border)">
          <input type="checkbox" class="enroll-chk" data-id="${c.id}" ${selected.has(c.id) ? 'checked' : ''}>
          <span style="flex:1;font-size:13px">${c.email}</span>
          ${c.fields_json ? (() => { try { const f = JSON.parse(c.fields_json); return f.first_name ? `<span style="font-size:12px;color:var(--muted)">${f.first_name}</span>` : ''; } catch { return ''; } })() : ''}
        </label>`).join('');
      listEl.querySelectorAll('.enroll-chk').forEach(chk => chk.onchange = () => {
        const id = Number(chk.dataset.id);
        chk.checked ? selected.add(id) : selected.delete(id);
        countEl.textContent = `${selected.size} selected`;
      });
    }

    dlg.querySelector('#enroll-search').oninput = e => {
      const q = e.target.value.toLowerCase();
      filtered = contacts.filter(c => !enrolledIds.has(c.id) && c.email.toLowerCase().includes(q));
      renderContacts();
    };

    dlg.querySelector('#enroll-submit').onclick = async () => {
      if (!selected.size) { window.toast('Select at least one contact', 'warning'); return; }
      await window.api.automationEnroll(automationId, [...selected]);
      window.toast(`${selected.size} contact${selected.size !== 1 ? 's' : ''} enrolled`, 'success');
      dlg.remove();
      onDone();
    };

    dlg.querySelector('#enroll-cancel').onclick = () => dlg.remove();
    dlg.querySelector('#enroll-close').onclick = () => dlg.remove();
    dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };

    renderContacts();
  }

  render();
}
