import { test } from 'node:test';
import { checkOrderEmail } from '../email.js';

test('submits an order and checks its confirmation email', async () => {
  await checkOrderEmail();
});
