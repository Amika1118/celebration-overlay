const test = require('node:test'), assert = require('node:assert');
const { pickScheduled, createPool } = require('../src/overlay.js');
const S = [{ effect: 'leaves', from: '12-01', to: '12-31', priority: 10 }, { effect: 'fireworks', from: '12-31 18:00', to: '01-01 02:00', priority: 20 }, { effect: 'snow', from: '11-15', to: '02-28', priority: 5 }];
const at = iso => pickScheduled(S, new Date(iso), 'Asia/Colombo');
test('schedule: priority, timezone and year wrap', () => {
  assert.equal(at('2026-12-17T12:00:00Z'), 'leaves');
  assert.equal(at('2026-12-31T12:30:00Z'), 'fireworks'); // 18:00 local
  assert.equal(at('2026-12-31T20:00:00Z'), 'fireworks'); // 01:30 on 1 Jan local
  assert.equal(at('2027-01-10T00:00:00Z'), 'snow');
  assert.equal(at('2026-06-10T00:00:00Z'), null);
});
test('pool: capacity and swap-remove', () => {
  const p = createPool(2), a = p.add(), b = p.add();
  p.f.x[b] = 7; assert.equal(p.add(), -1);
  p.remove(a); assert.equal(p.n, 1); assert.equal(p.f.x[0], 7);
});
