# Ruby and RSpec email example

Use RSpec with the Mailinator Ruby SDK to inject one plain-text email, wait for its
exact ID, and check its subject and body. The helper deletes only that message
before returning it for assertions.

This is an SDK integration example. Injection bypasses SMTP and does not test
whether your application sends email. No Rails application, browser, or demo
server is required.

## Install and configure

You need Ruby 3.3 or newer in the Ruby 3 line and Bundler. The example was tested
with Ruby 3.4.13. You also need a Mailinator API token and a private domain with
API access and message injection enabled for your account.

From this directory:

```bash
bundle config set --local path vendor/bundle
bundle install
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`. Edit `.env` with your API
token and actual private domain. The local Bundler configuration, installed gems,
and `.env` are ignored by Git; `Gemfile.lock` is committed for reproducible installs.

The spec helper loads `.env` with dotenv. Existing shell or CI environment
variables take precedence. Never commit credentials. Leave
`MAILINATOR_DEBUG_REQUESTS` unset or false: the SDK's debug output includes
authorization headers and email content. The helper refuses to make requests
when that flag is `1` or `true`.

## Run the email example

```bash
bundle exec rspec spec/email_spec.rb
```

A successful run reports one passing example. Missing configuration causes a
clear failure naming the required variables; the live spec is not silently skipped.

The example pins `mailinator_client` 1.1.1 and uses its standard `post_message`,
`fetch_inbox`, `fetch_message`, and `delete_message` methods. No source build or
compatibility adapter is needed.

The inbox name contains `SecureRandom.uuid`. Polling checks a 30-second deadline
between requests, with a one-second interval. The SDK has a fixed 125-second
request timeout and no supported per-client override. The polling deadline does
not cap an in-flight request, and there is no separate RSpec-wide wall-clock
timeout. Interrupted runs or failed cleanup can leave the message behind.

## Files

- [spec/email_spec.rb](spec/email_spec.rb): the complete live example.
- [lib/mailinator_email.rb](lib/mailinator_email.rb): configuration, SDK calls, polling, and cleanup.
- [spec/spec_helper.rb](spec/spec_helper.rb): local environment loading.
- [spec/unit/mailinator_email_spec.rb](spec/unit/mailinator_email_spec.rb): offline HTTP transport tests.

## Check without credentials

```bash
bundle exec rspec
bundle exec rspec spec/email_spec.rb --dry-run
```

The default `.rspec` path selects only `spec/unit/`. Those tests use the real
SDK with WebMock stub responses and block unstubbed HTTP connections. The dry run
collects the live spec without executing it. Run the live spec separately by its
explicit filename so the offline HTTP stubs are not loaded into that process.

For application email testing, replace injection with the application action that
sends email to a unique inbox. Match by subject or another unique value, since
your application will not return Mailinator's injected message ID. Keep API
credentials in Ruby and retain targeted cleanup.

See the [RSpec guide](../../website/docs/test-automation/RSpec.md),
[Ruby SDK source](https://github.com/manybrain/mailinator-ruby-client), and
[RSpec documentation](https://rspec.info/documentation/).
