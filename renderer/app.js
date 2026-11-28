import { mount as accounts } from './accounts.js';
import { mount as audiences } from './audiences.js';
import { mount as editor } from './editor.js';
import { mount as analytics } from './analytics.js';
import { mount as settings } from './settings.js';
import { mount as signup } from './signup.js';

const views = {
  campaigns: { label: 'Campaigns', mount: editor },
  audiences:  { label: 'Audiences',  mount: audiences },
  signup:     { label: 'Signup forms', mount: signup },
  accounts:   { label: 'Accounts',   mount: accounts },
  analytics:  { label: 'Analytics',  mount: analytics },
  settings:   { label: 'Settings',   mount: settings },
};
const ctx = { go, params: {} };

function go(name, params) { ctx.params = params || {}; render(name); }
function render(name) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === name));
  const view = document.getElementById('view'); view.innerHTML = '';
  (views[name]?.mount || views.campaigns.mount)(view, ctx);
}
function buildNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = Object.entries(views).map(([k, v]) =>
    `<button class="nav-item" data-view="${k}">${v.label}</button>`).join('');
  nav.querySelectorAll('.nav-item').forEach(b => b.onclick = () => go(b.dataset.view));
}

// Global search modal (Cmd+K)
function openSearch() {
  const dlg = document.createElement('div');
  dlg.className = 'modal';
  dlg.style.alignItems = 'flex-start';
  dlg.style.paddingTop = '80px';
  dlg.innerHTML = `<div class="modal-card" style="width:560px;padding:0;overflow:hidden">
    <div style="padding:14px 18px;border-bottom:1px solid #e6e6e9;display:flex;align-items:center;gap:10px">
      <span style="font-size:16px;color:#86868b">&#128269;</span>
      <input id="gs-input" class="search" style="border:none;padding:0;flex:1;font-size:15px" placeholder="Search campaigns, contacts, audiences…" autofocus/>
    </div>
    <div id="gs-results" style="max-height:360px;overflow-y:auto;padding:6px 0"></div>
    <div style="padding:8px 14px;border-top:1px solid #e6e6e9;font-size:11px;color:#86868b">↑↓ navigate · Enter to go · Esc to close</div>
  </div>`;
  document.body.appendChild(dlg);
  dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { dlg.remove(); document.removeEventListener('keydown', esc); }
  });
  const input = dlg.querySelector('#gs-input');
  const resultsEl = dlg.querySelector('#gs-results');
  let debounce;
  const quickActions = [
    { icon:'📧', label:'New campaign', sub:'Create a new email campaign', action:() => { dlg.remove(); go('campaigns'); setTimeout(() => document.getElementById('new')?.click(), 100); } },
    { icon:'📊', label:'Analytics', sub:'View send stats and open rates', action:() => { dlg.remove(); go('analytics'); } },
    { icon:'👥', label:'Audiences', sub:'Manage subscriber lists', action:() => { dlg.remove(); go('audiences'); } },
    { icon:'⚙', label:'Settings', sub:'Sending, images, suppression', action:() => { dlg.remove(); go('settings'); } },
    { icon:'📤', label:'Accounts', sub:'Configure SMTP accounts', action:() => { dlg.remove(); go('accounts'); } },
  ];
  function renderResults(results, sectionLabel) {
    if (!results.length) { resultsEl.innerHTML = '<div class="muted" style="padding:12px 18px">No results.</div>'; return; }
    const header = sectionLabel ? `<div style="padding:8px 14px 4px;font-size:10px;font-weight:700;color:#86868b;text-transform:uppercase;letter-spacing:.06em">${sectionLabel}</div>` : '';
    resultsEl.innerHTML = header + results.map((r,i) => `<div class="gs-item" data-i="${i}" tabindex="0" style="display:flex;align-items:center;gap:10px;padding:9px 18px;cursor:pointer">
      <span style="font-size:16px;width:22px;text-align:center">${r.icon}</span>
      <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:500;color:#1d1d1f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.label}</div>
        <div style="font-size:11px;color:#86868b">${r.type ? r.type+' · ':''} ${r.sub||''}</div></div>
    </div>`).join('');
    resultsEl.querySelectorAll('.gs-item').forEach((el, i) => {
      el.onmouseenter = () => el.style.background = 'var(--hover)';
      el.onmouseleave = () => el.style.background = '';
      el.onclick = () => results[i].action();
      el.onkeydown = e => { if (e.key === 'Enter') results[i].action(); };
    });
  }
  async function doSearch(q) {
    if (!q.trim()) { renderResults(quickActions, 'Quick actions'); return; }
    resultsEl.innerHTML = '<div class="muted" style="padding:12px 18px">Searching…</div>';
    const [campaigns, allAudiences, contacts] = await Promise.all([
      window.api.campaignsList(), window.api.audiencesList(), window.api.contactsGlobalSearch(q)
    ]);
    const ql = q.toLowerCase();
    const results = [
      ...campaigns.filter(c => (c.subject||'').toLowerCase().includes(ql)).slice(0,5)
        .map(c => ({ type:'Campaign', icon:'📧', label:c.subject||'(untitled)', sub:'Draft', action:() => { go('campaigns',{editId:c.id}); dlg.remove(); } })),
      ...(contacts||[]).slice(0,5).map(c => {
        const f = JSON.parse(c.fields_json||'{}');
        return { type:'Contact · '+c.audience_name, icon:'👤', label:c.email, sub:[f.first_name,f.surname].filter(Boolean).join(' ')||'No name',
          action:() => { go('contacts',{audienceId:c.audience_id}); dlg.remove(); } };
      }),
      ...allAudiences.filter(a => a.name.toLowerCase().includes(ql)).slice(0,3)
        .map(a => ({ type:'Audience', icon:'👥', label:a.name, sub:`${a.subscriber_count||0} subscribers`, action:() => { go('audiences'); dlg.remove(); } })),
      ...quickActions.filter(a => a.label.toLowerCase().includes(ql)).map(a => ({ ...a, type:'Action' })),
    ];
    renderResults(results, '');
  }
  input.oninput = () => { clearTimeout(debounce); debounce = setTimeout(() => doSearch(input.value), 200); };
  input.onkeydown = e => {
    const items = [...resultsEl.querySelectorAll('.gs-item')];
    if (!items.length) return;
    const active = resultsEl.querySelector('.gs-item.active');
    const idx = active ? items.indexOf(active) : -1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = items[(idx + 1) % items.length];
      if (active) { active.classList.remove('active'); active.style.background = ''; }
      next.classList.add('active'); next.style.background = 'var(--hover)'; next.scrollIntoView({ block:'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = items[(idx - 1 + items.length) % items.length];
      if (active) { active.classList.remove('active'); active.style.background = ''; }
      prev.classList.add('active'); prev.style.background = 'var(--hover)'; prev.scrollIntoView({ block:'nearest' });
    } else if (e.key === 'Enter' && active) {
      e.preventDefault(); active.click();
    }
  };
  doSearch('');
}

