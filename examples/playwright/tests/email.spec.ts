import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import {
  MailinatorClient,
  MessageToPost,
  PostMessageRequest,
  GetMessageRequest,
  DeleteMessageRequest,
} from 'mailinator-client';
import { request, waitForMessage } from '../mailinator.ts';

test('retrieves an email and checks its subject and body', async () => {
  const apiToken = process.env.MAILINATOR_API_TOKEN;
  const domain = process.env.MAILINATOR_DOMAIN;
  if (!apiToken || !domain) {
    throw new Error('Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.');
  }
  if (domain === 'public' || domain.toLowerCase() === 'mailinator.com') {
    throw new Error('Use a Mailinator private domain for this example.');
  }

  const client = new MailinatorClient(apiToken);
  const inbox = `playwright-${randomUUID()}`;
  const subject = 'Your order confirmation';
  const body = 'Thanks for your order. Your order number is 12345.';

  // Injection makes this example runnable without an application or SMTP service.
  const posted = await request(client, new PostMessageRequest(
    domain,
    inbox,
    new MessageToPost(subject, 'orders@example.com', body),
  ));
  expect(posted.id, 'Injection should return a message ID').toBeTruthy();

  try {
    await waitForMessage(client, domain, inbox, posted.id);
    const message = await request(client, new GetMessageRequest(domain, posted.id));

    expect(message.subject).toBe(subject);
    // This example injects only plain text. Real emails may have several MIME parts.
    const receivedBody = message.parts.map((part) => part.body).join('\n');
    expect(receivedBody).toContain(body);
  } finally {
    // Delete only the message created by this test.
    await request(client, new DeleteMessageRequest(domain, inbox, posted.id));
  }
});
