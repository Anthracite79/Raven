// Pre-send checks. Everything here is read-only and cheap enough to run on the Send
// screen automatically. Network link-checking is deliberately NOT included — that
// stays a separate, explicit action so opening the Send screen never hits the wire.
//
// Severity: 'fail' = will visibly break for a real reader, 'warn' = worth a look,
// 'pass' = checked and fine.
const db = require('./db');

const BUILT_IN = new Set(['first_name', 'surname', 'email', 'unsubscribe_url', 'preheader']);

// Which merge tags does this campaign actually use, and does each have a fallback?
function usedTags(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(/\{\{\s*([\w.]+?)(\|(.*?))?\s*\}\}/g)) {
    const key = m[1];
    if (key.startsWith('#') || key.startsWith('/')) continue;
    const hasFallback = m[2] != null && String(m[3]).trim() !== '';
    // If a tag appears twice, one bare use is enough to be risky
    out.set(key, (out.get(key) ?? true) && hasFallback);
  }
  return out;
}

// How many of the contacts about to be emailed have this field empty?
function missingCount(audienceId, key, tagIds) {
  const tagClause = tagIds && tagIds.length
    ? `AND id IN (SELECT contact_id FROM contact_tags WHERE tag_id IN (${tagIds.map(() => '?').join(',')}))`
    : '';
  const expr = key === 'email' ? 'email'
    : key === 'first_name' || key === 'surname' || !BUILT_IN.has(key)
      ? `json_extract(fields_json, '$.${key.replace(/[^\w]/g, '')}')`
      : null;
  if (!expr) return 0;
  const row = db.get(
    `SELECT COUNT(*) n FROM contacts
      WHERE audience_id=? AND status='subscribed' AND (${expr} IS NULL OR TRIM(${expr})='') ${tagClause}`,
    audienceId, ...(tagIds || []));
  return row ? row.n : 0;
}

