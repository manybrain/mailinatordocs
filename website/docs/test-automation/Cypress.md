---
id: cypress
title: Cypress
---

# Cypress

Use the Mailinator JavaScript/TypeScript SDK with Cypress to retrieve email and
check its content. This guide uses the same workflow as our [Playwright example](/documentation/docs/test-automation/playwright/):
inject an order confirmation email into a private inbox, wait for it, and assert
its subject and body.

The [runnable example](https://github.com/manybrain/mailinatordocs/tree/main/examples/cypress)
lives in this documentation repository. Cypress launches its browser runner, but
the example needs no application server and does not visit a website. Injection
bypasses SMTP; it does not test whether your application sends email.

## What you need

- Node.js 26, matching this repository's `.nvmrc`.
- Google Chrome, installed separately for the headless test run.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.
- A computer that meets [Cypress's system requirements](https://docs.cypress.io/app/get-started/install-cypress#System-requirements).

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository, then install the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/cypress
npm ci
cp .env.example .env
```

If you already have the repository, start in `examples/cypress`. Installation
includes Cypress's browser runner. If install scripts are disabled, run
`npx cypress install` before running the test.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it when you run `npm test`. In CI,
supply these variables through your secret store. Never commit your API token.

## Keep the SDK in Node tasks

Cypress specs run in the browser. Register a Node-side task through
`setupNodeEvents` to use the SDK without exposing the API token to the spec:

```typescript
import { defineConfig } from 'cypress';
import { createMailinatorTasks } from './mailinator.ts';

export default defineConfig({
  taskTimeout: 60_000,
  retries: 0,
  video: false,
  e2e: {
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: false,
    setupNodeEvents(on) {
      on('task', createMailinatorTasks());
    },
  },
});
```

The [Node helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/cypress/mailinator.ts)
reads the credentials from `process.env`. Do not copy them into Cypress's browser
configuration or pass them as task arguments.

The `mailinatorEmail` task:

1. Creates a unique inbox using Node's `randomUUID()`.
2. Injects the plain-text email with `PostMessageRequest` and `MessageToPost`.
3. Polls the inbox with `GetInboxRequest` for the exact returned message ID.
4. Retrieves the full message with `GetMessageRequest`.
5. Deletes only that message in a `finally` block with `DeleteMessageRequest`.
6. Returns its subject and body to the spec.

Cleanup happens before the task returns, so a failed content assertion in the
browser does not prevent deletion. An interrupted process can still leave its
message behind.

## Check the email

The complete spec in `cypress/e2e/email.cy.ts` is:

```typescript
describe('Mailinator email', () => {
  it('retrieves an email and checks its subject and body', () => {
    const email = {
      subject: 'Your order confirmation',
      body: 'Thanks for your order. Your order number is 12345.',
    };

    cy.task<{ subject: string; body: string }>('mailinatorEmail', email).then((message) => {
      expect(message.subject).to.equal(email.subject);
      expect(message.body).to.contain(email.body);
    });
  });
});
```

This example injects only plain text. Real multipart emails need assertions
against the appropriate MIME part.

`cy.task()` runs once; it does not retry the SDK calls automatically. The Node
helper polls once per second, checks a 30-second deadline between requests, and
stops on API errors. Individual SDK requests can exceed that deadline.

The 60-second `taskTimeout` covers injection, polling, retrieval, and cleanup.
It stops Cypress waiting but does not cancel an outstanding SDK request.

## Run the test

From `examples/cypress`:

```bash
npm test
```

A successful run reports one passing test. Missing configuration causes a clear
failure naming the required variables. Check your token, private domain, and
account permissions if a request fails. If no matching message arrives, the
helper reports a polling timeout.

For checks that do not contact Mailinator or launch Cypress:

```bash
npm run test:unit
npm run typecheck
```

## Use it with your application

Once this example passes, replace injection with a browser action that sends
email to a unique inbox. Match the expected message by subject or another unique
value from your test, since your application will not return the injected message
ID. Keep credentials, SDK calls, and polling in Node tasks.

See the [SDK overview](/documentation/docs/sdks/overview/) for other languages,
the [TypeScript examples](/documentation/docs/sdks/typescript-sdk/) for SDK
operations, and the [Cypress task documentation](https://docs.cypress.io/api/commands/task)
for task behavior and timeouts.