const NAV_KEYS = { '1':'campaigns','2':'audiences','3':'accounts','4':'analytics','5':'settings' };
document.addEventListener('keydown', e => {
  const typing = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.metaKey||e.ctrlKey) && e.key === 'k') { e.preventDefault(); openSearch(); }
  if ((e.metaKey||e.ctrlKey) && e.key === ',') { e.preventDefault(); go('settings'); }
  if ((e.metaKey||e.ctrlKey) && NAV_KEYS[e.key]) { e.preventDefault(); go(NAV_KEYS[e.key]); }
  if (e.key === '?' && !typing) { e.preventDefault(); openHelp(); }
});

function openHelp() {
  const dlg = document.createElement('div'); dlg.className = 'modal';
  const card = document.createElement('div'); card.className = 'modal-card'; card.style.maxWidth = '460px';
  card.innerHTML = '<h3 style="margin:0 0 16px">Keyboard shortcuts</h3>';
  [['⌘K','Global search'],['⌘,','Settings'],['⌘1','Campaigns'],['⌘2','Audiences'],
   ['⌘3','Accounts'],['⌘4','Analytics'],['⌘N','New campaign'],['⌘S','Save (in editor)'],['?','This help']
  ].forEach(([k,d]) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td style="width:120px;padding:5px 12px 5px 0"><kbd style="background:#f5f5f7;border:1px solid #d8d8db;border-radius:4px;padding:2px 7px;font-size:12px">${k}</kbd></td><td style="padding:5px 0">${d}</td>`;
    card.appendChild(Object.assign(document.createElement('table'), { className:'tbl', style:'width:100%' })).appendChild(tr);
  });
  card.innerHTML += '<div class="form-actions" style="margin-top:12px"><button class="primary-btn" id="hc">Close</button></div>';
  dlg.appendChild(card); document.body.appendChild(dlg);
  dlg.querySelector('#hc').onclick = () => dlg.remove();
  dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };
}

// Global toast
window.toast = (msg, type = 'info', ms = 3000) => {
  let tray = document.getElementById('toast-tray');
  if (!tray) {
    tray = Object.assign(document.createElement('div'), { id:'toast-tray' });
    tray.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none';
    document.body.appendChild(tray);
  }
  const colors = { info:'#1d4ed8', success:'#16a34a', warn:'#d97706', error:'#dc2626' };
  const icons  = { info:'ℹ', success:'✓', warn:'⚠', error:'✕' };
  const t = document.createElement('div');
  t.style.cssText = `background:${colors[type]||colors.info};color:#fff;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:500;display:flex;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(0,0,0,.2);opacity:0;transform:translateY(8px);transition:all .2s;pointer-events:auto;max-width:320px`;
  t.innerHTML = `<span style="font-size:15px">${icons[type]||icons.info}</span><span>${msg}</span>`;
  tray.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; });
  const remove = () => { t.style.opacity='0'; t.style.transform='translateY(8px)'; setTimeout(() => t.remove(), 200); };
  setTimeout(remove, ms);
  t.onclick = remove;
  return t;
};

