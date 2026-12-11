import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { browser } from 'vibium';
import {
  MailinatorClient, MessageToPost, PostMessageRequest,
  GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { request, waitForMessage } from './mailinator.js';
import { startOrderForm } from './demo.js';

export async function checkOrderEmail(env = process.env) {
  const apiToken = env.MAILINATOR_API_TOKEN;
  const domain = env.MAILINATOR_DOMAIN;
  if (!apiToken || !domain) {
    throw new Error('Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.');
  }
  if (['public', 'mailinator.com'].includes(domain.toLowerCase())) {
    throw new Error('Use a Mailinator private domain for this example.');
  }

  const client = new MailinatorClient(apiToken);
  const inbox = `vibium-${randomUUID()}`;
  const email = `${inbox}@${domain}`;
  const subject = 'Your order confirmation';
  const body = 'Thanks for your order. Your order number is 12345.';
  let messageId;
  let bro;

  const demo = await startOrderForm(email, async () => {
    const posted = await request(client, new PostMessageRequest(
      domain, inbox, new MessageToPost(subject, 'orders@example.com', body),
    ));
    // Save the ID before responding, even if browser navigation later fails.
    messageId = posted.id;
    if (!messageId) throw new Error('Injection did not return a message ID');
  });

  try {
    bro = await browser.start({ headless: true });
    const vibe = await bro.page();
    await vibe.go(demo.url);
    await (await vibe.find({ label: 'Email' })).fill(email);
    await (await vibe.find({ role: 'button', text: 'Place order' })).click();
    const confirmation = await vibe.find({ role: 'heading', text: 'Order placed' });
    assert.equal(await confirmation.text(), 'Order placed');
    assert.ok(messageId, 'Injection should return a message ID');

    await waitForMessage(client, domain, inbox, messageId);
    const message = await request(client, new GetMessageRequest(domain, messageId));
    assert.equal(message.subject, subject);
    // This controlled email has only plain text. Real emails may have several MIME parts.
    const receivedBody = message.parts.map((part) => part.body).join('\n');
    assert.ok(receivedBody.includes(body), 'Email should contain the order confirmation');
  } finally {
    // Wait for a pending injection before attempting deletion.
    try {
      await demo.close();
    } finally {
      try {
        if (messageId) await request(client, new DeleteMessageRequest(domain, inbox, messageId));
      } finally {
        if (bro) await bro.stop();
      }
    }
  }
}
