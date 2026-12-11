import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser } from 'vibium';
import {
  MailinatorClient, PostMessageRequest, GetInboxRequest,
  GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { checkOrderEmail } from '../email.js';

const env = { MAILINATOR_API_TOKEN: 'unused-test-token', MAILINATOR_DOMAIN: 'example.test' };
const response = (result) => ({ statusCode: 200, headers: {}, result });

// Real Vibium/Chrome and local form; only the Mailinator transport is replaced.
for (const scenario of ['success', 'retrieval failure', 'wrong subject', 'browser failure']) {
  test(`browser submission and message cleanup: ${scenario}`, async (t) => {
    const operations = [];
    let confirmInjection;
    const injected = new Promise((resolve) => { confirmInjection = resolve; });
    t.mock.method(MailinatorClient.prototype, 'request', async (operation) => {
      operations.push(operation);
      if (operation instanceof PostMessageRequest) {
        confirmInjection();
        return response({ id: 'expected' });
      }
      if (operation instanceof GetInboxRequest) return response({ msgs: [{ id: 'expected' }] });
      if (operation instanceof GetMessageRequest) {
        if (scenario === 'retrieval failure') throw new Error('do-not-print');
        return response({
          subject: scenario === 'wrong subject' ? 'Wrong subject' : 'Your order confirmation',
          parts: [{ body: 'Thanks for your order. Your order number is 12345.' }],
        });
      }
      if (operation instanceof DeleteMessageRequest) return response({ status: 'ok' });
      assert.fail('Unexpected SDK operation');
    });

    if (scenario === 'browser failure') {
      const start = browser.start.bind(browser);
      t.mock.method(browser, 'start', async (...args) => {
        const bro = await start(...args);
        const page = await bro.page();
        return {
          page: async () => ({
            go: (url) => page.go(url),
            find: (selector) => {
              // click() can finish before the form POST; fail after injection starts.
              if (selector.role === 'heading') return injected.then(() => {
                throw new Error('Simulated browser failure');
              });
              return page.find(selector);
            },
          }),
          stop: () => bro.stop(),
        };
      });
    }

    if (scenario === 'success') await checkOrderEmail(env);
    else await assert.rejects(checkOrderEmail(env), {
      'retrieval failure': /Mailinator request failed/,
      'wrong subject': /Wrong subject/,
      'browser failure': /Simulated browser failure/,
    }[scenario]);

    assert.deepEqual(operations.map((operation) => operation.constructor), [
      PostMessageRequest,
      ...(scenario === 'browser failure' ? [] : [GetInboxRequest, GetMessageRequest]),
      DeleteMessageRequest,
    ]);
    const posted = operations[0];
    const deleted = operations.at(-1);
    assert.match(posted.inbox, /^vibium-[0-9a-f-]{36}$/);
    assert.equal(deleted.domain, env.MAILINATOR_DOMAIN);
    assert.equal(deleted.inbox, posted.inbox);
    assert.equal(deleted.messageId, 'expected');
  });
}

test('rejects missing configuration and public domains before SDK calls or browser launch', async (t) => {
  t.mock.method(MailinatorClient.prototype, 'request', () => assert.fail('Must not call Mailinator'));
  await assert.rejects(checkOrderEmail({}), /Set MAILINATOR_API_TOKEN/);
  for (const domain of ['public', 'PUBLIC', 'mailinator.com', 'MAILINATOR.COM']) {
    await assert.rejects(checkOrderEmail({ ...env, MAILINATOR_DOMAIN: domain }), /private domain/);
  }
});