// Toast with an action button — used for "Deleted … [Undo]".
// Clicking the body dismisses; only the button runs the action.
window.toastAction = (msg, actionLabel, onAction, ms = 10000) => {
  const t = window.toast(msg, 'info', ms);
  if (!t) return;
  const btn = document.createElement('button');
  btn.textContent = actionLabel;
  btn.style.cssText = 'margin-left:6px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.45);color:#fff;'
    + 'font-size:12px;font-weight:700;padding:3px 10px;border-radius:6px;cursor:pointer;flex-shrink:0';
  btn.onmouseenter = () => { btn.style.background = 'rgba(255,255,255,.34)'; };
  btn.onmouseleave = () => { btn.style.background = 'rgba(255,255,255,.2)'; };
  btn.onclick = async (e) => {
    e.stopPropagation();
    btn.disabled = true; btn.textContent = '…';
    try { await onAction(); } finally { t.style.opacity = '0'; setTimeout(() => t.remove(), 200); }
  };
  t.appendChild(btn);
};

buildNav();

// Search shortcut in sidebar
const srchHint = document.createElement('div'); srchHint.className = 'search-hint';
const srchBtn = document.createElement('button'); srchBtn.className = 'search-hint-btn';
srchBtn.innerHTML = '&#128269; Search <kbd>⌘K</kbd>';
srchBtn.onclick = openSearch;
srchHint.appendChild(srchBtn);
document.getElementById('nav')?.before(srchHint);

// Send progress bar in sidebar
const sendIndicator = document.createElement('div');
sendIndicator.id = 'send-progress-indicator';
sendIndicator.style.cssText = 'display:none;padding:10px 14px;border-top:1px solid #e6e6e9;font-size:11px;color:#86868b;flex-shrink:0';
sendIndicator.innerHTML = `
  <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px">
    <span id="spi-icon" style="font-size:13px">📤</span>
    <span id="spi-label" style="font-weight:500;color:#1d1d1f">Sending…</span>
  </div>
  <div style="background:#e6e6e9;border-radius:3px;height:4px;overflow:hidden">
    <div id="spi-bar" style="background:#0071e3;height:100%;width:0%;transition:width .3s;border-radius:3px"></div>
  </div>
  <div id="spi-detail" style="margin-top:4px;color:#86868b"></div>`;
document.getElementById('nav')?.after(sendIndicator);

let _lastSendTotal = 0;
window.api.onProgress(data => {
  const ind = document.getElementById('send-progress-indicator');
  const bar = document.getElementById('spi-bar');
  const label = document.getElementById('spi-label');
  const detail = document.getElementById('spi-detail');
  const icon  = document.getElementById('spi-icon');
  if (!ind) return;
  const failed = data.failed || 0;
  // Progress events carry { status:'sending'|'done'|'paused'|... }, not a `done` boolean —
  // key off status, otherwise the indicator never clears and is stuck on "Sending…".
  if (data.status === 'done' || data.status === 'error') {
    icon.textContent = failed > 0 ? '⚠' : '✓';
    label.textContent = failed > 0 ? `Sent with ${failed} failed` : 'Send complete';
    bar.style.width = '100%';
    bar.style.background = failed > 0 ? '#d97706' : '#16a34a';
    detail.textContent = `${data.sent} sent${failed ? ', '+failed+' failed' : ''}`;
    setTimeout(() => { if (ind) ind.style.display = 'none'; bar.style.background='#0071e3'; bar.style.width='0%'; }, 4000);
    return;
  }
  // Only show the "Sending…" indicator while a send is actually active.
  if (data.status !== 'sending' && data.status !== 'queued' && data.status !== 'paused') { ind.style.display = 'none'; return; }
  ind.style.display = 'block'; icon.textContent = '📤';
  label.textContent = data.status === 'paused' ? 'Paused' : 'Sending…';
  bar.style.background = '#0071e3';
  if (data.total) { _lastSendTotal = data.total; bar.style.width = Math.round((data.sent/data.total)*100)+'%'; }
  else if (_lastSendTotal) { bar.style.width = Math.round((data.sent/_lastSendTotal)*100)+'%'; }
  detail.textContent = `${data.sent}${_lastSendTotal ? ' / '+_lastSendTotal : ''} emails`;
});

go('campaigns');

// Pull any new website signups in the background shortly after launch (safe no-op if no forms).
setTimeout(() => { try { window.api.signupSync?.(); } catch {} }, 4000);

// Remove splash once everything is rendered
requestAnimationFrame(() => {
  setTimeout(() => {
    const splash = document.getElementById('splash');
    if (splash) { splash.style.transition='opacity .4s'; splash.style.opacity='0'; setTimeout(() => splash.remove(), 400); }
  }, 600);
});
