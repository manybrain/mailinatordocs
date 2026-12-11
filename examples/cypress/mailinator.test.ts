import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MailinatorClient, PostMessageRequest, GetInboxRequest,
  GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { createMailinatorTasks, request, waitForMessage } from './mailinator.ts';

const env = { MAILINATOR_API_TOKEN: 'unused-test-token', MAILINATOR_DOMAIN: 'example.test' };
const email = { subject: 'Your order confirmation', body: 'Order 12345' };
const response = (result: unknown, statusCode = 200) => ({ statusCode, headers: {}, result });

test('waits for the exact message, ignoring unrelated messages', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  let attempts = 0;
  t.mock.method(client, 'request', async () => response({
    msgs: ++attempts === 1 ? [{ id: 'unrelated' }] : [{ id: 'unrelated' }, { id: 'expected' }],
  }));
  const message = await waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
    timeoutMs: 1000, pollIntervalMs: 1,
  });
  assert.equal(message.id, 'expected');
});

test('fails when an empty inbox reaches the polling deadline', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => response({ msgs: [] }));
  await assert.rejects(waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
    timeoutMs: 10, pollIntervalMs: 1,
  }), /No matching message arrived within 10ms/);
});

test('stops on HTTP errors instead of retrying until timeout', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => response(null, 401));
  await assert.rejects(waitForMessage(client, 'example.test', 'test-inbox', 'expected'), /HTTP 401/);
});

test('hides raw SDK error details', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => { throw new Error('do-not-print'); });
  await assert.rejects(request(client, new GetInboxRequest('example.test', 'test-inbox')), (error) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'Mailinator request failed. Check your credentials and connection.');
    assert.equal(error.cause, undefined);
    assert.doesNotMatch(error.stack ?? '', /do-not-print/);
    return true;
  });
});

test('rejects an empty SDK response', async (t) => {
  const client = new MailinatorClient('unused-test-token');
  t.mock.method(client, 'request', async () => response(null));
  await assert.rejects(request(client, new GetInboxRequest('example.test', 'test-inbox')), /empty response/);
});

test('returns only email content after deleting the injected message', async (t) => {
  let deleted = false;
  t.mock.method(MailinatorClient.prototype, 'request', async (operation: unknown) => {
    if (operation instanceof PostMessageRequest) return response({ id: 'expected' });
    if (operation instanceof GetInboxRequest) return response({ msgs: [{ id: 'expected' }] });
    if (operation instanceof GetMessageRequest) return response({
      subject: email.subject, parts: [{ body: email.body }],
    });
    if (operation instanceof DeleteMessageRequest) { deleted = true; return response({ status: 'ok' }); }
    throw new Error('Unexpected request');
  });
  const result = await createMailinatorTasks(env).mailinatorEmail(email);
  assert.equal(deleted, true);
  assert.deepEqual(result, email);
  assert.doesNotMatch(JSON.stringify(result), /unused-test-token/);
});

test('deletes the injected message even if retrieval fails', async (t) => {
  let deleted = false;
  t.mock.method(MailinatorClient.prototype, 'request', async (operation: unknown) => {
    if (operation instanceof PostMessageRequest) return response({ id: 'expected' });
    if (operation instanceof GetInboxRequest) return response({ msgs: [{ id: 'expected' }] });
    if (operation instanceof GetMessageRequest) throw new Error('Upstream failure');
    if (operation instanceof DeleteMessageRequest) { deleted = true; return response({ status: 'ok' }); }
    throw new Error('Unexpected request');
  });
  await assert.rejects(createMailinatorTasks(env).mailinatorEmail(email), /Mailinator request failed/);
  assert.equal(deleted, true);
});

test('rejects missing credentials and public domains before making any API call', async (t) => {
  t.mock.method(MailinatorClient.prototype, 'request', () => assert.fail('Must not call Mailinator'));
  await assert.rejects(createMailinatorTasks({}).mailinatorEmail(email), /Set MAILINATOR_API_TOKEN/);
  await assert.rejects(createMailinatorTasks({ ...env, MAILINATOR_DOMAIN: 'public' }).mailinatorEmail(email), /private domain/);
});
