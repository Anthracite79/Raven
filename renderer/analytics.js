// Render a simple SVG bar chart for weekly subscriber growth.
function growthChart(data) {
  const W = 560, H = 90, pad = { l: 36, r: 8, t: 4, b: 20 };
  const cw = W - pad.l - pad.r, ch = H - pad.t - pad.b;
  const maxNew = Math.max(...data.map(d => d.new_subs), 1);
  const maxTotal = Math.max(...data.map(d => d.total), 1);
  const bw = cw / data.length - 2;

  const bars = data.map((d, i) => {
    const x = pad.l + i * (cw / data.length) + 1;
    const bh = Math.max(1, Math.round(d.new_subs / maxNew * ch));
    return `<rect x="${x.toFixed(1)}" y="${(pad.t + ch - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" fill="#3b82f6" opacity=".8" rx="2"><title>Week ${d.week}: +${d.new_subs} new, ${d.total} total</title></rect>`;
  }).join('');

  const yTicks = [0, Math.round(maxTotal / 2), maxTotal].map(v => {
    const y = (pad.t + ch - Math.round(v / maxTotal * ch) + 3).toFixed(1);
    const lbl = v > 999 ? (v/1000).toFixed(1)+'k' : v;
    return `<text x="${pad.l - 4}" y="${y}" text-anchor="end" font-size="9" fill="#86868b">${lbl}</text>`;
  }).join('');

  const xLabels = [0, 7, 15].map(i => {
    const x = (pad.l + i * (cw / data.length) + bw / 2 + 1).toFixed(1);
    const lbl = data[i]?.week.slice(5) || '';
    return `<text x="${x}" y="${H}" text-anchor="middle" font-size="9" fill="#86868b">${lbl}</text>`;
  }).join('');

  const linePoints = data.map((d,i) => {
    const x = (pad.l + i * (cw / data.length) + bw / 2 + 1).toFixed(1);
    const y = (pad.t + ch - Math.round(d.total / maxTotal * ch)).toFixed(1);
    return `${x},${y}`;
  }).join(' ');

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;display:block;overflow:visible">
    ${yTicks}${xLabels}${bars}
    <polyline points="${linePoints}" fill="none" stroke="#1d4ed8" stroke-width="1.5" opacity=".6"/>
  </svg>`;
}

export async function mount(el) {
  el.innerHTML = '<div class="view-head"><div class="view-title">Analytics</div></div><div class="view-body"><div class="muted">Loading…</div></div>';
  const [campaigns, growth, openCounts, sendHistory, unsubReasons, domainStats] = await Promise.all([
    window.api.campaignsList(),
    window.api.analyticsGrowth().catch(() => []),
    window.api.analyticsOpenCounts().catch(() => ({})),
    window.api.analyticsSendHistory().catch(() => []),
    window.api.suppressionReasons().catch(() => []),
    window.api.analyticsDomainBreakdown().catch(() => []),
  ]);
  const rows = await Promise.all(campaigns
    .filter(c => c.total_sent > 0)
    .map(async c => {
      const s = await window.api.sendStats(c.id);
      return { c, s };
    }));
  const allSent = rows.reduce((a, r) => a + r.s.current.sent, 0);
  const allBounced = rows.reduce((a, r) => a + r.s.current.bounced, 0);
  const allFailed = rows.reduce((a, r) => a + r.s.current.failed, 0);
  const deliveryRate = allSent ? Math.round((allSent - allBounced) / allSent * 100) : 0;
  const bounceRate = allSent ? Math.round(allBounced / allSent * 100 * 10) / 10 : 0;
  const allOpens = rows.reduce((a, r) => a + (openCounts[r.c.id]?.opens || 0), 0);
  const allClicks = rows.reduce((a, r) => a + (openCounts[r.c.id]?.clicks || 0), 0);
  const openRate = allSent ? Math.round(allOpens / allSent * 100 * 10) / 10 : 0;
  const clickRate = allSent ? Math.round(allClicks / allSent * 100 * 10) / 10 : 0;
  const reputationScore = allSent === 0 ? null
    : Math.min(100, Math.round(deliveryRate * 0.8 + (allFailed === 0 ? 20 : Math.max(0, 20 - allFailed))));
  const repColor = !reputationScore ? '#86868b' : reputationScore >= 95 ? '#22c55e' : reputationScore >= 85 ? '#eab308' : '#ef4444';
  const repLabel = !reputationScore ? 'No sends yet' : reputationScore >= 95 ? 'Excellent' : reputationScore >= 85 ? 'Good' : reputationScore >= 70 ? 'Fair' : 'Poor';
  const totalSubs = growth.length ? growth[growth.length - 1].total : 0;
  const newThisWeek = growth.length ? growth[growth.length - 1].new_subs : 0;
  const prevWeek = growth.length > 1 ? growth[growth.length - 2].new_subs : 0;
  const growthTrend = newThisWeek > prevWeek ? '↑' : newThisWeek < prevWeek ? '↓' : '—';
  const growthColor = newThisWeek > prevWeek ? '#22c55e' : newThisWeek < prevWeek ? '#ef4444' : '#86868b';

  const kpis = `<div class="analytics-kpis">
    <div class="kpi-card"><div class="kpi-num">${allSent.toLocaleString()}</div><div class="kpi-label">Total emails sent</div></div>
    <div class="kpi-card"><div class="kpi-num">${deliveryRate}%</div><div class="kpi-label">Delivery rate</div></div>
    <div class="kpi-card"><div class="kpi-num" style="color:${repColor}">${reputationScore !== null ? reputationScore : '—'}</div><div class="kpi-label">Reputation score <span class="muted">(${repLabel})</span></div></div>
    <div class="kpi-card"><div class="kpi-num">${bounceRate}%</div><div class="kpi-label">Bounce rate <span class="muted">(${allBounced} bounced)</span></div></div>
    <div class="kpi-card"><div class="kpi-num">${totalSubs.toLocaleString()}</div><div class="kpi-label">Active subscribers</div></div>
    <div class="kpi-card"><div class="kpi-num" style="color:${growthColor}">${newThisWeek} <span style="font-size:18px">${growthTrend}</span></div><div class="kpi-label">New this week</div></div>
  </div>`;

  const chartHtml = growth.some(d => d.new_subs > 0) ? `
    <div class="analytics-chart-card">
      <div class="analytics-chart-head">
        <span>Subscriber growth (last 16 weeks)</span>
        <span class="muted" style="font-size:11px">▐ New subs (bars)   ― Running total (line)</span>
      </div>
      ${growthChart(growth)}
    </div>` : '';

  const tableHtml = rows.length ? `
    <table class="tbl" style="margin-top:14px"><thead><tr>
      <th>Campaign</th><th>Sent</th><th>Opens</th><th>Clicks</th><th>Bounced</th><th>Failed</th>
      <th>Delivery</th><th>A/B</th><th>UTM slug</th><th></th>
    </tr></thead><tbody>
    ${rows.map(({c, s}) => {
      const sent = s.current.sent;
      const pct = sent ? Math.round((sent - s.current.bounced) / sent * 100) : 0;
      const barColor = pct >= 98 ? '#22c55e' : pct >= 95 ? '#84cc16' : pct >= 85 ? '#eab308' : '#ef4444';
      const abCol = (s.current.sentA || s.current.sentB)
        ? `<span style="color:#0369a1">A: ${s.current.sentA||0}</span> / <span style="color:#7c3aed">B: ${s.current.sentB||0}</span>`
        : c.subject_b ? '<span class="muted">no data yet</span>' : '—';
      return `<tr data-cid="${c.id}" style="cursor:pointer" title="Click for recipient breakdown">
        <td><b>${c.subject||'(untitled)'}</b>${c.subject_b ? ' <span class="badge ab-badge">A/B</span>' : ''}<br><span class="muted" style="font-size:11px">${c.last_sent_at ? 'Sent '+c.last_sent_at.slice(0,10) : ''}</span></td>
        <td>${sent.toLocaleString()} / ${s.audienceTotal.toLocaleString()}</td>
        <td style="color:#7c3aed;font-weight:600">${(openCounts[c.id]?.opens||0).toLocaleString()}</td>
        <td style="color:#0369a1;font-weight:600">${(openCounts[c.id]?.clicks||0).toLocaleString()}</td>
        <td>${s.current.bounced}</td><td>${s.current.failed}</td>
        <td><div style="display:flex;align-items:center;gap:6px"><div style="flex:1;background:#f0f0f2;border-radius:3px;height:6px;min-width:60px"><div style="background:${barColor};width:${pct}%;height:100%;border-radius:3px"></div></div><span style="font-size:12px;font-weight:600;color:${barColor}">${pct}%</span></div></td>
        <td>${abCol}</td>
        <td style="font-family:monospace;font-size:11px">${c.utm_campaign||('campaign-'+c.id)}</td>
        <td><button class="ghost-btn resend-btn" data-cid="${c.id}" data-sub="${c.subject||'(untitled)'}" style="font-size:11px;white-space:nowrap;padding:2px 8px" title="Send again only to contacts who did not open this campaign">↩ Non-openers</button></td>
      </tr>`;
    }).join('')}
    </tbody></table>` : '<div class="empty" style="margin-top:30px">No sends yet. Send a campaign to see analytics here.</div>';

  const historyHtml = sendHistory.length ? `
    <div class="analytics-chart-card" style="margin-top:18px">
      <div class="analytics-chart-head"><span>Send history (last 100 sends)</span></div>
      <table class="tbl"><thead><tr>
        <th>Campaign</th><th>Started</th><th>Status</th><th>Sent</th><th>Opens</th><th>Clicks</th><th>Bounced</th>
      </tr></thead><tbody>
      ${sendHistory.map(s => {
        const openPct = s.sent ? Math.round(s.unique_opens/s.sent*100) : 0;
        const clickPct = s.sent ? Math.round(s.unique_clicks/s.sent*100) : 0;
        const statusColor = s.status==='done' ? '#22c55e' : s.status==='error' ? '#ef4444' : s.status==='paused' ? '#d97706' : '#1d4ed8';
        return '<tr>' +
          '<td><b>' + (s.subject||'(untitled)').slice(0,50) + '</b></td>' +
          '<td class="muted" style="font-size:12px">' + (s.started_at||'').slice(0,10) + '</td>' +
          '<td><span style="background:' + statusColor + '20;color:' + statusColor + ';border:1px solid ' + statusColor + '40;border-radius:3px;padding:1px 6px;font-size:11px;font-weight:600">' + s.status + '</span></td>' +
          '<td>' + (s.sent||0).toLocaleString() + '</td>' +
          '<td style="color:#7c3aed">' + (s.unique_opens||0) + (openPct ? ' <span class=\"muted\" style=\"font-size:11px\">('+openPct+'%)</span>' : '') + '</td>' +
          '<td style="color:#0369a1">' + (s.unique_clicks||0) + (clickPct ? ' <span class=\"muted\" style=\"font-size:11px\">('+clickPct+'%)</span>' : '') + '</td>' +
          '<td>' + (s.bounced||0) + '</td>' +
          '</tr>';
      }).join('')}
      </tbody></table>
    </div>` : '';

  const body = document.createElement('div');

  const REASON_LABELS = { 'too-many': 'Too many emails', 'not-relevant': 'Not relevant', 'never-signed-up': "Didn't sign up", 'other': 'Other', 'unsubscribe': 'Unsubscribed', 'manual': 'Manual / import', 'imported': 'Imported', 'import': 'Bulk import' };
  const reasonsHtml = unsubReasons && unsubReasons.length ? (() => {
    const total = unsubReasons.reduce((s, r) => s + r.n, 0);
    const maxN = Math.max(...unsubReasons.map(r => r.n));
    const bars = unsubReasons.map(r => {
      const pct = maxN ? Math.round(r.n / maxN * 100) : 0;
      const label = REASON_LABELS[r.reason] || r.reason;
      return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <div style="min-width:130px;font-size:13px;color:#374151;text-align:right">${label}</div>
        <div style="flex:1;background:#f3f4f6;border-radius:4px;height:18px;overflow:hidden">
          <div style="background:#7c3aed;height:100%;width:${pct}%;border-radius:4px;transition:width .3s"></div>
        </div>
        <div style="min-width:40px;font-size:12px;color:#6b7280">${r.n} <span style="color:#9ca3af">(${total ? Math.round(r.n/total*100) : 0}%)</span></div>
      </div>`;
    }).join('');
    return `<div class="analytics-chart-card" style="margin-top:18px">
      <div class="analytics-chart-head"><span>Unsubscribe reasons (${total} total)</span></div>
      <div style="padding:8px 0">${bars}</div>
    </div>`;
  })() : '';

  const domainHtml = domainStats && domainStats.length ? (() => {
    const maxSent = domainStats[0].sent || 1;
    const domainRows = domainStats.map(r => {
      const bounceRate = r.sent ? Math.round(r.bounced / r.sent * 100) : 0;
      const openRate = r.sent ? Math.round(r.opens / r.sent * 100) : 0;
      const barColor = bounceRate >= 10 ? '#ef4444' : bounceRate >= 5 ? '#f97316' : '#22c55e';
      const pct = Math.round(r.sent / maxSent * 100);
      return '<tr>' +
        '<td style="font-family:monospace;font-size:12px">' + r.domain + '</td>' +
        '<td style="text-align:right">' + r.sent + '</td>' +
        '<td style="text-align:right;color:#7c3aed">' + openRate + '%</td>' +
        '<td style="text-align:right;color:' + barColor + '">' + bounceRate + '% (' + r.bounced + ')</td>' +
        '<td style="width:80px"><div style="height:6px;background:#e6e6e9;border-radius:3px"><div style="width:' + pct + '%;height:100%;background:#3b82f6;border-radius:3px"></div></div></td>' +
        '</tr>';
    }).join('');
    return '<div class="analytics-chart-card" style="margin-top:18px">' +
      '<div class="analytics-chart-head"><span>&#127760; Delivery by email domain (top 30)</span></div>' +
      '<table class="tbl"><thead><tr><th>Domain</th><th style="text-align:right">Sent</th><th style="text-align:right">Open rate</th><th style="text-align:right">Bounce rate</th><th>Volume</th></tr></thead>' +
      '<tbody>' + domainRows + '</tbody></table></div>';
  })() : '';

  body.className = 'view-body';
  body.innerHTML = kpis + chartHtml + tableHtml + historyHtml + reasonsHtml + domainHtml + `<p class="muted" style="margin-top:16px;font-size:12px">Open &amp; click rates: view GA4 → Reports → Acquisition → filter by <b>utm_campaign</b> above (source: newsletter, medium: email). Tip: use <code>{{first_name|there}}</code> syntax for fallback values when a field is empty.</p>`;

  el.innerHTML = '<div class="view-head"><div class="view-title">Analytics</div><div style="display:flex;gap:8px"><button class="ghost-btn" id="analytics-export-btn" style="font-size:12px">&#11015; Export CSV</button></div></div>';
  el.appendChild(body);

  body.querySelectorAll('tr[data-cid]').forEach(row => {
    row.onmouseenter = () => row.style.background = 'var(--hover)';
    row.onmouseleave = () => row.style.background = '';
    row.onclick = () => openCampaignDetail(row.dataset.cid);
  });
  body.querySelectorAll('.resend-btn').forEach(btn => btn.onclick = async e => {
    e.stopPropagation();
    const campaignId = Number(btn.dataset.cid);
    const subject = btn.dataset.sub;
    btn.disabled = true; btn.textContent = 'Loading…';
    try {
      const nonOpeners = await window.api.analyticsNonOpeners(campaignId);
      if (!nonOpeners.length) { window.toast('No non-openers found (everyone opened, or tracking is not available for this campaign)', 'info', 5000); btn.disabled=false; btn.textContent='↩ Non-openers'; return; }
      if (!confirm(`Resend "${subject}" to ${nonOpeners.length} contact${nonOpeners.length===1?'':'s'} who did not open the previous send?\n\nNote: open tracking requires emails to be opened on the same machine.`)) { btn.disabled=false; btn.textContent='↩ Non-openers'; return; }
      await window.api.sendStartToContacts(campaignId, nonOpeners.map(c => c.id));
      window.toast(`Resend started for ${nonOpeners.length} non-openers`, 'success');
    } catch(err) { window.toast('Error: ' + err.message, 'error'); }
    btn.disabled=false; btn.textContent='↩ Non-openers';
  });
  el.querySelector('#analytics-export-btn')?.addEventListener('click', () => {
    const headers = ['Campaign', 'Subject B', 'Sent', 'Opens', 'Clicks', 'Bounced', 'Failed', 'Delivery %', 'Last sent', 'UTM'];
    const dataRows = rows.map(({c, s}) => {
      const sent = s.current.sent;
      const pct = sent ? Math.round((sent - s.current.bounced) / sent * 100) : 0;
      return [c.subject||'', c.subject_b||'', sent, openCounts[c.id]?.opens||0, openCounts[c.id]?.clicks||0, s.current.bounced, s.current.failed, pct, c.last_sent_at||'', c.utm_campaign||('campaign-'+c.id)];
    });
    const csv = [headers, ...dataRows].map(r => r.map(v => '"' + String(v).replace(/"/g,'""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type:'text/csv' });
    const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download:'raven-analytics.csv' });
    a.click(); URL.revokeObjectURL(a.href);
  });
}

