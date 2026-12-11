import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { expect } from '@wdio/globals';
import {
  MailinatorClient, PostMessageRequest, GetInboxRequest, GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { getEmail } from '../mailinator.js';

const env = { MAILINATOR_API_TOKEN: 'unused-test-token', MAILINATOR_DOMAIN: 'example.test' };
const email = {
  subject: 'Your order confirmation',
  body: 'Thanks for your order. Your order number is 12345.',
};
const response = (result) => ({ statusCode: 200, headers: {}, result });

describe('Mailinator SDK in the WebdriverIO runner (offline)', () => {
  afterEach(() => mock.restoreAll());
  for (const scenario of ['success', 'retrieval failure', 'assertion failure']) {
    it(`cleans up after ${scenario}`, async () => {
      const operations = [];
      mock.method(MailinatorClient.prototype, 'request', async (operation) => {
        operations.push(operation);
        if (operation instanceof PostMessageRequest) return response({ id: 'expected' });
        if (operation instanceof GetInboxRequest) return response({ msgs: [{ id: 'expected' }] });
        if (operation instanceof GetMessageRequest) {
          if (scenario === 'retrieval failure') throw new Error('do-not-print');
          return response({
            subject: scenario === 'assertion failure' ? 'Wrong subject' : email.subject,
            parts: [{ body: email.body }],
          });
        }
        if (operation instanceof DeleteMessageRequest) return response({ status: 'ok' });
        assert.fail('Unexpected SDK operation');
      });
      const check = async () => {
        const message = await getEmail(email, env);
        expect(message.subject).toBe(email.subject);
        expect(message.body).toContain(email.body);
      };
      if (scenario === 'success') await check();
      else await assert.rejects(check(), scenario === 'retrieval failure'
        ? /Mailinator request failed/ : /Wrong subject/);
      assert.deepEqual(operations.map((operation) => operation.constructor), [
        PostMessageRequest, GetInboxRequest, GetMessageRequest, DeleteMessageRequest,
      ]);
      assert.equal(operations.at(-1).inbox, operations[0].inbox);
      assert.equal(operations.at(-1).messageId, 'expected');
    });
  }
});
