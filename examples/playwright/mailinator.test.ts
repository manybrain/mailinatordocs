import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { MailinatorClient, GetInboxRequest } from 'mailinator-client';
import { request, waitForMessage } from './mailinator.ts';

test('waits for the exact message, ignoring unrelated messages', async () => {
  const client = new MailinatorClient('unused-test-token');
  let attempts = 0;
  mock.method(client, 'request', async () => ({
    statusCode: 200,
    headers: {},
    result: {
      msgs: ++attempts === 1
        ? [{ id: 'unrelated' }]
        : [{ id: 'unrelated' }, { id: 'expected' }],
    },
  }));

  const message = await waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
    timeoutMs: 1000,
    pollIntervalMs: 1,
  });

  assert.equal(message.id, 'expected');
});

test('fails with a bounded timeout when the inbox stays empty', async () => {
  const client = new MailinatorClient('unused-test-token');
  mock.method(client, 'request', async () => ({ statusCode: 200, headers: {}, result: { msgs: [] } }));

  await assert.rejects(
    waitForMessage(client, 'example.test', 'test-inbox', 'expected', {
      timeoutMs: 10,
      pollIntervalMs: 1,
    }),
    /No matching message arrived within 10ms/,
  );
});

test('stops on an authentication failure instead of retrying until timeout', async () => {
  const client = new MailinatorClient('unused-test-token');
  mock.method(client, 'request', async () => ({ statusCode: 401, headers: {}, result: null }));

  await assert.rejects(
    waitForMessage(client, 'example.test', 'test-inbox', 'expected'),
    /Mailinator returned HTTP 401/,
  );
});

test('does not expose raw SDK error details', async () => {
  const client = new MailinatorClient('unused-test-token');
  mock.method(client, 'request', async () => {
    throw new Error('Sensitive upstream details: do-not-print');
  });

  await assert.rejects(request(client, new GetInboxRequest('example.test', 'test-inbox')), (error) => {
    assert.ok(error instanceof Error);
    assert.equal(error.message, 'Mailinator request failed. Check your credentials and connection.');
    assert.equal(error.cause, undefined);
    assert.doesNotMatch(error.stack ?? '', /do-not-print/);
    return true;
  });
});

test('rejects an empty response instead of using missing message data', async () => {
  const client = new MailinatorClient('unused-test-token');
  mock.method(client, 'request', async () => ({ statusCode: 200, headers: {}, result: null }));

  await assert.rejects(
    request(client, new GetInboxRequest('example.test', 'test-inbox')),
    /Mailinator returned an empty response/,
  );
});