async function openCampaignDetail(campaignId) {
  const dlg = document.createElement('div'); dlg.className = 'modal';
  dlg.innerHTML = '<div class="modal-card" style="max-width:720px;width:95%"><div class="muted">Loading…</div></div>';
  document.body.appendChild(dlg);
  const data = await window.api.analyticsCampaignDetail(Number(campaignId));
  if (!data) { dlg.remove(); return; }
  const { campaign, totals, recipients } = data;
  const deliveryPct = totals.sent ? Math.round((totals.sent - (totals.bounced||0)) / totals.sent * 100) : 0;
  const statusBadge = s => {
    const col = s === 'sent' ? '#22c55e' : s === 'failed' ? '#ef4444' : s === 'bounced' ? '#f97316' : '#6b7280';
    return `<span style="background:${col}20;color:${col};border:1px solid ${col}40;border-radius:3px;padding:1px 5px;font-size:11px;font-weight:600">${s}</span>`;
  };
  const card = dlg.querySelector('.modal-card');
  card.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px">
      <div><h3 style="margin:0 0 4px">${campaign.subject||'(untitled)'}</h3>
        <span class="muted" style="font-size:12px">${totals.first_sent ? 'Sent '+totals.first_sent.slice(0,10) : 'Not sent yet'}</span></div>
      <div style="display:flex;gap:8px">
        <button class="ghost-btn" id="det-export" style="font-size:12px">&#11015; Export CSV</button>
        <button class="ghost-btn" id="det-close">&#x2715; Close</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:6px">
      <div class="kpi-card"><div class="kpi-num">${(totals.sent||0).toLocaleString()}</div><div class="kpi-label">Sent</div></div>
      <div class="kpi-card"><div class="kpi-num" style="color:#7c3aed">${(totals.unique_opens||0).toLocaleString()}</div><div class="kpi-label">Unique opens <span class="muted">(${totals.sent ? Math.round((totals.unique_opens||0)/totals.sent*100) : 0}%)</span></div></div>
      <div class="kpi-card"><div class="kpi-num" style="color:#0369a1">${(totals.unique_clicks||0).toLocaleString()}</div><div class="kpi-label">Unique clicks <span class="muted">(${totals.sent ? Math.round((totals.unique_clicks||0)/totals.sent*100) : 0}%)</span></div></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px">
      <div class="kpi-card"><div class="kpi-num">${(totals.bounced||0).toLocaleString()}</div><div class="kpi-label">Bounced</div></div>
      <div class="kpi-card"><div class="kpi-num">${(totals.failed||0).toLocaleString()}</div><div class="kpi-label">Failed</div></div>
      <div class="kpi-card"><div class="kpi-num" style="color:${deliveryPct>=98?'#22c55e':deliveryPct>=90?'#eab308':'#ef4444'}">${deliveryPct}%</div><div class="kpi-label">Delivered</div></div>
    </div>
    <div style="max-height:400px;overflow-y:auto">
      <table class="tbl"><thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Opens</th><th>Clicks</th><th>Sent at</th><th>Variant</th></tr></thead>
      <tbody>${recipients.map(r => `<tr>
        <td style="font-family:monospace;font-size:12px">${r.email}</td>
        <td>${r.name||'—'}</td>
        <td>${statusBadge(r.status)}${r.error ? ' <span class="muted" style="font-size:11px" title="${r.error}">⚠</span>' : ''}</td>
        <td style="text-align:center;color:#7c3aed">${r.opens||''}</td>
        <td style="text-align:center;color:#0369a1">${r.clicks||''}</td>
        <td class="muted" style="font-size:11px">${r.sent_at ? r.sent_at.slice(0,16).replace('T',' ') : '—'}</td>
        <td>${r.variant||'—'}</td>
      </tr>`).join('')}</tbody></table>
    </div>
    ${recipients.length >= 1000 ? '<p class="muted" style="font-size:11px;margin-top:6px">Showing first 1,000 recipients.</p>' : ''}`;
  // A/B variant breakdown
  const { abStats } = data;
  if (abStats && abStats.length > 1) {
    const abEl = document.createElement('div');
    abEl.style.cssText = 'margin-top:18px;padding-top:14px;border-top:1px solid #e6e6e9';
    const variantA = abStats.find(v => v.variant === 'A') || {};
    const variantB = abStats.find(v => v.variant === 'B') || {};
    const openRateA = variantA.sent ? Math.round((variantA.opens||0)/variantA.sent*100) : 0;
    const openRateB = variantB.sent ? Math.round((variantB.opens||0)/variantB.sent*100) : 0;
    const winner = openRateA > openRateB ? 'A' : openRateB > openRateA ? 'B' : null;
    const winnerColor = '#22c55e';
    abEl.innerHTML = '<h4 style="margin:0 0 10px;font-size:13px;color:#1d1d1f">A/B Test Results (by open rate)</h4>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      ['A', 'B'].map(v => {
        const s = abStats.find(x => x.variant===v) || {};
        const rate = s.sent ? Math.round((s.opens||0)/s.sent*100) : 0;
        const isWinner = winner === v;
        return '<div class="kpi-card" style="border:2px solid ' + (isWinner ? winnerColor : '#e6e6e9') + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
          '<span style="font-size:11px;font-weight:700;color:#1d1d1f">VARIANT ' + v + '</span>' +
          (isWinner ? '<span style="background:#dcfce7;color:#16a34a;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700">WINNER</span>' : '') +
          '</div>' +
          '<div style="font-size:22px;font-weight:700;color:#1d1d1f">' + rate + '%</div>' +
          '<div style="font-size:11px;color:#86868b">open rate</div>' +
          '<div style="font-size:12px;color:#6b7280;margin-top:4px">' + (s.sent||0) + ' sent · ' + (s.opens||0) + ' opens · ' + (s.clicks||0) + ' clicks</div>' +
          '</div>';
      }).join('') +
      '</div>' +
      (winner ? '<p style="margin:8px 0 0;font-size:12px;color:#16a34a;font-weight:500">✓ Variant ' + winner + ' wins with a ' + Math.abs(openRateA - openRateB) + ' point higher open rate.</p><div style="margin-top:10px"><button class="ghost-btn" id="ab-resend-winner" style="font-size:12px">↩ Resend winner (Variant ' + winner + ') to non-openers</button></div>' : (!variantA.opens && !variantB.opens ? '<p style="margin:8px 0 0;font-size:12px;color:#86868b">No open data yet — open tracking embeds a pixel, which fires when emails are opened on the same device.</p>' : '<p style="margin:8px 0 0;font-size:12px;color:#d97706">Tied — no clear winner yet.</p>')) +
      '';
    card.appendChild(abEl);
  }
  const winnerResendBtn = dlg.querySelector('#ab-resend-winner');
  if (winnerResendBtn && winner) {
    const winnerSubject = winner === 'A' ? campaign.subject : (campaign.subject_b || campaign.subject);
    winnerResendBtn.onclick = async () => {
      winnerResendBtn.disabled = true; winnerResendBtn.textContent = 'Loading non-openers…';
      const nonOpeners = await window.api.analyticsNonOpeners(Number(campaignId));
      if (!nonOpeners.length) {
        window.toast('No non-openers found for this campaign', 'info', 5000);
        winnerResendBtn.disabled = false; winnerResendBtn.textContent = '↩ Resend winner to non-openers';
        return;
      }
      const ok = confirm(`Resend "${winnerSubject}" (Variant ${winner}) to ${nonOpeners.length} non-opener${nonOpeners.length===1?'':'s'}?\n\nThis creates a new campaign send with the winning subject.`);
      if (!ok) { winnerResendBtn.disabled = false; winnerResendBtn.textContent = '↩ Resend winner to non-openers'; return; }
      // Duplicate campaign and update subject to winner
      const newId = await window.api.campaignDuplicate(Number(campaignId));
      const allCampaigns = await window.api.campaignsList();
      const duped = allCampaigns.find(c => c.id === newId);
      if (duped) {
        await window.api.campaignSave({ ...duped, subject: winnerSubject, subject_b: null, id: newId });
        await window.api.sendStartToContacts(newId, nonOpeners.map(c => c.id));
        window.toast(`Sending "${winnerSubject}" to ${nonOpeners.length} non-openers`, 'success', 6000);
      }
      dlg.remove();
    };
  }
  // Click link breakdown section
  if (totals.unique_clicks > 0) {
    const clickEl = document.createElement('div');
    clickEl.style.cssText = 'margin-top:18px;padding-top:14px;border-top:1px solid #e6e6e9';
    window.api.analyticsClickBreakdown(Number(campaignId)).then(rows => {
      if (!rows || !rows.length) return;
      const maxTotal = rows[0].total || 1;
      clickEl.innerHTML = '<h4 style="margin:0 0 10px;font-size:13px;color:#1d1d1f">&#128279; Link Click Breakdown</h4>' +
        '<div style="display:flex;flex-direction:column;gap:6px">' +
        rows.map(r => {
          const pct = Math.round(r.total / maxTotal * 100);
          const shortUrl = r.url.length > 60 ? r.url.slice(0, 57) + '...' : r.url;
          return '<div style="font-size:12px">' +
            '<div style="display:flex;justify-content:space-between;margin-bottom:2px">' +
              '<span class="mono" style="color:#0369a1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:80%" title="' + r.url + '">' + shortUrl + '</span>' +
              '<span class="muted">' + r.unique_count + ' unique / ' + r.total + ' total</span>' +
            '</div>' +
            '<div style="height:6px;background:#e6e6e9;border-radius:3px"><div style="width:' + pct + '%;height:100%;background:#0369a1;border-radius:3px"></div></div>' +
          '</div>';
        }).join('') +
        '</div>';
    });
    card.appendChild(clickEl);
  }

  dlg.querySelector('#det-close').onclick = () => dlg.remove();
  dlg.querySelector('#det-export').onclick = () => {
    const hdr = 'email,name,status,opens,clicks,sent_at,variant,error\n';
    const rows = recipients.map(r => [
      '"' + (r.email||'').replace(/"/g,'""') + '"',
      '"' + (r.name||'').replace(/"/g,'""') + '"',
      r.status||'',
      r.opens||0,
      r.clicks||0,
      (r.sent_at||'').slice(0,19),
      r.variant||'A',
      '"' + (r.error||'').replace(/"/g,'""') + '"',
    ].join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([hdr + rows], { type: 'text/csv' }));
    a.download = 'campaign-recipients-' + campaignId + '.csv';
    a.click(); URL.revokeObjectURL(a.href);
  };
  dlg.onclick = e => { if (e.target === dlg) dlg.remove(); };

  // Domain delivery breakdown
  const domainEl = document.createElement('div');
  domainEl.style.cssText = 'margin-top:18px;padding-top:14px;border-top:1px solid #e6e6e9';
  window.api.analyticsDomainBreakdown(Number(campaignId)).then(rows => {
    if (!rows || !rows.length) return;
    const maxSent = rows[0].sent || 1;
    const rowsHtml = rows.map(r => {
      const bounceRate = r.sent ? Math.round(r.bounced / r.sent * 100) : 0;
      const openRate = r.sent ? Math.round(r.opens / r.sent * 100) : 0;
      const barColor = bounceRate >= 10 ? '#ef4444' : bounceRate >= 5 ? '#f97316' : '#22c55e';
      const pct = Math.round(r.sent / maxSent * 100);
      return '<tr>' +
        '<td style="font-family:monospace;font-size:12px">' + r.domain + '</td>' +
        '<td style="text-align:right">' + r.sent + '</td>' +
        '<td style="text-align:right;color:#7c3aed">' + openRate + '%</td>' +
        '<td style="text-align:right;color:' + barColor + '">' + bounceRate + '% (' + r.bounced + ')</td>' +
        '<td style="width:80px"><div style="height:6px;background:#e6e6e9;border-radius:3px"><div style="width:' + pct + '%;height:100%;background:#3b82f6;border-radius:3px"></div></div></td>' +
        '</tr>';
    }).join('');
    domainEl[ih] = '<h4 style="margin:0 0 10px;font-size:13px;color:#1d1d1f">&#127760; Delivery by email domain (top 30)</h4>' +
      '<div style="max-height:220px;overflow-y:auto"><table class="tbl"><thead><tr>' +
      '<th>Domain</th><th style="text-align:right">Sent</th><th style="text-align:right">Open rate</th><th style="text-align:right">Bounce rate</th><th>Volume</th>' +
      '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
    card.appendChild(domainEl);
  });
}
