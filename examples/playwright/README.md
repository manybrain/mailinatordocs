# Playwright email example

For the same workflow in other languages, see the [Python](../playwright-python/README.md),
[C#](../playwright-csharp/README.md), and [Java](../playwright-java/README.md) examples.

Use Playwright Test with the Mailinator JavaScript/TypeScript SDK to inject one
plain-text email, wait for that exact message, and assert its subject and body.
The test deletes only the message it created.

Injection bypasses SMTP and does not test whether your application sends email.
This example uses the Playwright test runner without launching a browser, so no
browser installation or demo application is required.

## Run

You need Node.js 26 (matching the repository's `.nvmrc`), a Mailinator API token,
and a private domain with API access and message injection enabled for your account.

From this directory:

```bash
npm ci
cp .env.example .env
```

Edit `.env` with your API token and actual private domain, then run:

```bash
npm test
```

`.env` is ignored by Git. The test command loads it using Node's built-in env-file
support. You can also supply `MAILINATOR_API_TOKEN` and `MAILINATOR_DOMAIN` through
your shell or CI secret store; existing environment variables take precedence.
Never commit credentials. Missing configuration causes a clear test failure.

The inbox name includes a random UUID. The helper polls once per second, checks
a 30-second deadline between requests, and stops on API errors. Individual SDK
requests can exceed that deadline. The overall Playwright test timeout is
60 seconds, including SDK requests and cleanup. If the process is interrupted or
times out, cleanup may not finish; the uniquely named inbox can retain the message.

## Files

- [tests/email.spec.ts](tests/email.spec.ts): the complete email test.
- [mailinator.ts](mailinator.ts): polling and safe SDK error handling.
- [playwright.config.ts](playwright.config.ts): test timeout and runner settings.

## Check without credentials

```bash
npm run test:unit
npm run typecheck
npm test -- --list
```

The unit tests substitute SDK responses; they do not contact Mailinator. The live
`npm test` run needs valid account configuration and makes API calls.

To add browser actions, run `npx playwright install chromium` and request the
`page` fixture in your test (`async ({ page }) => { ... }`).

For application email testing, replace injection with the action that sends email
to `${inbox}@${domain}`. Match by subject or another unique value, since your
application will not return Mailinator's injected message ID. Keep SDK calls in
the Node test process, outside `page.evaluate()`.

See the [Playwright guide](../../website/docs/test-automation/Playwright.md),
[SDK source](https://github.com/manybrain/mailinator-javascript-client), and
[Playwright's TypeScript guide](https://playwright.dev/docs/test-typescript).
