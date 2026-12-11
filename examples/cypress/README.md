# Cypress email example

Use Cypress with the Mailinator JavaScript/TypeScript SDK to inject one plain-text
email, wait for that exact message, and assert its subject and body. A Node task
handles all SDK calls and deletes the message before returning its content to Cypress.

Injection bypasses SMTP and does not test whether your application sends email.
Cypress launches its browser runner, but this example needs no application server
and does not visit a website.

## Run

You need Node.js 26 (matching this repository's `.nvmrc`), Google Chrome, a Mailinator API token,
and a private domain with API access and message injection enabled for your account.
Your computer also needs to meet [Cypress's system requirements](https://docs.cypress.io/app/get-started/install-cypress#System-requirements).

From this directory:

```bash
npm ci
cp .env.example .env
```

Edit `.env` with your API token and actual private domain, then run:

```bash
npm test
```

`npm test` runs Cypress headlessly in Chrome. `npm ci` installs the Cypress runner,
but you must install Chrome separately. If your package manager disables
install scripts, run `npx cypress install` before `npm test`.

The test command loads the Git-ignored `.env` using Node's built-in env-file support.
You can also supply `MAILINATOR_API_TOKEN` and `MAILINATOR_DOMAIN` through your shell
or CI secret store; existing environment variables take precedence. Never commit
credentials. The task reads them from `process.env` in Node; they are not copied
into Cypress's browser environment or passed as task arguments.

The inbox name includes a random UUID. The helper polls once per second and checks
a 30-second deadline between requests. Individual SDK requests can exceed that
deadline. Cypress's `taskTimeout` is 60 seconds for the complete task, including
injection, retrieval, and cleanup. A task timeout stops Cypress waiting; it does
not cancel an outstanding SDK request. Interrupted runs can leave a message behind.

## Files

- [cypress/e2e/email.cy.ts](cypress/e2e/email.cy.ts): the email assertions.
- [mailinator.ts](mailinator.ts): the Node task, polling, and safe SDK error handling.
- [cypress.config.ts](cypress.config.ts): task registration and runner settings.

## Check without credentials

```bash
npm run test:unit
npm run typecheck
```

The unit tests substitute SDK responses and do not contact Mailinator or launch
Cypress. `npm test` runs the Cypress spec and requires real account configuration.

For application email testing, replace injection with a browser action that sends
email to a unique inbox. Match by subject or another unique value, since your
application will not return Mailinator's injected message ID. Keep the SDK calls
and credentials in Node tasks.

See the [Cypress guide](../../website/docs/test-automation/Cypress.md),
[SDK source](https://github.com/manybrain/mailinator-javascript-client), and
[Cypress task documentation](https://docs.cypress.io/api/commands/task).
