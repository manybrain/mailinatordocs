---
id: rspec
title: RSpec
---

# RSpec

Use the Mailinator Ruby SDK with RSpec to retrieve email and check its content.
This guide follows the same workflow as our [Playwright examples](/documentation/docs/test-automation/playwright/):
inject an order confirmation into a private inbox, wait for its exact ID, assert
its subject and body, and delete the message.

The [runnable example](https://github.com/manybrain/mailinatordocs/tree/main/examples/rspec)
lives in this documentation repository. It needs no Rails application, browser,
or demo server. Injection bypasses SMTP and does not test whether your application
sends email.

## What you need

- Ruby 3.3 or newer in the Ruby 3 line, with Bundler installed. The example was
  tested with Ruby 3.4.13.
- A Mailinator API token and a private domain with API access and message injection
  enabled for your account.

Use your actual private domain from Mailinator. Public `@mailinator.com` inboxes
are readable by anyone and are unsuitable for sensitive test messages.

## Install and configure

Clone the documentation repository and install the example's dependencies:

```bash
git clone https://github.com/manybrain/mailinatordocs.git
cd mailinatordocs/examples/rspec
bundle config set --local path vendor/bundle
bundle install
cp .env.example .env
```

If you already have this repository, start in `examples/rspec`. On Windows
PowerShell, use `Copy-Item .env.example .env`.

Edit `.env` with your own values:

```dotenv
MAILINATOR_API_TOKEN=your_api_token_here
MAILINATOR_DOMAIN=your_private_domain_here
```

The example ignores `.env`, local Bundler configuration, and installed gems in
Git. Its spec helper loads `.env` with dotenv; existing shell or CI variables take
precedence. Never commit your API token.

Leave `MAILINATOR_DEBUG_REQUESTS` unset or false. The SDK's debug logging includes
authorization headers and message content. The helper refuses to make requests
when that flag is enabled.

## Inject, retrieve, and check an email

The complete live spec in `spec/email_spec.rb` is:

```ruby
RSpec.describe "Mailinator email" do
  it "retrieves an email and checks its subject and body" do
    config = MailinatorEmail.configuration
    client = MailinatorClient::Client.new(auth_token: config.fetch(:token))
    helper = MailinatorEmail.new(client: client, domain: config.fetch(:domain))
    subject = "Your order confirmation"
    body = "Thanks for your order. Your order number is 12345."

    message = helper.receive(subject: subject, body: body)

    expect(message.fetch("subject")).to eq(subject)
    # This example injects only plain text, not a multipart email.
    received_body = message.fetch("parts").map { |part| part.fetch("body") }.join("\n")
    expect(received_body).to include(body)
  end
end
```

RSpec loads `spec/spec_helper.rb` through the example's `.rspec` configuration.
The [helper](https://github.com/manybrain/mailinatordocs/blob/main/examples/rspec/lib/mailinator_email.rb):

1. Creates a unique inbox using `SecureRandom.uuid`.
2. Injects the email through `client.messages.post_message`.
3. Polls `fetch_inbox` until the exact returned message ID appears.
4. Retrieves the full message with `fetch_message`.
5. Deletes only that message with `delete_message` in an `ensure` block.

Cleanup finishes before the message is returned for assertions, so a failed
subject or body assertion does not prevent deletion. The body check is for this
controlled plain-text email; real multipart messages need assertions against the
appropriate MIME part.

The example pins the published `mailinator_client` 1.1.1 gem and uses its standard
methods. The SDK returns parsed JSON with string keys, such as `"id"`, `"msgs"`,
`"subject"`, and `"parts"`.

## Run the spec

From `examples/rspec`:

```bash
bundle exec rspec spec/email_spec.rb
```

A successful run reports one passing example. Missing configuration causes a
clear failure naming the required variables. Check your token, private domain,
and account permissions if a request fails. Raw SDK errors are replaced with a
safe message without retaining their cause.

The helper polls once per second and checks a 30-second deadline between requests.
The SDK has a fixed 125-second request timeout, so an in-flight request can outlast
the polling deadline. This example has no separate RSpec-wide wall-clock timeout.
An interrupted run or a failed cleanup can leave its message behind.

For offline checks:

```bash
bundle exec rspec
bundle exec rspec spec/email_spec.rb --dry-run
```

The default path selects only the offline specs under `spec/unit/`. They test
the real SDK's requests and JSON parsing with WebMock responses and block
unstubbed HTTP. The dry run collects the live spec without executing it. Run the
live spec separately by its explicit filename.

## Use it with your application

Replace injection with the application action that sends email to a unique inbox.
Match the expected email by subject or another unique value, since your
application will not return the injected message ID used here. Keep API tokens
in Ruby and retain targeted message cleanup.

See the [SDK overview](/documentation/docs/sdks/overview/),
[Ruby SDK source](https://github.com/manybrain/mailinator-ruby-client), and
[RSpec documentation](https://rspec.info/documentation/).
