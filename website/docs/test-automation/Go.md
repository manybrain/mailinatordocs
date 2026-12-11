---
id: go
title: Go testing
---

# Go testing

Use Go's built-in `testing` package with the Mailinator Go SDK to retrieve email
and check its content. This guide follows the same workflow as our
[Playwright examples](/documentation/docs/test-automation/playwright/): inject an
order confirmation into a private inbox, wait for its exact ID, assert its subject
and body, and delete the message.

The [runnable example](https://github.com/manybrain/mailinatordocs/tree/main/examples/go)
lives in this documentation repository. No browser, application server, or external
testing framework is required. Injection bypasses SMTP and does not test whether
your application sends email.

## What you need

- Go 1.26 or newer. The example was tested with Go 1.27.5.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository and download the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/go
go mod download
cp .env.example .env
```

If you already have this repository, start in `examples/go`. On Windows
PowerShell, use `Copy-Item .env.example .env`.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The live test loads the Git-ignored `.env` with godotenv. Existing shell or CI
environment variables take precedence. Never commit your API token.

The example pins the Go SDK's pseudo-version in `go.mod` and records dependency
checksums in `go.sum`. No SDK source build is required.

## Inject, retrieve, and check an email

The complete live example in `email_live_test.go` is:

```go
//go:build live

package mailinatorexample

import (
	"context"
	"errors"
	"io/fs"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/joho/godotenv"
)

func TestEmail(t *testing.T) {
	// Existing shell/CI variables take precedence over the Git-ignored local file.
	if err := godotenv.Load(".env"); err != nil && !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("Could not load .env. Check its format.")
	}
	config, err := readConfiguration(os.Getenv("MAILINATOR_API_TOKEN"), os.Getenv("MAILINATOR_DOMAIN"))
	if err != nil {
		t.Fatal(err)
	}
	client := newClient(config.token, nil)
	subject := "Your order confirmation"
	body := "Thanks for your order. Your order number is 12345."
	ctx, cancel := context.WithTimeout(t.Context(), 60*time.Second)
	defer cancel()

	message, err := receiveEmail(ctx, client, config.domain, subject, body)
	if err != nil {
		t.Fatal(err)
	}
	if message.Subject != subject {
		t.Error("Email subject did not match")
	}
	// This example injects only plain text, not a multipart email.
	var parts []string
	for _, part := range message.Parts {
		parts = append(parts, part.Body)
	}
	if !strings.Contains(strings.Join(parts, "\n"), body) {
		t.Error("Email body did not contain the expected order confirmation")
	}
}
```

The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/go/mailinator_email.go):

1. Creates a unique inbox with lowercased `crypto/rand.Text()`.
2. Injects the email through `PostMessage`.
3. Polls `FetchInbox` with an explicit descending sort order for the exact message ID.
4. Retrieves the full message through `FetchMessage`.
5. Deletes only that message with `DeleteMessage` in a deferred cleanup function.

Cleanup finishes before the helper returns, so a failed content assertion does
not prevent deletion. The body check is for this controlled plain-text email;
real multipart messages need assertions against the appropriate MIME part.

## Run the test

From `examples/go`:

```bash
go test -tags=live -run '^TestEmail$' -count=1 -timeout=90s -v
```

The build tag includes the live file, and `-run` selects only `TestEmail`.
`-count=1` ensures the test runs instead of reusing a cached result. A successful
run reports one passing test. Missing configuration causes a clear failure naming
the required variables. Check your token, private domain, and account permissions
if a request fails.

The helper sets a 10-second HTTP timeout for each SDK request, checks a 30-second
polling deadline between requests, and waits one second between polls. The live
test also supplies a 60-second workflow context.

The SDK does not accept context parameters. Cancellation is checked between
calls, while an in-flight call can continue until its HTTP timeout. Cleanup can
make a separate request after cancellation. These requests can extend beyond the
context deadline. The CLI's 90-second test timeout can interrupt cleanup, and a
failed or interrupted run can leave its message behind.

SDK errors are replaced with safe messages without retaining raw server details.
A cleanup failure fails the test; if retrieval already failed, its error is preserved.

For offline checks:

```bash
go test ./...
go vet ./...
go mod verify
go test -tags=live -list '^TestEmail$'
```

The default test run excludes the live file and makes no HTTP requests. Offline
tests run the real SDK through a standard-library stub transport. Listing the live
test compiles it without executing it. No credentials are needed for these checks.

## Use it with your application

Replace injection with the application action that sends email to a unique inbox.
Match the expected email by subject or another unique value, since your
application will not return the injected message ID used here. Keep API tokens
in the Go test process and retain targeted message cleanup.

See the [SDK overview](/documentation/docs/sdks/overview/),
[Go SDK source](https://github.com/manybrain/mailinator-go-client), and
[Go testing documentation](https://pkg.go.dev/testing).
