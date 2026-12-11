# Playwright C# email example

Use Playwright's NUnit integration with the Mailinator C# SDK to inject one
plain-text email, wait for its exact ID, and check its subject and body. The helper
deletes only that message before returning it to the test for assertions.

The test derives from `PlaywrightTest`, which initializes Playwright without
launching a browser. No browser download or application server is needed for this
first SDK integration test. Injection bypasses SMTP and does not test whether your
application sends email.

## Run

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0), a
Mailinator API token, and a private domain with API access and message injection
enabled for your account.

From this directory:

```bash
dotnet restore --locked-mode
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Edit `.env` with your API
token and actual private domain, then run:

```bash
dotnet test --no-restore --filter TestCategory=Live
```

The live test loads the Git-ignored `.env` from the project directory; it is not
copied into the build output. Existing shell or CI variables take precedence.
Never commit credentials. Missing configuration causes a clear failure, not a
skipped test. The `Live` filter selects the single email example.

The project pins `MailinatorApiClient` 2.0.0 and `Microsoft.Playwright.NUnit` 1.65.2.
`packages.lock.json` pins their dependency graph. Injection, polling, retrieval,
and deletion use the SDK's standard request types.

## Timeouts and cleanup

The inbox name includes `Guid.NewGuid()`. The helper polls once per second and
checks a 30-second deadline between requests. The live test allows 60 seconds for
injection, polling, and retrieval, then up to 10 additional seconds for cleanup.

The SDK has a fixed 125-second HTTP timeout and no cancellation-token parameters.
The helper uses `WaitAsync` to stop waiting when the test's token is canceled;
this does not cancel the underlying SDK HTTP request. An interrupted or timed-out
run can leave a message behind, particularly if injection completes after the
test stopped waiting and no message ID was returned to the helper.

SDK errors are replaced with a safe message without retaining their raw server
content or inner exceptions.

## Files

- [Tests/EmailTests.cs](Tests/EmailTests.cs): the complete Playwright/NUnit email test.
- [MailinatorEmail.cs](MailinatorEmail.cs): configuration checks, SDK workflow, polling, and cleanup.
- [Tests/MailinatorEmailTests.cs](Tests/MailinatorEmailTests.cs): offline helper tests.
- [Mailinator.Playwright.Example.csproj](Mailinator.Playwright.Example.csproj): packages and target framework.

## Check without credentials

```bash
dotnet restore --locked-mode
dotnet test --no-restore --filter TestCategory=Unit
dotnet test --no-restore --list-tests --filter TestCategory=Live
```

The unit tests use the real SDK's `MessagesClient` with a stub `IHttpClient`.
RestSharp resolves the SDK request URLs, but no HTTP is sent. The full SDK email
workflow runs offline, including targeted cleanup. No browser is launched.
Running `dotnet test` without a filter includes both the offline tests and the
credential-dependent live example.

To test application email sending, install a Playwright browser and change the
fixture base class from `PlaywrightTest` to `PageTest` as described in the
[Playwright installation guide](https://playwright.dev/dotnet/docs/intro).
Replace injection with the browser action that sends email to a unique inbox,
and match by subject or another unique value instead of the injected message ID.
Keep API tokens in the C# process, outside `Page.EvaluateAsync()`.

See the [Playwright guide](../../website/docs/test-automation/Playwright.md),
[C# SDK source](https://github.com/manybrain/mailinator-csharp-client), and
[Playwright .NET test runners](https://playwright.dev/dotnet/docs/test-runners).
