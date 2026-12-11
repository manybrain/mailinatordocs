# Go email testing example

Use Go's built-in `testing` package with the Mailinator Go SDK to inject one
plain-text email, wait for its exact ID, and check its subject and body. The helper
deletes only that message before returning it for assertions.

This is an SDK integration example. Injection bypasses SMTP and does not test
whether your application sends email. No browser, application server, or external
testing framework is required.

## Install and configure

You need Go 1.26 or newer; the example was tested with Go 1.27.5. You also need a
Mailinator API token and a private domain with API access and message injection
enabled for your account.

From this directory:

```bash
go mod download
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Edit `.env` with your API
token and actual private domain. The live test loads it with godotenv; existing
shell or CI environment variables take precedence. `.env` is ignored by Git.
Never commit credentials.

The SDK has no version tags. `go.mod` pins its Go pseudo-version
`v0.0.0-20250305061349-d3b91ac7824e`, and `go.sum` records module checksums. No
source build or compatibility adapter is needed. Godotenv is used only for local
configuration; the tests and stub HTTP transport use the standard library.

## Run the email example

```bash
go test -tags=live -run '^TestEmail$' -count=1 -timeout=90s -v
```

The `live` build tag includes the credential-dependent test, and `-run` selects
only that example. `-count=1` prevents a cached result from replacing a live run.
A successful run reports one passing test. Missing configuration causes a clear
failure naming the required variables; it is not silently skipped.

The SDK's `PostMessage`, `FetchInbox`, `FetchMessage`, and `DeleteMessage` methods
handle all Mailinator requests. Inbox names use lowercased `crypto/rand.Text()`.
The helper sets an explicit descending sort order when listing messages.

## Timeouts and cleanup

The HTTP client has a 10-second timeout per request. Polling checks a 30-second
deadline between requests and waits one second between checks. The live test
also uses a 60-second context for the workflow.

The SDK methods do not accept contexts. The helper checks cancellation between
calls, but an in-flight SDK call can continue until its HTTP timeout. Cleanup
still gets its own HTTP request after cancellation. Those requests can extend
past the workflow's context deadline; the CLI's 90-second timeout bounds the test
process and can interrupt cleanup. A failed or interrupted run can leave a message.

SDK errors are replaced with safe messages without wrapping raw server details.
Cleanup failures are reported; if retrieval and cleanup both fail, the original
retrieval error is preserved. The pinned SDK expects HTTP 200 and an exact
`application/json` response content type, including for deletion.

## Files

- [email_live_test.go](email_live_test.go): the complete live example, selected by a build tag.
- [mailinator_email.go](mailinator_email.go): configuration checks, SDK calls, polling, and cleanup.
- [mailinator_email_test.go](mailinator_email_test.go): offline tests using `http.RoundTripper` stubs.
- [go.mod](go.mod) and [go.sum](go.sum): module versions and checksums.

## Check without credentials

```bash
go test ./...
go vet ./...
go mod verify
go test -tags=live -list '^TestEmail$'
```

The default test run excludes the live file and makes no network requests. It
tests real SDK request construction, headers, JSON parsing, exact-ID matching,
cancellation, and targeted cleanup through a stub transport. Listing the live
test compiles it without executing it. The race detector can also be used on
supported platforms with `go test -race ./...`.

For application email testing, replace injection with the action that sends to a
unique inbox. Match by subject or another unique value, since your application
will not return Mailinator's injected message ID. Keep API tokens in the Go test
process and retain targeted cleanup.

See the [Go testing guide](../../website/docs/test-automation/Go.md),
[pinned SDK source](https://github.com/manybrain/mailinator-go-client/tree/d3b91ac7824ea2d68c6f111cf88c16f9bbb266c7),
and [Go testing documentation](https://pkg.go.dev/testing).
