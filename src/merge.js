// Merge template engine.
// Supports:
//   {{field}}             — replaced with field value
//   {{field|fallback}}    — replaced with field value or fallback if empty
//   {{#if tag:tagname}}...{{/if}}   — block shown only if contact has the tag
//   {{#if field}}...{{/if}}         — block shown only if field is non-empty
//   {{#unless tag:tagname}}...{{/unless}} — inverse of #if
// Tags are passed as an array of tag name strings via the `tags` option.
function renderTemplate(html, fields, fallbacks = {}, opts = {}) {
  const tagNames = (opts.tags || []).map(t => String(t).toLowerCase());

  function evalCond(key) {
    if (key.startsWith('tag:')) {
      return tagNames.includes(key.slice(4).toLowerCase());
    }
    const val = fields[key];
    return val != null && val !== '' && val !== '0' && val !== 'false';
  }

  // Process {{#if ...}}...{{/if}} and {{#unless ...}}...{{/unless}}
  let out = String(html).replace(/\{\{#(if|unless)\s+([\w:]+)\s*\}\}([\s\S]*?)\{\{\/(if|unless)\}\}/gi, (_m, tag, key, body) => {
    const passes = evalCond(key);
    const show = tag.toLowerCase() === 'if' ? passes : !passes;
    return show ? body : '';
  });

  // Process {{field}} and {{field|fallback}}
  out = out.replace(/\{\{\s*([\w.]+?)(?:\|(.*?))?\s*\}\}/g, (_m, key, inline) => {
    if (fields[key] != null && fields[key] !== '') return String(fields[key]);
    if (inline != null) return inline;
    if (fallbacks[key] != null) return String(fallbacks[key]);
    return '';
  });

  return out;
}

function appendUtm(html, { source, medium, campaign }) {
  const params = `utm_source=${encodeURIComponent(source)}&utm_medium=${encodeURIComponent(medium)}&utm_campaign=${encodeURIComponent(campaign)}`;
  return String(html).replace(/href="(https?:\/\/[^"]+)"/g, (_m, url) => {
    if (url.includes('utm_')) return `href="${url}"`;
    return `href="${url}${url.includes('?') ? '&' : '?'}${params}"`;
  });
}

module.exports = { renderTemplate, appendUtm };
