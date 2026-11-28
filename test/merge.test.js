const { test } = require('node:test');
const assert = require('node:assert');
const { renderTemplate, appendUtm } = require('../src/merge');
test('substitutes merge tags', () => assert.strictEqual(renderTemplate('Hi {{first_name}}, {{code}}', { first_name: 'Sam', code: 'X9' }), 'Hi Sam, X9'));
test('missing field -> empty by default', () => assert.strictEqual(renderTemplate('Hi {{first_name}}!', {}), 'Hi !'));
test('missing field uses fallback map', () => assert.strictEqual(renderTemplate('Hi {{first_name}}!', {}, { first_name: 'there' }), 'Hi there!'));
test('appends utm to http(s) hrefs', () => {
  const out = appendUtm('<a href="https://x.com/p?a=1">x</a><a href="http://y.com">y</a>', { source: 'newsletter', medium: 'email', campaign: 'june' });
  assert.ok(out.includes('https://x.com/p?a=1&utm_source=newsletter&utm_medium=email&utm_campaign=june'));
  assert.ok(out.includes('http://y.com?utm_source=newsletter&utm_medium=email&utm_campaign=june'));
});
test('skips mailto/anchor', () => { const html='<a href="mailto:a@b.com">m</a><a href="#top">t</a>'; assert.strictEqual(appendUtm(html, { source:'s', medium:'email', campaign:'c' }), html); });
test('inline fallback syntax {{field|default}}', () => {
  assert.strictEqual(renderTemplate('Hi {{first_name|there}}!', {}), 'Hi there!');
  assert.strictEqual(renderTemplate('Hi {{first_name|there}}!', { first_name: 'Sam' }), 'Hi Sam!');
  assert.strictEqual(renderTemplate('Hi {{first_name|}}!', {}), 'Hi !');
});
