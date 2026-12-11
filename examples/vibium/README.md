# Vibium email example

Use Vibium with the Mailinator JavaScript SDK to submit a test order, wait for its
confirmation email, and assert the subject and body. The test deletes only the
message it created.

Node's built-in test runner runs the test. Vibium drives headless Chrome through
a bundled local order form. The form's Node callback injects the confirmation
through the SDK. Injection bypasses SMTP and does not test whether your application
sends email. No separate application server is required.

## Run

You need Node.js 26 (matching the repository's `.nvmrc`), a Mailinator API token,
and a private domain with API access and message injection enabled for your account.
Vibium supports macOS x64/arm64, Linux x64/arm64, and Windows x64.

From this directory:

```bash
npm ci
cp .env.example .env
```

The pinned Vibium package installs Chrome for Testing. If install scripts are
disabled or the browser download fails, run `npx vibium install` before testing.

Edit `.env` with your API token and actual private domain, then run:

```bash
npm test
```

`.env` is ignored by Git. The command loads it using Node's built-in env-file
support. Shell or CI environment variables take precedence. Never commit your
token. Missing configuration fails before starting the browser or calling the API.

The test creates a unique inbox with a UUID and starts the form on `127.0.0.1`
with an automatically assigned port. Only its expected email address can trigger
injection. The token and all SDK calls stay in Node; the browser sees the recipient
address and an order confirmation page.

The helper polls once per second and checks a 30-second deadline between requests.
Individual SDK requests can exceed that deadline. The Node test command has a
60-second timeout for each test, including browser startup and cleanup. Reporting
a timeout does not cancel an outstanding SDK request.
The `finally` block closes the local server, deletes the exact injected message,
and stops the browser. An interrupted or timed-out process can leave its message
or browser behind.

## Files

- [tests/email.test.js](tests/email.test.js): the live test entry point.
- [email.js](email.js): browser submission, SDK retrieval, assertions, and cleanup.
- [demo.js](demo.js): the local order form and Node injection callback.
- [mailinator.js](mailinator.js): polling and safe SDK error handling.

## Check without credentials

```bash
npm run test:unit
npm run test:browser
```

The unit tests run without a browser. The browser checks use real Vibium and Chrome
with stubbed SDK responses, including retrieval and assertion failures. Neither
command contacts Mailinator. The live `npm test` command makes API calls and needs
valid account configuration.

For application email testing, replace the local form and injection callback with
your application's browser workflow. Send to a unique inbox, then match by subject
or another unique value, since your application will not return the injected message
ID used here. Keep SDK calls and tokens in Node, outside browser evaluation code.

See the [Vibium guide](../../website/docs/test-automation/Vibium.md),
[Playwright example](../playwright/README.md), [SDK source](https://github.com/manybrain/mailinator-javascript-client),
and [Vibium JavaScript documentation](https://vibium.com/docs/libraries/javascript/).
