import { setTimeout as delay } from 'node:timers/promises';
import { GetInboxRequest, MailinatorClient, type Request } from 'mailinator-client';
import {
  MessageToPost, PostMessageRequest, GetMessageRequest, DeleteMessageRequest,
} from 'mailinator-client';
import { randomUUID } from 'node:crypto';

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

export function createMailinatorTasks(env: NodeJS.ProcessEnv = process.env) {
  return {
    async mailinatorEmail({ subject, body }: { subject: string; body: string }) {
      const apiToken = env.MAILINATOR_API_TOKEN;
      const domain = env.MAILINATOR_DOMAIN;
      if (!apiToken || !domain) {
        throw new Error('Set MAILINATOR_API_TOKEN and MAILINATOR_DOMAIN before running this test.');
      }
      if (['public', 'mailinator.com'].includes(domain.toLowerCase())) {
        throw new Error('Use a Mailinator private domain for this example.');
      }

      const client = new MailinatorClient(apiToken);
      const inbox = `cypress-${randomUUID()}`;
      const posted = await request(client, new PostMessageRequest(
        domain, inbox, new MessageToPost(subject, 'orders@example.com', body),
      ));
      if (!posted.id) throw new Error('Injection did not return a message ID');

      try {
        await waitForMessage(client, domain, inbox, posted.id);
        const message = await request(client, new GetMessageRequest(domain, posted.id));
        return {
          subject: message.subject,
          // This example injects only plain text, not a multipart email.
          body: message.parts.map((part) => part.body).join('\n'),
        };
      } finally {
        // Clean up before returning to the browser, even when retrieval fails.
        await request(client, new DeleteMessageRequest(domain, inbox, posted.id));
      }
    },
  };
}
