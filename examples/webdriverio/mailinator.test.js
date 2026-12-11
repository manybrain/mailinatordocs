import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MailinatorClient, GetInboxRequest, PostMessageRequest, GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { getEmail, request, waitForMessage } from './mailinator.js';

const env = { MAILINATOR_API_TOKEN: 'unused-test-token', MAILINATOR_DOMAIN: 'example.test' };
const email = { subject: 'Your order confirmation', body: 'Order 12345' };
const response = (result) => ({ statusCode: 200, headers: {}, result });

for (const failure of [false, true]) {
  test(`deletes only the injected message after ${failure ? 'failed' : 'successful'} retrieval`, async (t) => {
    const operations = [];
    t.mock.method(MailinatorClient.prototype, 'request', async (operation) => {
      operations.push(operation);
      if (operation instanceof PostMessageRequest) return response({ id: 'expected' });
      if (operation instanceof GetInboxRequest) return response({ msgs: [{ id: 'expected' }] });
      if (operation instanceof GetMessageRequest) {
        if (failure) throw new Error('do-not-print');
        return response({ subject: email.subject, parts: [{ body: email.body }] });
      }
      if (operation instanceof DeleteMessageRequest) return response({ status: 'ok' });
      assert.fail('Unexpected SDK operation');
    });
    if (failure) await assert.rejects(getEmail(email, env), /Mailinator request failed/);
    else assert.deepEqual(await getEmail(email, env), email);
    assert.deepEqual(operations.map((operation) => operation.constructor), [
      PostMessageRequest, GetInboxRequest, GetMessageRequest, DeleteMessageRequest,
    ]);
    assert.match(operations[0].inbox, /^webdriverio-[0-9a-f-]{36}$/);
    assert.equal(operations.at(-1).inbox, operations[0].inbox);
    assert.equal(operations.at(-1).domain, env.MAILINATOR_DOMAIN);
    assert.equal(operations.at(-1).messageId, 'expected');
  });
}

test('rejects missing credentials and public domains before API calls', async (t) => {
  t.mock.method(MailinatorClient.prototype, 'request', () => assert.fail('Must not call Mailinator'));
  await assert.rejects(getEmail(email, {}), /Set MAILINATOR_API_TOKEN/);
  for (const domain of ['public', 'PUBLIC', 'mailinator.com', 'MAILINATOR.COM']) {
    await assert.rejects(getEmail(email, { ...env, MAILINATOR_DOMAIN: domain }), /private domain/);
  }
});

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
