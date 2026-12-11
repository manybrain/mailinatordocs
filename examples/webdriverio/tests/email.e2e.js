import { expect } from '@wdio/globals';
import { getEmail } from '../mailinator.js';

describe('Mailinator email', () => {
  it('retrieves an email and checks its subject and body', async () => {
    const email = {
      subject: 'Your order confirmation',
      body: 'Thanks for your order. Your order number is 12345.',
    };
    const message = await getEmail(email);
    expect(message.subject).toBe(email.subject);
    expect(message.body).toContain(email.body);
  });
});
