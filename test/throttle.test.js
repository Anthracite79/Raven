const { test } = require('node:test'); const assert = require('node:assert');
const { delayForRate } = require('../src/throttle');
test('per-hour rate -> ms delay', () => { assert.strictEqual(delayForRate(3600), 1000); assert.strictEqual(delayForRate(1800), 2000); assert.strictEqual(delayForRate(0), 0); });
