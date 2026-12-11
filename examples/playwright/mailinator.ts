import { setTimeout as delay } from 'node:timers/promises';
import { GetInboxRequest, MailinatorClient, type Request } from 'mailinator-client';

// Keep raw SDK/server error details out of test output.
export async function request<T>(client: MailinatorClient, operation: Request<T>): Promise<T> {
  const response = await client.request(operation).catch(() => {
    throw new Error('Mailinator request failed. Check your credentials and connection.');
  });
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new Error(`Mailinator returned HTTP ${response.statusCode}`);
  }
  if (response.result == null) {
    throw new Error('Mailinator returned an empty response');
  }
  return response.result;
}

export async function waitForMessage(
  client: MailinatorClient,
  domain: string,
  inbox: string,
  messageId: string,
  { timeoutMs = 30_000, pollIntervalMs = 1000 } = {},
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await request(client, new GetInboxRequest(domain, inbox));
    const message = result.msgs?.find((item) => item.id === messageId);
    if (message) return message;
    await delay(Math.max(0, Math.min(pollIntervalMs, deadline - Date.now())));
  }
  throw new Error(`No matching message arrived within ${timeoutMs}ms`);
}
