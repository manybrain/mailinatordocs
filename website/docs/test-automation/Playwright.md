---
id: playwright
title: Playwright
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Playwright

Use the Mailinator SDK with Playwright in JavaScript/TypeScript, Python, or C# to
retrieve email and check its content. Each example uses one workflow: inject an
order confirmation email into a private inbox, wait for its exact ID, assert its
subject and body, and delete the message.

The runnable [JavaScript/TypeScript example](https://github.com/manybrain/mailinatordocs/tree/main/examples/playwright),
[Python example](https://github.com/manybrain/mailinatordocs/tree/main/examples/playwright-python),
and [C# example](https://github.com/manybrain/mailinatordocs/tree/main/examples/playwright-csharp)
live in this documentation repository. None needs an application server or
browser download for this first SDK test. Injection bypasses SMTP and does not
test whether your application sends email.

<Tabs groupId="playwright-language">
<TabItem value="typescript" label="JavaScript / TypeScript" default>

## What you need

- Node.js 26, matching this repository's `.nvmrc`.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository, then install the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/playwright
npm ci
cp .env.example .env
```

If you already have the repository, start in `examples/playwright`.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it when you run `npm test`. In CI,
supply these variables through your secret store. Never commit your API token.

The example installs `mailinator-client` and `@playwright/test`, with TypeScript
and Node type definitions for type checking. No browser download is required.

## Inject, retrieve, and check an email

The [complete test](https://github.com/manybrain/mailinatordocs/blob/main/examples/playwright/tests/email.spec.ts)
creates a client and a unique inbox for each run:

```typescript
import { randomUUID } from 'node:crypto';
import {
  MailinatorClient,
  MessageToPost,
  PostMessageRequest,
  GetMessageRequest,
} from 'mailinator-client';
import { request, waitForMessage } from '../mailinator.ts';

// Inside the test, after validating the environment variables:
const client = new MailinatorClient(apiToken);
const inbox = `playwright-${randomUUID()}`;
const subject = 'Your order confirmation';
const body = 'Thanks for your order. Your order number is 12345.';

const posted = await request(client, new PostMessageRequest(
  domain,
  inbox,
  new MessageToPost(subject, 'orders@example.com', body),
));
```

`PostMessageRequest` injects the message through the API and returns its ID. The
test waits for that exact ID, then reads the full message:

```typescript
await waitForMessage(client, domain, inbox, posted.id);
const message = await request(client, new GetMessageRequest(domain, posted.id));

expect(message.subject).toBe(subject);
const receivedBody = message.parts.map((part) => part.body).join('\n');
expect(receivedBody).toContain(body);
```

These are excerpts; run the complete file, which also imports Playwright's `test`
and `expect`, validates configuration, and deletes the created message in a `finally`
block. The body check is for this controlled plain-text email. Real multipart
emails need assertions against the appropriate MIME part.

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/playwright/mailinator.ts)
uses `GetInboxRequest` to poll once per second and checks a 30-second deadline
between requests. Individual SDK requests can exceed that deadline. The helper
stops on API errors and keeps raw SDK error details out of test output. The
overall test timeout is 60 seconds, including requests and cleanup. An interrupted
or timed-out run can leave its message behind.

## Run the test

From `examples/playwright`:

```bash
npm test
```

A successful run reports one passing test. If configuration is missing, the test
fails with the names of the required variables. Check your token, private domain,
and account permissions if a request fails. If no matching message arrives, the
polling helper reports a timeout.

For checks that do not contact Mailinator:

```bash
npm run test:unit
npm run typecheck
npm test -- --list
```

## Use it with your application

Once this example passes, replace the injection step with the browser action that
sends email to `${inbox}@${domain}`. Then find the expected email by subject or a
unique value from your test, retrieve it with the SDK, and assert its content.
Your application will not return the injected message ID used by this example.

Keep API tokens and SDK calls in Playwright's Node test process, outside
`page.evaluate()`. See the [SDK overview](/documentation/docs/sdks/overview/) for
other languages and the [TypeScript examples](/documentation/docs/sdks/typescript-sdk/)
for more SDK operations.

</TabItem>
<TabItem value="python" label="Python">

## What you need

- Python 3.10 or newer. The example was tested with Python 3.13.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

Python uses pytest with the [Playwright pytest plugin](https://playwright.dev/python/docs/test-runners).
This first test exercises the SDK without requesting a browser fixture.

## Install and configure

Clone the documentation repository, then create an isolated Python environment:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/playwright-python
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

If you already have the repository, start in `examples/playwright-python`. On
Windows, activate the environment with `.venv\Scripts\Activate.ps1` in PowerShell.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it through `conftest.py`. Existing
shell or CI environment variables take precedence. Never commit your API token.

## Inject, retrieve, and check an email

The complete test in `tests/test_email.py` is:

```python
from mailinator import Mailinator

from mailinator_helpers import get_configuration, injected_email


def test_retrieves_email_and_checks_subject_and_body():
    token, domain = get_configuration()
    client = Mailinator(token)
    subject = "Your order confirmation"
    body = "Thanks for your order. Your order number is 12345."

    with injected_email(client, domain, subject, body) as message:
        assert message.subject == subject
        received_body = "\n".join(part.body for part in message.parts)
        assert body in received_body
```

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/playwright-python/mailinator_helpers.py)
creates a unique inbox with `uuid4()`, injects the email, and polls for the exact
returned ID with `GetInboxRequest`. It reads the full email with
`GetMessageRequest`. The `with` block deletes only that message using
`DeleteMessageRequest`, including after a failed assertion or retrieval.

The body assertion is for this controlled plain-text email. Real multipart emails
need assertions against the appropriate MIME part.

### Python SDK compatibility

The example pins `mailinator-python-client-2==1.0.9`. Its injection helper omits
`/messages` from the URL and drops the response ID. Our `InjectEmailRequest` uses
the SDK's `RequestData` interface to match the OpenAPI specification and preserve
the ID. All requests still run through the SDK; retrieval and deletion use its
standard classes. See the [example README](https://github.com/manybrain/mailinatordocs/blob/main/examples/playwright-python/README.md)
for the compatibility details.

## Run the test

From `examples/playwright-python`, with the virtual environment activated:

```bash
python -m pytest
```

A successful run reports one passing test. Missing configuration causes a clear
failure naming the required variables. Check your token, domain, and account
permissions if a request fails. The helper stops on API errors and reports
unexpected SDK response shapes rather than treating them as an empty inbox.

Polling checks a 30-second deadline between requests. Individual SDK requests can
exceed that deadline, so pytest-timeout limits each test to 60 seconds. Its thread
timeout can terminate the process without cleanup; an interrupted or timed-out
run can leave its message behind.

For checks that do not contact Mailinator:

```bash
python -m pytest unit
python -m pytest --collect-only
python -m pip check
```

## Use it with your application

Install a browser with `python -m playwright install chromium`, add Playwright's
`page` fixture, and replace injection with the browser action that sends email to
a unique inbox. Match by subject or another unique value, since your application
will not return the injected message ID used by this example.

Keep the API token and SDK calls in the Python process, outside
`page.evaluate()`. See the [SDK overview](/documentation/docs/sdks/overview/) for
other languages.

</TabItem>

<TabItem value="csharp" label="C#">

## What you need

- The [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0).
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

The example uses [Playwright's NUnit integration](https://playwright.dev/dotnet/docs/test-runners).
Its `PlaywrightTest` base class initializes Playwright without launching a browser.

## Install and configure

Clone the documentation repository and restore the pinned packages:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/playwright-csharp
dotnet restore --locked-mode
cp .env.example .env
```

If you already have the repository, start in `examples/playwright-csharp`. On
Windows PowerShell, use `Copy-Item .env.example .env`.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env` in Git and loads it from the project directory without
copying it into build output. Existing shell or CI variables take precedence.
Never commit your API token.

## Inject, retrieve, and check an email

The complete test in `Tests/EmailTests.cs` is:

```csharp
using dotenv.net;
using mailinator_csharp_client;
using Microsoft.Playwright.NUnit;
using NUnit.Framework;

namespace Mailinator.Playwright.Example;

[TestFixture, Category("Live")]
public class EmailTests : PlaywrightTest
{
    [Test]
    public async Task RetrievesEmailAndChecksSubjectAndBody()
    {
        var envPath = Path.GetFullPath(Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", ".env"));
        DotEnv.Load(options: new DotEnvOptions(envFilePaths: [envPath], overwriteExistingVars: false));
        var (token, domain) = MailinatorEmail.ReadConfiguration(
            Environment.GetEnvironmentVariable("MAILINATOR_API_TOKEN"),
            Environment.GetEnvironmentVariable("MAILINATOR_DOMAIN"));

        var client = new MailinatorClient(token);
        var helper = new MailinatorEmail(client.MessagesClient, domain);
        const string subject = "Your order confirmation";
        const string body = "Thanks for your order. Your order number is 12345.";

        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        var message = await helper.ReceiveAsync(subject, body, timeout.Token);

        Assert.That(message.Subject, Is.EqualTo(subject));
        // This example injects only plain text, not a multipart email.
        var receivedBody = string.Join("\n", message.Parts.Select(part => part.Body));
        Assert.That(receivedBody, Does.Contain(body));
    }
}
```

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/playwright-csharp/MailinatorEmail.cs)
creates a unique inbox with `Guid.NewGuid()`, injects the email with
`PostMessageAsync`, and waits for the returned ID using `FetchInboxAsync`.
It reads the full message with `FetchMessageAsync` and deletes only that message
in a `finally` block using `DeleteMessageAsync`, before returning it for assertions.

The body assertion is for this controlled plain-text email. Real multipart emails
need assertions against the appropriate MIME part. This example uses the standard
request types from `MailinatorApiClient` 2.0.0.

## Run the test

From `examples/playwright-csharp`:

```bash
dotnet test --no-restore --filter TestCategory=Live
```

The `Live` filter selects the single email example. A successful run reports one
passing test. Missing configuration causes a clear failure naming the required
variables. Check your token, private domain, and account permissions if a request
fails. Raw SDK error details are kept out of test output.

The helper polls once per second and checks a 30-second deadline between requests.
The live test allows 60 seconds for injection, polling, and retrieval, followed by
up to 10 additional seconds for cleanup. The SDK does not accept cancellation
tokens; `WaitAsync` stops waiting but does not cancel an outstanding HTTP request.
Interrupted or timed-out runs can leave their message behind.

For checks that do not contact Mailinator:

```bash
dotnet test --no-restore --filter TestCategory=Unit
dotnet test --no-restore --list-tests --filter TestCategory=Live
```

The offline tests run the SDK workflow through a stub HTTP-client interface,
including exact-ID matching and cleanup. Running `dotnet test` without a filter
also includes the credential-dependent live test.

## Use it with your application

Install a browser using the [Playwright .NET setup instructions](https://playwright.dev/dotnet/docs/intro)
and change the base class to `PageTest` to access `Page`. Replace injection with
the browser action that sends email to a unique inbox. Match by subject or
another unique value, since your application will not return the injected message ID.

Keep API tokens and SDK calls in the C# process, outside `Page.EvaluateAsync()`.
See the [SDK overview](/documentation/docs/sdks/overview/) for other languages.

</TabItem>
</Tabs>
