# WebdriverIO email example

Use WebdriverIO's local runner with Mocha and the Mailinator JavaScript SDK to
inject an order confirmation, wait for its exact ID, and assert its subject and
body. The helper deletes only the message it created before returning to the spec.

The runner launches headless Chrome, but this first SDK test does not navigate to
an application. Injection bypasses SMTP and does not test whether your application
sends email. No application server is required.

## Run

You need Node.js 26.12.1 or newer in the Node 26 line (the repository uses
`.nvmrc`), a Mailinator API token, and a private domain with API access and message
injection enabled for your account.

From this directory:

```bash
npm ci
cp .env.example .env
```

Edit `.env` with your token and actual private domain, then run:

```bash
npm test
```

The command loads `.env` through Node's built-in env-file support. Shell or CI
environment variables take precedence. `.env` is ignored by Git; never commit your
API token. All SDK calls run in the Node worker, outside browser execution code.

WebdriverIO detects Chrome or downloads a browser if none is found, and manages
the matching driver automatically. The first run may need network access and
download time. See [driver setup](https://webdriver.io/docs/driverbinaries),
including the linked ARM64 guidance for your platform.

The inbox uses a random UUID. Polling runs once per second and checks a 30-second
deadline between requests. Individual SDK requests can exceed that deadline.
Mocha's 60-second test timeout covers the email workflow, not browser startup.
It reports a timeout without cancelling SDK requests or guaranteeing cleanup.
Interrupted or timed-out runs can leave their message behind.

## Files

- [tests/email.e2e.js](tests/email.e2e.js): the complete live spec and assertions.
- [mailinator.js](mailinator.js): injection, exact-ID polling, retrieval, cleanup,
  and safe SDK error handling.
- [wdio.conf.js](wdio.conf.js): local runner, headless Chrome, and Mocha settings.

## Check without credentials

```bash
npm run test:unit
npm run test:runner
```

Unit tests run without a browser. The runner checks launch real Chrome and replace
SDK responses, including retrieval and assertion failures. Neither command contacts
Mailinator. The live `npm test` command needs valid account configuration and makes
API calls.

For application email testing, replace injection with the browser action that
sends email to a unique inbox. Match by subject or another unique value, since
your application will not return the injected message ID used here. Keep the
token and SDK calls in Node, outside `browser.execute()`.

See the [WebdriverIO guide](../../website/docs/test-automation/WebDriverIO.md),
[Playwright example](../playwright/README.md), [SDK source](https://github.com/manybrain/mailinator-javascript-client),
and [WebdriverIO runner documentation](https://webdriver.io/docs/testrunner).
