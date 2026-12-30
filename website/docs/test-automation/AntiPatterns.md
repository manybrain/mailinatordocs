---
id: anti-patterns
title: Test Automation Anti-Patterns
---

There are some common test automation anti-patterns and bad practices we see at Mailinator.

We've outlined a few of those cases here, along with ways to make your tests faster and more reliable.

## Websites are slow and brittle

When your test automation framework drives a browser to access a third-party website like Mailinator, you take on extra maintenance for a site outside your control.

1. A page update can break a locator or CSS selector.
2. The site can block your test runner's IP address or change a firewall rule.
3. A page can load slowly enough for the test to time out.
4. The site can add another verification step.

This is why we recommend using browser automation for sites you control.

On top of that, your test spends time signing in, loading pages, and waiting for the inbox to render after each refresh. Those waits can vary from run to run. When a session expires, the test has to sign in again before it can read the inbox. A failure at any of those steps can make it look like the email never arrived.

## Use the API in your test flow

Use the Mailinator API to read test email. Your test runner can poll the inbox directly and fetch the matching message by ID as soon as it appears. That cuts out browser sign-in and page loads and gives your test documented fields to check.

| Comparison | Website anti-pattern | API workflow |
| --- | --- | --- |
| Emailed one-time password (OTP) | Request a code from your app → sign in to Mailinator → open the email and copy the code | Request a code from your app → fetch the email and read the code → verify your app accepts it |
| Email delivery and content | Trigger an email → open the Mailinator inbox → refresh until the email appears → open it and check the content | Trigger an email → poll the inbox for the expected message → fetch it and check the subject or body |
| Measured time | **3.41–3.61 seconds** to load a public inbox. All three repeat visits encountered Cloudflare verification and exceeded the readiness timeout. | **109–187 ms** to list a private inbox. **227–265 ms** to list the inbox and fetch a prepared test email. |
| Reliability | Tests depend on selectors, browser sessions, and website verification steps. | Tests authenticate with an API token and check documented response fields. |

These figures are a spot check from December 30, 2026. We used three fresh headless Chrome profiles, each with a direct, anonymous public-inbox load and a repeat visit. Browser timing ended when the empty-state message appeared, with a 15-second readiness timeout. The API measurements used three samples each for listing an empty private inbox and for listing and fetching the same prepared email, using Node's `fetch` with connection reuse. Browser startup, account sign-in, and email delivery were outside the timed steps. The public-inbox checks did not open a message.

Chris Kenst's NetSuite automation shows how quickly an API call can fit into a browser test. The script retrieved a two-factor code through the Mailinator Authenticator API. By the time NetSuite's security page was ready, the code was already available and the script entered it without an additional wait. This example uses a time-based one-time password (TOTP) from [Mailinator Authenticator](../features/Authenticatorinator.md). [Read the NetSuite walkthrough](https://www.kenst.com/building-netsuite-automated-tests-in-english/).

Use a [team API token](../api/mailinator-api.info.mdx) from your test runner. Send each test run's email to a [unique inbox](../guides/GoodInboxNames.md) on your private domain. [Poll the inbox](../api/list-inbox-messages.api.mdx) with a timeout. When the expected email appears, [fetch the message by ID](../api/get-inbox-message.api.mdx).
