---
id: webdriverio
title: WebdriverIO
---

# WebdriverIO

Use the Mailinator JavaScript SDK with WebdriverIO to retrieve email and check its
content. This guide follows the same workflow as our
[Playwright example](/documentation/docs/test-automation/playwright/): inject an
order confirmation into a private inbox, wait for its exact ID, assert the subject
and body, and delete the message.

The [runnable example](https://github.com/manybrain/mailinatordocs/tree/main/examples/webdriverio)
uses WebdriverIO's local runner and Mocha. The runner launches headless Chrome,
but this first test does not visit an application. All Mailinator SDK calls run in
the Node worker. Injection bypasses SMTP and does not test whether your application
sends email. No application server is required.

## What you need

- Node.js 26.12.1 or newer in the Node 26 line, matching the repository's `.nvmrc`.
- A machine that can run Chrome. WebdriverIO manages browser and driver discovery;
  see its [driver setup documentation](https://webdriver.io/docs/driverbinaries)
  and linked ARM64 guidance for your platform.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository, then install the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/webdriverio
npm ci
cp .env.example .env
```

If you already have the repository, start in `examples/webdriverio`. The example
pins the JavaScript SDK and WebdriverIO runner packages in `package.json` and the
lockfile. WebdriverIO locates Chrome or downloads a browser if none is found, then
manages the matching driver. The first run may need network access and download time.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it when you run `npm test`. Existing
shell or CI environment variables take precedence. Never commit your API token.
Keep credentials in Node, outside capabilities and browser execution code.

## Configure the runner

The complete `wdio.conf.js` is:

```javascript
export const config = {
  runner: 'local',
  specs: ['./tests/email.e2e.js'],
  maxInstances: 1,
  capabilities: [{
    browserName: 'chrome',
    'goog:chromeOptions': { args: ['--headless=new'] },
  }],
  logLevel: 'error',
  connectionRetryCount: 0,
  framework: 'mocha',
  reporters: ['spec'],
  specFileRetries: 0,
  mochaOpts: { ui: 'bdd', timeout: 60_000, retries: 0 },
};
```

The example runs one worker without test retries. Mocha's 60-second timeout covers
the test's SDK workflow, including cleanup; browser startup happens before the
test. A timeout does not cancel an outstanding SDK request or guarantee cleanup.

## Inject, retrieve, and check an email

The complete spec in `tests/email.e2e.js` is:

```javascript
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
```

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/webdriverio/mailinator.js):

1. Reads the token and private domain from `process.env`.
2. Creates a unique inbox using Node's `randomUUID()`.
3. Injects the plain-text email using `PostMessageRequest` and `MessageToPost`.
4. Polls with `GetInboxRequest` for the exact returned message ID.
5. Retrieves the full email with `GetMessageRequest`.
6. Deletes only that message in a `finally` block using `DeleteMessageRequest`.
7. Returns the subject and body to the spec for assertions.

Cleanup happens before the helper returns, so a failed assertion does not prevent
deletion. Failed retrieval also triggers cleanup. An interrupted or timed-out run
can leave its message behind.

The body assertion is for this controlled plain-text email. Real multipart emails
need assertions against the appropriate MIME part.

The helper polls once per second and checks a 30-second deadline between requests.
Individual SDK requests can exceed that deadline. API errors stop polling, and
raw SDK error details are kept out of test output.

## Run the test

From `examples/webdriverio`:

```bash
npm test
```

A successful run reports one passing test. Missing configuration fails with the
required variable names once the worker runs the test. Check your token, private
domain, and account permissions if a request fails. A missing message produces a
polling timeout.

For checks that do not contact Mailinator:

```bash
npm run test:unit
npm run test:runner
```

The unit tests run without Chrome. The runner checks launch real headless Chrome
with stubbed SDK responses, including retrieval and assertion failures. They need
no API token or private domain.

## Use it with your application

Once this example passes, replace injection with the browser action that sends
email to a unique inbox. Match by subject or another unique value from your test,
since your application will not return the injected message ID used here.
Keep credentials, SDK calls, and polling in Node, outside `browser.execute()`.

See the [SDK overview](/documentation/docs/sdks/overview/) for other languages,
the [JavaScript SDK guide](/documentation/docs/sdks/javascript-sdk/) for SDK
operations, and the [WebdriverIO runner documentation](https://webdriver.io/docs/testrunner)
for runner behavior.
