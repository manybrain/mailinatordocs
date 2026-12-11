# Playwright Python email example

Use the Mailinator Python SDK with pytest and the Playwright pytest plugin to
inject one plain-text email, wait for its exact ID, and check its subject and body.
The helper deletes only that message, including after a failed assertion.

This first example tests SDK integration. It does not request a Playwright browser
fixture, so no browser download or application server is needed. Injection bypasses
SMTP and does not test whether your application sends email.

## Run

You need Python 3.10 or newer, a Mailinator API token, and a private domain with
API access and message injection enabled for your account. Tested with Python 3.13.

From this directory:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

On Windows, activate the environment with `.venv\Scripts\Activate.ps1` in PowerShell.
Edit `.env` with your API token and actual private domain, then run:

```bash
python -m pytest
```

`conftest.py` loads the Git-ignored `.env` file. Existing shell or CI environment
variables take precedence. Never commit credentials. Missing configuration causes
a clear test failure; no live tests are silently skipped.

The helper creates an inbox using `uuid4()`, polls once per second, and checks a
30-second deadline between requests. The SDK has a fixed 125-second request
timeout, so the pytest-timeout plugin limits each test to 60 seconds. Its thread
timeout can terminate the test process without running cleanup. Interrupted or
timed-out runs can leave their message behind.

## SDK compatibility request

This example pins `mailinator-python-client-2==1.0.9`. Its `PostMessageRequest`
omits `/messages` from the injection URL and uses a response model that drops the
returned message ID. `InjectEmailRequest` in [mailinator_helpers.py](mailinator_helpers.py)
uses the SDK's `RequestData` interface with the URL defined by this repository's
OpenAPI specification and preserves the JSON response. All network calls still go
through the SDK. Retrieval and deletion use the standard SDK request classes.

The SDK recognizes JSON responses only when `Content-Type` is exactly
`application/json`. The helper reports unexpected response shapes rather than
treating them as an empty inbox. Raw SDK exceptions are replaced with a safe error
message to keep server details out of test output.

## Files

- [tests/test_email.py](tests/test_email.py): the complete email test.
- [mailinator_helpers.py](mailinator_helpers.py): injection compatibility, polling, and cleanup.
- [conftest.py](conftest.py): local environment loading.
- [pytest.ini](pytest.ini): test discovery and timeout settings.

## Check without credentials

```bash
python -m pytest unit
python -m pytest --collect-only
python -m pip check
```

The unit tests stub SDK responses or HTTP transport and never contact Mailinator.
The default `python -m pytest` command runs the live example under `tests/`.

To test your application's email sending, install a Playwright browser with
`python -m playwright install chromium`, add the `page` fixture, and replace
injection with a browser action that sends to a unique inbox. Match by subject or
another unique value, since your application will not return the injected message
ID. Keep API tokens in the Python process, outside `page.evaluate()`.

See the [Playwright guide](../../website/docs/test-automation/Playwright.md),
[TypeScript example](../playwright/README.md),
[Python SDK source](https://github.com/manybrain/mailinator-python-client), and
[Playwright pytest documentation](https://playwright.dev/python/docs/test-runners).
