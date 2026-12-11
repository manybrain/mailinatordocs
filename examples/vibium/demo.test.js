import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startOrderForm } from './demo.js';

test('only the expected recipient triggers the Node order callback', async (t) => {
  let orders = 0;
  const demo = await startOrderForm('unique@example.test', async () => { orders++; });
  t.after(() => demo.close());
  const post = (email) => fetch(`${demo.url}/order`, {
    method: 'POST', body: new URLSearchParams({ email }),
  });
  const invalid = await post('other@example.test');
  assert.equal(invalid.status, 400);
  await invalid.text();
  assert.equal(orders, 0);
  const valid = await post('unique@example.test');
  assert.equal(valid.status, 200);
  assert.match(await valid.text(), /Order placed/);
  assert.equal(orders, 1);
});

test('keeps callback error details out of browser responses', async (t) => {
  const demo = await startOrderForm('unique@example.test', async () => {
    throw new Error('do-not-print');
  });
  t.after(() => demo.close());
  const result = await fetch(`${demo.url}/order`, {
    method: 'POST', body: new URLSearchParams({ email: 'unique@example.test' }),
  });
  assert.equal(result.status, 500);
  assert.equal(await result.text(), 'Could not place the test order');
});