function run(campaignId, tagIds = []) {
  const c = db.get('SELECT * FROM campaigns WHERE id=?', campaignId);
  if (!c) return { issues: [{ id: 'missing', severity: 'fail', title: 'Campaign not found', detail: '' }] };
  const html = c.html || '';
  const issues = [];
  const add = (id, severity, title, detail = '') => issues.push({ id, severity, title, detail });

  const totalRow = db.get(
    `SELECT COUNT(*) n FROM contacts WHERE audience_id=? AND status='subscribed'`, c.audience_id);
  const total = totalRow ? totalRow.n : 0;

  // ── Subject & preheader ────────────────────────────────────────────────────
  const subject = (c.subject || '').trim();
  if (!subject) add('subject', 'fail', 'No subject line', 'The email will arrive with an empty subject.');
  else if (subject.length > 80) add('subject', 'warn', `Subject is ${subject.length} characters`, 'Most inboxes cut off around 60–70.');
  else add('subject', 'pass', 'Subject line looks fine');

  if (!(c.preheader || '').trim())
    add('preheader', 'warn', 'No preview text', 'Inboxes will show the first line of the email instead.');
  else add('preheader', 'pass', 'Preview text set');

  // ── Merge tags ─────────────────────────────────────────────────────────────
  const tags = usedTags(subject + ' ' + html);
  let tagProblem = false;
  for (const [key, hasFallback] of tags) {
    if (key === 'unsubscribe_url' || key === 'email') continue;
    const missing = missingCount(c.audience_id, key, tagIds);
    if (missing > 0 && !hasFallback) {
      tagProblem = true;
      add(`tag-${key}`, 'fail', `${missing} contact${missing === 1 ? '' : 's'} have no "${key}"`,
        `{{${key}}} will render as nothing — e.g. "Hi ,". Use {{${key}|there}} to set a fallback.`);
    } else if (missing > 0) {
      add(`tag-${key}`, 'pass', `{{${key}}} has a fallback for the ${missing} contact${missing === 1 ? '' : 's'} missing it`);
    }
  }
  if (tags.size && !tagProblem) add('tags-ok', 'pass', `Merge tags check out (${[...tags.keys()].join(', ')})`);

  // ── Images ─────────────────────────────────────────────────────────────────
  const dataUris = (html.match(/<img[^>]+src="data:/gi) || []).length;
  if (dataUris) add('data-uri', 'fail', `${dataUris} image${dataUris === 1 ? '' : 's'} embedded as base64`,
    'Gmail and Outlook block these — upload them so they have a real URL.');

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const noAlt = imgs.filter(t => !/\balt\s*=\s*"[^"]+"/i.test(t)).length;
  if (noAlt) add('alt', 'warn', `${noAlt} image${noAlt === 1 ? '' : 's'} with no alt text`,
    'Readers with images turned off — and screen readers — will see nothing there.');
  if (imgs.length && !dataUris && !noAlt) add('img-ok', 'pass', `${imgs.length} image${imgs.length === 1 ? '' : 's'}, all hosted with alt text`);

  // ── Links ──────────────────────────────────────────────────────────────────
  const hrefs = [...html.matchAll(/href="([^"]*)"/gi)].map(m => m[1]);
  const placeholders = hrefs.filter(h => !h || h === '#' || /^https?:\/\/$/i.test(h.trim()));
  if (placeholders.length) add('links', 'fail', `${placeholders.length} link${placeholders.length === 1 ? '' : 's'} go nowhere`,
    'A button or link still has a placeholder URL.');
  else if (hrefs.length) add('links-ok', 'pass', `${hrefs.length} link${hrefs.length === 1 ? '' : 's'}, none empty`);

  // ── Size ───────────────────────────────────────────────────────────────────
  const kb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  if (kb > 100) add('size', 'warn', `Email is ${kb}kb`, 'Gmail clips messages over ~102kb and hides the rest behind "View entire message".');
  else if (kb) add('size-ok', 'pass', `Email size ${kb}kb`);

  // ── Links recipients can actually open ─────────────────────────────────────
  const localLinks = [...html.matchAll(/(?:href|src)="(https?:\/\/(?:localhost|127\.0\.0\.1)[^"]*)"/gi)];
  if (localLinks.length) add('localhost', 'fail',
    `${localLinks.length} link${localLinks.length === 1 ? '' : 's'} point to localhost`,
    'Those only work on this Mac — recipients get a dead link. Remove them from the design.');

  const st = key => (db.get('SELECT value FROM settings WHERE key=?', key) || {}).value || '';
  const trackBase = st('tracking_base_url').trim();
  const trackingOn = st('track_opens') !== 'false';
  const trackPublic = /^https?:\/\//i.test(trackBase) && !/localhost|127\.0\.0\.1/i.test(trackBase);
  if (!trackingOn)
    add('tracking-off', 'pass', 'Tracking off — links go straight to your site');
  else if (!trackPublic)
    add('tracking', 'warn', 'Tracking is on but has nowhere to point',
      'No public tracking URL is set, so links are sent unchanged (which is correct) and no stats are recorded. Either set a URL in Settings → Sending, or switch tracking off to silence this.');
  else add('tracking-ok', 'pass', `Tracking through ${trackBase}`);

  if (st('include_unsubscribe_footer') === 'false')
    add('footer', 'warn', 'No unsubscribe link in the email body',
      'Mail apps still show their own Unsubscribe button from the List-Unsubscribe header, so people can get out — but there is no visible link in the email itself.');
  else if (!st('footer_address'))
    add('address', 'warn', 'No postal address in the footer',
      'CAN-SPAM requires a physical mailing address on bulk email.');

  if (!st('unsubscribe_url') && !trackPublic)
    add('unsub', 'warn', 'Unsubscribe falls back to a reply-to-unsubscribe link',
      'It works, but Gmail and Yahoo prefer a one-click https link for bulk senders. Set an unsubscribe URL in Settings.');
  else add('unsub-ok', 'pass', 'One-click unsubscribe link configured');

  // ── Spam signals ───────────────────────────────────────────────────────────
  const spam = [];
  if (/!{2,}/.test(subject)) spam.push('multiple exclamation marks');
  if (subject && subject === subject.toUpperCase() && subject.length > 4) spam.push('ALL CAPS');
  if (/\$\$|\bfree\b|\bguaranteed\b|\b100%\b|\bwinner\b|\bact now\b|\blimited time\b|\bcash\b|\burgent\b|\bprize\b|\bcongratulations\b|\bbuy now\b|\bspecial offer\b/i.test(subject))
    spam.push('spam-flagged wording');
  if (spam.length) add('spam', 'warn', `Subject may trip spam filters (${spam.join(', ')})`,
    'Not fatal, but it nudges you towards the Promotions tab.');
  else if (subject) add('spam-ok', 'pass', 'Subject reads clean to spam filters');

  const linkCount = (html.match(/<a\s/gi) || []).length;
  if (linkCount > 12) add('link-density', 'warn', `${linkCount} links in the email`,
    'A high link-to-text ratio can hurt deliverability.');
  if (html && html.replace(/<[^>]+>/g, '').trim().length < 200)
    add('short', 'warn', 'Very little text in the email', 'Short, link-heavy emails look more like spam.');

  // ── Sender ─────────────────────────────────────────────────────────────────
  const acct = db.get('SELECT * FROM accounts WHERE id=?', c.account_id);
  if (!acct) add('account', 'fail', 'No sending account chosen', 'Pick one in Campaign settings.');
  else if (!acct.reply_to && !acct.from_email) add('account', 'warn', 'Sending account has no from address');
  else add('account-ok', 'pass', `Sending as ${acct.from_name || acct.name} <${acct.from_email}>`);

  if (!total) add('recipients', 'fail', 'No subscribed contacts in this audience');

  const counts = issues.reduce((a, i) => (a[i.severity] = (a[i.severity] || 0) + 1, a), {});
  return { issues, counts, total };
}

module.exports = { run, usedTags };
