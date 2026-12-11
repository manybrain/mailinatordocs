import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MailinatorClient, GetInboxRequest } from 'mailinator-client';
import { request, waitForMessage } from './mailinator.js';

test('waits for the exact message, ignoring unrelated messages', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  let attempts = 0;
  t.mock.method(client, 'request', async () => ({
    statusCode: 200, headers: {},
    result: { msgs: ++attempts === 1 ? [{ id: 'unrelated' }] : [{ id: 'expected' }] },
  }));
  const message = await waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
    timeoutMs: 1000, pollIntervalMs: 1,
  });
  assert.equal(message.id, 'expected');
  assert.equal(attempts, 2);
});

test('fails when an empty inbox reaches the polling deadline', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => ({ statusCode: 200, result: { msgs: [] } }));
  await assert.rejects(waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
    timeoutMs: 10, pollIntervalMs: 1,
  }), /No matching message arrived within 10ms/);
});

test('stops polling on an authentication failure', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => ({ statusCode: 401, result: null }));
  await assert.rejects(waitForMessage(client, 'example.test', 'test-inbox', 'expected'), /HTTP 401/);
  assert.equal(client.request.mock.callCount(), 1);
});

test('does not expose raw SDK error details', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => { throw new Error('do-not-print'); });
  await assert.rejects(request(client, new GetInboxRequest('example.test', 'test-inbox')), (error) => {
    assert.equal(error.message, 'Mailinator request failed. Check your credentials and connection.');
    assert.equal(error.cause, undefined);
    assert.doesNotMatch(error.stack, /do-not-print/);
    return true;
  });
});

test('rejects an empty SDK response', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => ({ statusCode: 200, result: null }));
  await assert.rejects(request(client, new GetInboxRequest('example.test', 'test-inbox')), /empty response/);
});
