---
id: vibium
title: Vibium
---

# Vibium

Use the Mailinator JavaScript SDK with Vibium to retrieve email and check its
content. This guide follows the same order-confirmation workflow as our
[Playwright example](/documentation/docs/test-automation/playwright/): inject an
email into a private inbox, wait for its exact ID, assert its subject and body,
and delete the message.

The [runnable example](https://github.com/manybrain/mailinatordocs/tree/main/examples/vibium)
uses Node's built-in test runner and Vibium to drive headless Chrome. A bundled
local order form injects the confirmation through a Node callback when submitted.
No separate application server is required. Injection bypasses SMTP and does not
test whether your application sends email.

## What you need

- Node.js 26, matching this repository's `.nvmrc`.
- A platform supported by [Vibium](https://vibium.com/docs/libraries/javascript/):
  macOS x64/arm64, Linux x64/arm64, or Windows x64.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository, then install the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/vibium
npm ci
cp .env.example .env
```

If you already have the repository, start in `examples/vibium`. The example pins
`mailinator-client` and `vibium`. The pinned Vibium package installs Chrome for
Testing. If install scripts are disabled or the browser download fails, run
`npx vibium install` before testing.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it when you run `npm test`. Existing
shell or CI environment variables take precedence. Never commit your API token.

## Submit an order with Vibium

The [complete workflow](https://github.com/manybrain/mailinatordocs/blob/main/examples/vibium/email.js)
creates a client and a unique inbox for each run:

```javascript
const client = new MailinatorClient(apiToken);
const inbox = `vibium-${randomUUID()}`;
const email = `${inbox}@${domain}`;
const subject = 'Your order confirmation';
const body = 'Thanks for your order. Your order number is 12345.';
```

The [local form](https://github.com/manybrain/mailinatordocs/blob/main/examples/vibium/demo.js)
listens on `127.0.0.1` with an automatically assigned port. It accepts only this
test's email address. Its Node callback uses `PostMessageRequest` to inject the
confirmation and records the returned ID before sending the browser response:

```javascript
const demo = await startOrderForm(email, async () => {
  const posted = await request(client, new PostMessageRequest(
    domain, inbox, new MessageToPost(subject, 'orders@example.com', body),
  ));
  messageId = posted.id;
  if (!messageId) throw new Error('Injection did not return a message ID');
});
```

Vibium fills and submits the form using semantic locators:

```javascript
bro = await browser.start({ headless: true });
const vibe = await bro.page();
await vibe.go(demo.url);
await (await vibe.find({ label: 'Email' })).fill(email);
await (await vibe.find({ role: 'button', text: 'Place order' })).click();
const confirmation = await vibe.find({ role: 'heading', text: 'Order placed' });
assert.equal(await confirmation.text(), 'Order placed');
```

These are excerpts. Run the complete workflow, which imports `browser` from
`vibium`, `assert` from `node:assert/strict`, `randomUUID` from `node:crypto`, and
the SDK request classes. It also validates configuration and handles cleanup.
The token and SDK calls stay in Node, outside the browser.

## Retrieve and check the email

After the form confirms the order, the test polls for the exact injected message
ID and retrieves the full message:

```javascript
await waitForMessage(client, domain, inbox, messageId);
const message = await request(client, new GetMessageRequest(domain, messageId));
assert.equal(message.subject, subject);
const receivedBody = message.parts.map((part) => part.body).join('\n');
assert.ok(receivedBody.includes(body), 'Email should contain the order confirmation');
```

The body assertion is for this controlled plain-text email. Real multipart emails
need assertions against the appropriate MIME part.

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/vibium/mailinator.js)
uses `GetInboxRequest` to poll once per second and checks a 30-second deadline
between requests. Individual SDK requests can exceed that deadline. API errors
stop polling; raw SDK error details are kept out of test output and browser
responses.

The workflow's `finally` block closes the local server, deletes only the injected
message with `DeleteMessageRequest`, and stops the browser, including after a
failed retrieval or assertion. It waits for any pending form request before
deleting, so an injection that finishes after a browser error can still be cleaned
up. An interrupted or timed-out process can leave its message or browser behind.

## Run the test

The complete test entry point in `tests/email.test.js` is:

```javascript
import { test } from 'node:test';
import { checkOrderEmail } from '../email.js';

test('submits an order and checks its confirmation email', async () => {
  await checkOrderEmail();
});
```

From `examples/vibium`:

```bash
npm test
```

A successful run reports one passing test. The command sets a 60-second timeout
for each test, including browser startup, requests, and cleanup. Reporting a timeout
does not cancel an outstanding SDK request. Missing
configuration fails before launching Chrome or calling the API. Check your token,
private domain, and account permissions if a request fails. A form submission
failure shows a generic error page; a missing message produces a polling timeout.

For checks that do not contact Mailinator:

```bash
npm run test:unit
npm run test:browser
```

The unit tests run without a browser. The browser checks use real Vibium and Chrome
with stubbed SDK responses to verify submission, retrieval, and cleanup after
failures. They need no API token or private domain.

## Use it with your application

Once this example passes, replace the bundled form and injection callback with
your application's browser workflow. Send email to a unique inbox, then match by
subject or another unique value from your test. Your application will not return
the injected message ID used here. Keep credentials, SDK requests, and polling in
Node, outside browser evaluation code.

See the [SDK overview](/documentation/docs/sdks/overview/) for other languages,
the [JavaScript SDK guide](/documentation/docs/sdks/javascript-sdk/) for more SDK
operations, and the [Vibium JavaScript documentation](https://vibium.com/docs/libraries/javascript/)
for browser controls.
